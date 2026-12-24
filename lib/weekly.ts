import { dayKey } from "./reflections";
import { supabase } from "./supabase";

export const WEEKLY_MAX = 400;

export type WeeklyReflection = { id: string; week_start: string; body: string; updated_at: string };

const PROMPTS = [
    "이번 주 가장 잘한 일은 무엇인가요?",
    "이번 주 나를 가장 힘들게 한 일과, 어떻게 넘겼는지 적어보세요.",
    "이번 주에 새롭게 알게 된 것이나 배운 점은?",
    "이번 주 가장 고마웠던 사람이나 순간은?",
    "이번 주 가장 많이 웃은 때는 언제였나요?",
    "이번 주 하루를 다시 살 수 있다면 어떤 날을 고를까요?",
    "이번 주 나를 위해 한 일은 무엇인가요?",
    "다음 주에 꼭 해보고 싶은 한 가지는?",
    "이번 주를 한 문장으로 말한다면?",
    "이번 주 놓치고 싶지 않은 장면은?",
];

/** 날짜가 속한 주의 시작(일요일) "YYYY-MM-DD" */
export function weekStartOf(day: string): string {
    const [y, m, d] = day.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() - dt.getDay());
    return dayKey(dt);
}

/** 주의 마지막 날(토요일) */
export function weekEndOf(weekStart: string): string {
    const [y, m, d] = weekStart.split("-").map(Number);
    return dayKey(new Date(y, m - 1, d + 6));
}

/** 주마다 정해진 질문 */
export function weeklyPromptFor(weekStart: string): string {
    const [y, m, d] = weekStart.split("-").map(Number);
    const n = Math.round(Date.UTC(y, m - 1, d) / 86_400_000 / 7);
    return PROMPTS[((n % PROMPTS.length) + PROMPTS.length) % PROMPTS.length];
}

export async function fetchWeekly(weekStart: string): Promise<WeeklyReflection | null> {
    const { data, error } = await supabase
        .from("weekly_reflections")
        .select("id,week_start,body,updated_at")
        .eq("week_start", weekStart)
        .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as WeeklyReflection | null) ?? null;
}

export async function saveWeekly(userId: string, weekStart: string, body: string): Promise<WeeklyReflection> {
    const { data, error } = await supabase
        .from("weekly_reflections")
        .upsert({ user_id: userId, week_start: weekStart, body }, { onConflict: "user_id,week_start" })
        .select("id,week_start,body,updated_at")
        .single();
    if (error) throw new Error(error.message);
    return data as WeeklyReflection;
}

export async function deleteWeekly(weekStart: string) {
    const { error } = await supabase.from("weekly_reflections").delete().eq("week_start", weekStart);
    if (error) throw new Error(error.message);
}

/** 기간 안에서 시작한 주간 회고 (주 시작일 기준, 시작·끝 날짜 포함) */
export async function fetchWeeklyBetween(fromDay: string, toDay: string): Promise<WeeklyReflection[]> {
    const { data, error } = await supabase
        .from("weekly_reflections")
        .select("id,week_start,body,updated_at")
        .gte("week_start", fromDay)
        .lte("week_start", toDay)
        .order("week_start", { ascending: true });
    if (error) throw new Error(error.message);
    return data as WeeklyReflection[];
}

/** 내 모든 주간 회고 (오래된 순) */
export async function fetchAllWeekly(): Promise<WeeklyReflection[]> {
    const pageSize = 1000;
    const out: WeeklyReflection[] = [];
    for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase
            .from("weekly_reflections")
            .select("id,week_start,body,updated_at")
            .order("week_start", { ascending: true })
            .range(from, from + pageSize - 1);
        if (error) throw new Error(error.message);
        out.push(...(data as WeeklyReflection[]));
        if (!data || data.length < pageSize) break;
    }
    return out;
}
