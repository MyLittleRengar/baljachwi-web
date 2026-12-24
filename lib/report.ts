import { fetchTxAll, type RangeTx } from "./chagok";
import { fetchTripsBetween, type DayTrip } from "./dayTrips";
import { dayKey, type Reflection } from "./reflections";
import { supabase } from "./supabase";
import { fetchWeeklyBetween, weekEndOf, type WeeklyReflection } from "./weekly";

export type ReportScope = "month" | "year";

const pad = (n: number) => String(n).padStart(2, "0");

export type PeriodRange = {
    scope: ReportScope;
    label: string;
    from: string; // "YYYY-MM-DD"
    to: string;
    startMs: number;
    endMs: number; // 끝 미포함
    totalDays: number;
};

export function periodRange(scope: ReportScope, y: number, m: number): PeriodRange {
    if (scope === "month") {
        const last = new Date(y, m, 0).getDate();
        return {
            scope,
            label: `${y}년 ${m}월`,
            from: `${y}-${pad(m)}-01`,
            to: `${y}-${pad(m)}-${pad(last)}`,
            startMs: new Date(y, m - 1, 1).getTime(),
            endMs: new Date(y, m, 1).getTime(),
            totalDays: last,
        };
    }
    return {
        scope,
        label: `${y}년`,
        from: `${y}-01-01`,
        to: `${y}-12-31`,
        startMs: new Date(y, 0, 1).getTime(),
        endMs: new Date(y + 1, 0, 1).getTime(),
        totalDays: Math.round((new Date(y + 1, 0, 1).getTime() - new Date(y, 0, 1).getTime()) / 86_400_000),
    };
}

export type RawReport = {
    reflections: Reflection[];
    trips: DayTrip[];
    txs: RangeTx[] | null; // 가계부가 연결되지 않았으면 null
    weekly: WeeklyReflection[];
};

export async function fetchRaw(range: PeriodRange, withSpend: boolean): Promise<RawReport> {
    const addDays = (day: string, n: number) => {
        const [y, m, d] = day.split("-").map(Number);
        return dayKey(new Date(y, m - 1, d + n));
    };
    const [refl, trips, txs, weekly] = await Promise.all([
        supabase
            .from("daily_reflections")
            .select("id,day,body,mood,emotions,updated_at")
            .gte("day", range.from)
            .lte("day", range.to)
            .order("day", { ascending: true }),
        fetchTripsBetween(range.startMs, range.endMs),
        withSpend
            ? fetchTxAll(new Date(range.startMs).toISOString(), new Date(range.endMs).toISOString())
            : Promise.resolve(null),
        fetchWeeklyBetween(addDays(range.from, -6), range.to).catch(() => [] as WeeklyReflection[]),
    ]);
    if (refl.error) throw new Error(refl.error.message);
    return { reflections: refl.data as Reflection[], trips, txs, weekly };
}

export type Report = {
    label: string;
    scope: ReportScope;
    elapsedDays: number;
    written: number;
    avgMood: number | null;
    moodDist: number[]; // 기분 1~5별 일수
    topEmotions: [string, number][];
    best: Reflection | null;
    worst: Reflection | null;
    longestRun: number;
    series: { label: string; value: number | null }[];
    tripCount: number;
    distance: number;
    activeDays: number;
    farthest: { day: string; name: string; distance: number } | null;
    spend: { total: number; income: number; perDay: number; maxDay: string | null; maxAmount: number } | null;
    weekly: { start: string; end: string; body: string }[];
};

/** 같은 기분이 여럿이면 글이 있는 날, 그중 가장 최근 날을 고른다 */
function pick(rows: Reflection[]): Reflection | null {
    if (rows.length === 0) return null;
    return [...rows].sort((a, b) => {
        const bodyDiff = Number(b.body.trim().length > 0) - Number(a.body.trim().length > 0);
        return bodyDiff !== 0 ? bodyDiff : b.day.localeCompare(a.day);
    })[0];
}

