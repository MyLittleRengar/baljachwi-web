import type { Trip } from "./types";

export type Period = "all" | "week" | "month" | "year";
export type Sort = "newest" | "oldest" | "distance" | "duration";

export type Filters = {
    query: string;
    type: string; // "all" 또는 활동 유형 키
    period: Period;
    sort: Sort;
    calendar: boolean;
    month: string; // "YYYY-MM" (달력 모드에서 보고 있는 달)
    day: string | null; // "YYYY-MM-DD" (달력에서 고른 날)
};

const pad = (n: number) => String(n).padStart(2, "0");

export function dayKey(ms: number) {
    const d = new Date(ms);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function monthKey(ms: number) {
    return dayKey(ms).slice(0, 7);
}

export function defaultFilters(): Filters {
    return {
        query: "",
        type: "all",
        period: "all",
        sort: "newest",
        calendar: false,
        month: monthKey(Date.now()),
        day: null,
    };
}

/** 검색어, 유형, 기간 조건 (달력 모드에서는 기간 조건을 쓰지 않고 달력이 정함) */
export function baseFilter(trips: Trip[], f: Filters): Trip[] {
    const q = f.query.trim().toLowerCase();
    const now = new Date();
    let since = 0;
    if (!f.calendar) {
        if (f.period === "week") since = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6).getTime();
        if (f.period === "month") since = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
        if (f.period === "year") since = new Date(now.getFullYear(), 0, 1).getTime();
    }
    return trips.filter(
        (t) =>
            (!q || t.name.toLowerCase().includes(q)) &&
            (f.type === "all" || t.activity_type === f.type) &&
            t.started_at >= since
    );
}

export function dayCounts(trips: Trip[]): Record<string, number> {
    const counts: Record<string, number> = {};
    trips.forEach((t) => {
        const k = dayKey(t.started_at);
        counts[k] = (counts[k] ?? 0) + 1;
    });
    return counts;
}

export function applyFilters(
    trips: Trip[],
    distances: Record<string, number> | null,
    f: Filters
): Trip[] {
    let list = baseFilter(trips, f);
    if (f.calendar) {
        list = list.filter((t) => (f.day ? dayKey(t.started_at) === f.day : monthKey(t.started_at) === f.month));
    }
    const dist = (t: Trip) => distances?.[t.id] ?? 0;
    const dur = (t: Trip) => (t.ended_at ?? t.started_at) - t.started_at;
    const sorted = [...list];
    switch (f.sort) {
        case "oldest":
            sorted.sort((a, b) => a.started_at - b.started_at);
            break;
        case "distance":
            sorted.sort((a, b) => dist(b) - dist(a));
            break;
        case "duration":
            sorted.sort((a, b) => dur(b) - dur(a));
            break;
        default:
            sorted.sort((a, b) => b.started_at - a.started_at);
    }
    return sorted;
}