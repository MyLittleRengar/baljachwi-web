import { dayKey } from "./reflections";
import { supabase } from "./supabase";

export type Scope = "week" | "month";

const pad = (n: number) => String(n).padStart(2, "0");

/** 요약할 기간의 날짜 목록. 주간은 선택한 날이 속한 주(일~토), 월간은 보고 있는 달 */
export function rangeDays(scope: Scope, month: string, day: string): string[] {
    if (scope === "month") {
        const [y, m] = month.split("-").map(Number);
        return Array.from({ length: new Date(y, m, 0).getDate() }, (_, i) => `${month}-${pad(i + 1)}`);
    }
    const [y, m, d] = day.split("-").map(Number);
    const base = new Date(y, m - 1, d);
    base.setDate(base.getDate() - base.getDay());
    return Array.from({ length: 7 }, (_, i) => {
        const x = new Date(base);
        x.setDate(base.getDate() + i);
        return dayKey(x);
    });
}

/** "2026-12-14" → 브라우저 시간 기준 그날 0시(ms) */
export function dayStartMs(day: string): number {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d).getTime();
}

export type MoodRow = { day: string; mood: number | null; emotions: string[] };

/** 기간 안의 회고 기분(시작·끝 날짜 포함) */
export async function fetchMoodRange(from: string, to: string): Promise<MoodRow[]> {
    const { data, error } = await supabase
        .from("daily_reflections")
        .select("day,mood,emotions")
        .gte("day", from)
        .lte("day", to);
    if (error) throw new Error(error.message);
    return data as MoodRow[];
}