export function buildReport(range: PeriodRange, raw: RawReport): Report {
    const today = dayKey(new Date());
    const elapsedDays =
        today < range.from
            ? 0
            : today > range.to
              ? range.totalDays
              : Math.round((new Date(today).getTime() - new Date(range.from).getTime()) / 86_400_000) + 1;

    const refl = raw.reflections;
    const rated = refl.filter((r) => r.mood != null);
    const avgMood = rated.length ? rated.reduce((s, r) => s + (r.mood ?? 0), 0) / rated.length : null;
    const moodDist = [1, 2, 3, 4, 5].map((v) => rated.filter((r) => r.mood === v).length);

    const emo = new Map<string, number>();
    refl.forEach((r) => r.emotions.forEach((k) => emo.set(k, (emo.get(k) ?? 0) + 1)));
    const topEmotions = [...emo.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);

    let best: Reflection | null = null;
    let worst: Reflection | null = null;
    if (rated.length) {
        const hi = Math.max(...rated.map((r) => r.mood ?? 0));
        const lo = Math.min(...rated.map((r) => r.mood ?? 0));
        best = pick(rated.filter((r) => r.mood === hi));
        worst = hi === lo ? null : pick(rated.filter((r) => r.mood === lo));
    }

    // 기간 안에서 가장 길게 이어진 연속 기록
    let longestRun = 0;
    let run = 0;
    let prev: number | null = null;
    refl.forEach((r) => {
        const t = new Date(r.day).getTime();
        run = prev !== null && Math.round((t - prev) / 86_400_000) === 1 ? run + 1 : 1;
        prev = t;
        longestRun = Math.max(longestRun, run);
    });

    // 기분 흐름: 월간은 일별, 연간은 월별 평균
    let series: Report["series"];
    if (range.scope === "month") {
        const byDay = new Map(refl.map((r) => [r.day, r.mood]));
        series = Array.from({ length: range.totalDays }, (_, i) => {
            const d = `${range.from.slice(0, 8)}${pad(i + 1)}`;
            return { label: String(i + 1), value: byDay.get(d) ?? null };
        });
    } else {
        series = Array.from({ length: 12 }, (_, i) => {
            const mm = pad(i + 1);
            const rows = rated.filter((r) => r.day.slice(5, 7) === mm);
            return {
                label: `${i + 1}월`,
                value: rows.length ? rows.reduce((s, r) => s + (r.mood ?? 0), 0) / rows.length : null,
            };
        });
    }

    const done = raw.trips.filter((t) => t.ended_at != null);
    const distance = done.reduce((s, t) => s + t.distance_m, 0);
    const activeDays = new Set(raw.trips.map((t) => dayKey(new Date(t.started_at)))).size;
    const far = [...done].sort((a, b) => b.distance_m - a.distance_m)[0];
    const farthest =
        far && far.distance_m > 0
            ? { day: dayKey(new Date(far.started_at)), name: far.name, distance: far.distance_m }
            : null;

    let spend: Report["spend"] = null;
    if (raw.txs) {
        const byDay = new Map<string, number>();
        let income = 0;
        raw.txs.forEach((t) => {
            if (t.type === "expense") {
                const k = dayKey(new Date(t.occurred_at));
                byDay.set(k, (byDay.get(k) ?? 0) + t.amount);
            } else if (t.type === "income") income += t.amount;
        });
        const total = [...byDay.values()].reduce((s, v) => s + v, 0);
        const max = [...byDay.entries()].sort((a, b) => b[1] - a[1])[0];
        spend = {
            total,
            income,
            perDay: elapsedDays > 0 ? Math.round(total / elapsedDays) : 0,
            maxDay: max ? max[0] : null,
            maxAmount: max ? max[1] : 0,
        };
    }

    return {
        label: range.label,
        scope: range.scope,
        elapsedDays,
        written: refl.length,
        avgMood,
        moodDist,
        topEmotions,
        best,
        worst,
        longestRun,
        series,
        tripCount: raw.trips.length,
        distance,
        activeDays,
        farthest,
        spend,
        weekly: raw.weekly
            .filter((w) => w.body.trim().length > 0)
            .map((w) => ({ start: w.week_start, end: weekEndOf(w.week_start), body: w.body.trim() })),
    };
}
