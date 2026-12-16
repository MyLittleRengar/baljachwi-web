import { ACTIVITY_KEYS } from "./activity";
import type { Trip } from "./types";

export const HEAT_WEEKS = 26;

export type TripStat = { distance_m: number; moving_distance_m: number; moving_ms: number };
export type HeatCell = { date: Date; meters: number; level: 0 | 1 | 2 | 3 | 4; future: boolean };

const pad = (n: number) => String(n).padStart(2, "0");
const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const mondayOf = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 6) % 7));

/** 끝난 기록만 합산. 주는 월요일부터 시작 */
export function computeHome(trips: Trip[], stats: Record<string, TripStat>, now = new Date()) {
    const done = trips.filter((t) => t.ended_at != null);
    const dist = (t: Trip) => stats[t.id]?.distance_m ?? 0;
    const moving = (t: Trip) => stats[t.id]?.moving_ms ?? 0;
    const elapsed = (t: Trip) => (t.ended_at ?? t.started_at) - t.started_at;
    const today = startOfDay(now);

    const byDay = new Map<string, number>();
    done.forEach((t) => {
        const k = dayKey(new Date(t.started_at));
        byDay.set(k, (byDay.get(k) ?? 0) + dist(t));
    });

    // 이번 주
    const monday = mondayOf(now);
    const weekDays = Array.from({ length: 7 }, (_, i) => {
        const date = addDays(monday, i);
        return { date, meters: byDay.get(dayKey(date)) ?? 0, today: dayKey(date) === dayKey(today) };
    });
    const weekTrips = done.filter((t) => {
        const d = new Date(t.started_at);
        return d >= monday && d < addDays(monday, 7);
    });
    const weekMeters = weekTrips.reduce((s, t) => s + dist(t), 0);

    // 활동 달력 (주 단위로 세로 7칸씩 이어지는 순서)
    const heatStart = addDays(monday, -7 * (HEAT_WEEKS - 1));
    const raw: { date: Date; meters: number; future: boolean }[] = [];
    for (let i = 0; i < HEAT_WEEKS * 7; i++) {
        const date = addDays(heatStart, i);
        raw.push({ date, meters: byDay.get(dayKey(date)) ?? 0, future: date > today });
    }
    const max = Math.max(0, ...raw.filter((c) => !c.future).map((c) => c.meters));
    const heat: HeatCell[] = raw.map((c) => {
        const r = max > 0 ? c.meters / max : 0;
        const level = c.meters <= 0 ? 0 : r <= 0.25 ? 1 : r <= 0.5 ? 2 : r <= 0.75 ? 3 : 4;
        return { ...c, level } as HeatCell;
    });
    const months: string[] = [];
    let lastMonth = -1;
    for (let w = 0; w < HEAT_WEEKS; w++) {
        const m = addDays(heatStart, w * 7).getMonth();
        months.push(m !== lastMonth ? `${m + 1}월` : "");
        lastMonth = m;
    }

    // 최근 30일 유형별 거리
    const from30 = addDays(today, -29);
    const shareMap = new Map<string, number>();
    done
        .filter((t) => new Date(t.started_at) >= from30)
        .forEach((t) => {
            const key = (ACTIVITY_KEYS as readonly string[]).includes(t.activity_type) ? t.activity_type : "other";
            shareMap.set(key, (shareMap.get(key) ?? 0) + dist(t));
        });
    const shares = [...shareMap.entries()]
        .map(([key, meters]) => ({ key, meters }))
        .filter((s) => s.meters > 0)
        .sort((a, b) => b.meters - a.meters);

    const byDistance = [...done].sort((a, b) => dist(b) - dist(a));
    const byTime = [...done].sort((a, b) => elapsed(b) - elapsed(a));

    return {
        totalCount: done.length,
        totalMeters: done.reduce((s, t) => s + dist(t), 0),
        totalMovingMs: done.reduce((s, t) => s + moving(t), 0),
        weekDays,
        weekMeters,
        weekCount: weekTrips.length,
        heat,
        months,
        shares,
        longestDistance: byDistance[0] ?? null,
        longestTime: byTime[0] ?? null,
        distOf: dist,
        elapsedOf: elapsed,
        recent: done.slice(0, 8), // trips는 최신순으로 불러옴
    };
}