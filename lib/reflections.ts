import { supabase } from "./supabase";

export type Reflection = {
    id: string;
    day: string; // "YYYY-MM-DD"
    body: string;
    mood: number | null;
    updated_at: string;
};

export const MOODS = [
    { value: 1, emoji: "😞", label: "힘들어요" },
    { value: 2, emoji: "😕", label: "별로예요" },
    { value: 3, emoji: "😐", label: "보통이에요" },
    { value: 4, emoji: "🙂", label: "좋아요" },
    { value: 5, emoji: "😄", label: "최고예요" },
];

export const BODY_MAX = 200;

const pad = (n: number) => String(n).padStart(2, "0");

export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const monthKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;

/** "2026-12-18" → "12월 18일 (금)" */
export function formatDay(day: string): string {
    const [y, m, d] = day.split("-").map(Number);
    const wd = ["일", "월", "화", "수", "목", "금", "토"][new Date(y, m - 1, d).getDay()];
    return `${m}월 ${d}일 (${wd})`;
}

/** 한 달치 회고를 날짜순으로 가져온다 */
export async function fetchMonth(month: string): Promise<Reflection[]> {
    const [y, m] = month.split("-").map(Number);
    const first = `${month}-01`;
    const last = `${month}-${pad(new Date(y, m, 0).getDate())}`;
    const { data, error } = await supabase
        .from("daily_reflections")
        .select("id,day,body,mood,updated_at")
        .gte("day", first)
        .lte("day", last)
        .order("day", { ascending: false });
    if (error) throw new Error(error.message);
    return data as Reflection[];
}

/** 하루 1건. 같은 날짜면 덮어쓴다 */
export async function saveReflection(userId: string, day: string, body: string, mood: number | null) {
    const { data, error } = await supabase
        .from("daily_reflections")
        .upsert({ user_id: userId, day, body, mood }, { onConflict: "user_id,day" })
        .select("id,day,body,mood,updated_at")
        .single();
    if (error) throw new Error(error.message);
    return data as Reflection;
}

export async function deleteReflection(day: string) {
    const { error } = await supabase.from("daily_reflections").delete().eq("day", day);
    if (error) throw new Error(error.message);
}


/** 한 달 중 발자취 기록이 있는 날짜별 개수 (브라우저 시간 기준) */
export async function fetchTripDays(month: string): Promise<Record<string, number>> {
    const [y, m] = month.split("-").map(Number);
    const start = new Date(y, m - 1, 1).getTime();
    const end = new Date(y, m, 1).getTime();
    const { data, error } = await supabase
        .from("trips")
        .select("started_at")
        .eq("deleted_at", 0)
        .gte("started_at", start)
        .lt("started_at", end);
    if (error) throw new Error(error.message);
    const out: Record<string, number> = {};
    (data as { started_at: number }[]).forEach((t) => {
        const k = dayKey(new Date(t.started_at));
        out[k] = (out[k] ?? 0) + 1;
    });
    return out;
}

/** 회고 내용(키워드)과 기분으로 전체 기간을 검색한다. 최신순 최대 50건 */
export async function searchReflections(q: string, mood: number | null): Promise<Reflection[]> {
    let query = supabase
        .from("daily_reflections")
        .select("id,day,body,mood,updated_at")
        .order("day", { ascending: false })
        .limit(50);
    const term = q.trim();
    if (term) query = query.ilike("body", `%${term.replace(/[\\%_]/g, "\\$&")}%`);
    if (mood !== null) query = query.eq("mood", mood);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data as Reflection[];
}