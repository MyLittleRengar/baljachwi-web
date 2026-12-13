import { ACTIVITY_KEYS } from "./activity";
import type { Trip } from "./types";

export type TripStat = { distance_m: number; moving_distance_m: number; moving_ms: number };
export type Mode = "month" | "year";

const ZERO: TripStat = { distance_m: 0, moving_distance_m: 0, moving_ms: 0 };
const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);

export function summarize(
    trips: Trip[],
    stats: Record<string, TripStat>,
    mode: Mode,
    anchor: Date
) {
    const stat = (t: Trip) => stats[t.id] ?? ZERO;
    const elapsed = (t: Trip) => (t.ended_at ?? t.started_at) - t.started_at;

    const inRange = trips.filter((t) => {
        if (t.ended_at == null) return false;
        const d = new Date(t.started_at);
        return d.getFullYear() === anchor.getFullYear() && (mode === "year" || d.getMonth() === anchor.getMonth());
    });

    const distance = sum(inRange.map((t) => stat(t).distance_m));
    const movingMs = sum(inRange.map((t) => stat(t).moving_ms));
    const movingDistance = sum(inRange.map((t) => stat(t).moving_distance_m));

    const byType = ACTIVITY_KEYS.map((key) => {
        const list = inRange.filter((t) => (ACTIVITY_KEYS.includes(t.activity_type as never) ? t.activity_type : "other") === key);
        return {
            key,
            count: list.length,
            distance: sum(list.map((t) => stat(t).distance_m)),
            movingMs: sum(list.map((t) => stat(t).moving_ms)),
        };
    }).filter((x) => x.count > 0);

    const buckets =
        mode === "month"
            ? Array.from({ length: new Date(anchor.getFullYear(), anchor.getMonth() + 1, 0).getDate() }, (_, i) => ({
                label: String(i + 1),
                distance: sum(
                    inRange.filter((t) => new Date(t.started_at).getDate() === i + 1).map((t) => stat(t).distance_m)
                ),
            }))
            : Array.from({ length: 12 }, (_, i) => ({
                label: `${i + 1}월`,
                distance: sum(
                    inRange.filter((t) => new Date(t.started_at).getMonth() === i).map((t) => stat(t).distance_m)
                ),
            }));

    const byDistance = [...inRange].sort((a, b) => stat(b).distance_m - stat(a).distance_m);
    const byTime = [...inRange].sort((a, b) => elapsed(b) - elapsed(a));

    return {
        count: inRange.length,
        distance,
        elapsedMs: sum(inRange.map(elapsed)),
        movingMs,
        avgKmh: movingMs > 0 ? movingDistance / 1000 / (movingMs / 3_600_000) : 0,
        byType,
        buckets,
        longestDistance: byDistance[0] ?? null,
        longestTime: byTime[0] ?? null,
        stat,
        elapsed,
    };
}