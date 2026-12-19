import { fetchTxBetween } from "./chagok";
import { fetchTripsForDays, type DayTrip } from "./dayTrips";
import { dayKey, type Reflection } from "./reflections";
import { supabase } from "./supabase";
import { dayStartMs } from "./summaryData";

export type PastTarget = { label: string; day: string };

/** 선택한 날을 기준으로 1개월 전, 1~5년 전 같은 날짜를 구한다 (없는 날짜는 건너뜀) */
export function pastTargets(day: string): PastTarget[] {
    const [y, m, d] = day.split("-").map(Number);
    const out: PastTarget[] = [];

    const monthAgo = new Date(y, m - 2, d);
    if (monthAgo.getDate() === d) out.push({ label: "1개월 전", day: dayKey(monthAgo) });

    for (let k = 1; k <= 5; k++) {
        const past = new Date(y - k, m - 1, d);
        if (past.getMonth() === m - 1 && past.getDate() === d) out.push({ label: `${k}년 전`, day: dayKey(past) });
    }
    return out;
}

export type PastEntry = {
    label: string;
    day: string;
    reflection: Reflection | null;
    trips: DayTrip[];
    spend: number | null; // 가계부가 연결되지 않았으면 null
};

/** 같은 날짜의 지난 회고·발자취·지출을 모아 온다. 기록이 하나도 없는 날짜는 빼고 돌려준다 */
export async function fetchPastEntries(targets: PastTarget[], withSpend: boolean): Promise<PastEntry[]> {
    const days = targets.map((t) => t.day);
    if (days.length === 0) return [];

    const reflectionsReq = supabase
        .from("daily_reflections")
        .select("id,day,body,mood,emotions,updated_at")
        .in("day", days);

    const [refl, trips, spends] = await Promise.all([
        reflectionsReq,
        fetchTripsForDays(days),
        withSpend
            ? Promise.all(
                days.map(async (day) => {
                    const start = dayStartMs(day);
                    const rows = await fetchTxBetween(
                        new Date(start).toISOString(),
                        new Date(start + 24 * 60 * 60 * 1000).toISOString(),
                    );
                    return rows.filter((r) => r.type === "expense").reduce((s, r) => s + r.amount, 0);
                }),
            )
            : Promise.resolve(null),
    ]);
    if (refl.error) throw new Error(refl.error.message);

    const byDay = new Map((refl.data as Reflection[]).map((r) => [r.day, r]));
    return targets
        .map((t, i) => ({
            label: t.label,
            day: t.day,
            reflection: byDay.get(t.day) ?? null,
            trips: trips[t.day] ?? [],
            spend: spends ? spends[i] : null,
        }))
        .filter((e) => e.reflection || e.trips.length > 0 || (e.spend ?? 0) > 0);
}