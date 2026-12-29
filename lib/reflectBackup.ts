import { EMOTIONS, formatDay, type Reflection } from "./reflections";
import { supabase } from "./supabase";
import { weekEndOf, type WeeklyReflection } from "./weekly";

export type BackupRow = { day: string; body: string; mood: number | null; emotions: string[] };
export type BackupWeekly = { week_start: string; body: string };

const MOOD_LABELS: Record<number, string> = {
    1: "😞 힘들어요",
    2: "😕 별로예요",
    3: "😐 보통이에요",
    4: "🙂 좋아요",
    5: "😄 최고예요",
};

const emotionText = (keys: string[]) =>
    keys
        .map((k) => {
            const e = EMOTIONS.find((x) => x.key === k);
            return e ? `${e.emoji} ${e.label}` : k;
        })
        .join(", ");

/** 내 모든 회고를 날짜순으로 가져온다. 한 번에 1000건 제한이 있어서 나눠서 가져온다 */
export async function fetchAllReflections(): Promise<Reflection[]> {
    const pageSize = 1000;
    const out: Reflection[] = [];
    for (let from = 0; ; from += pageSize) {
        const { data, error } = await supabase
            .from("daily_reflections")
            .select("id,day,body,mood,emotions,updated_at")
            .order("day", { ascending: true })
            .range(from, from + pageSize - 1);
        if (error) throw new Error(error.message);
        out.push(...(data as Reflection[]));
        if (!data || data.length < pageSize) break;
    }
    return out;
}

export function toMarkdown(rows: Reflection[], exportedOn: string, weekly: WeeklyReflection[] = []): string {
    const lines = ["# 회고록", "", `내보낸 날짜: ${exportedOn} · 총 ${rows.length}일`, ""];
    let currentMonth = "";
    rows.forEach((r) => {
        const month = r.day.slice(0, 7);
        if (month !== currentMonth) {
            currentMonth = month;
            lines.push(`## ${r.day.slice(0, 4)}년 ${Number(r.day.slice(5, 7))}월`, "");
        }
        const mood = r.mood != null ? MOOD_LABELS[r.mood] : "";
        lines.push(`### ${formatDay(r.day)}${mood ? `  ${mood}` : ""}`);
        if (r.emotions.length > 0) lines.push(`감정: ${emotionText(r.emotions)}`, "");
        else lines.push("");
        if (r.body.trim()) lines.push(r.body.trim(), "");
    });
    if (weekly.length > 0) {
        lines.push("## 주간 회고", "");
        weekly.forEach((w) => {
            lines.push(`### ${formatDay(w.week_start)} ~ ${formatDay(weekEndOf(w.week_start))}`, "");
            if (w.body.trim()) lines.push(w.body.trim(), "");
        });
    }
    return lines.join("\n");
}

// 엑셀이 수식으로 실행하지 않도록 = + - @ 등으로 시작하는 글자 앞에 '를 붙인다
const csvCell = (v: string | number) => `"${String(v).replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;

export function toCsv(rows: Reflection[]): string {
    const head = ["날짜", "기분(1~5)", "감정", "한 줄 회고"].map(csvCell).join(",");
    const body = rows.map((r) =>
        [r.day, r.mood ?? "", emotionText(r.emotions).replace(/, /g, "/"), r.body.replace(/\r?\n/g, " ")]
            .map(csvCell)
            .join(","),
    );
    // 엑셀에서 한글이 깨지지 않도록 맨 앞에 BOM을 붙인다
    return "\uFEFF" + [head, ...body].join("\r\n");
}

export function toJson(rows: Reflection[], weekly: WeeklyReflection[] = []): string {
    return JSON.stringify(
        {
            app: "baljachwi-reflect",
            version: 1,
            exportedAt: new Date().toISOString(),
            reflections: rows.map((r) => ({ day: r.day, mood: r.mood, emotions: r.emotions, body: r.body })),
            weekly: weekly.map((w) => ({ week_start: w.week_start, body: w.body })),
        },
        null,
        2,
    );
}

export type ParsedBackup = { rows: BackupRow[]; weekly: BackupWeekly[]; skipped: number };

/** "2026-02-31"처럼 달력에 없는 날짜는 걸러낸다 */
function isRealDay(day: string): boolean {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const [y, m, d] = day.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

/** 내보낸 JSON 백업 파일을 읽어 올바른 행만 골라낸다. 같은 날짜가 여러 번이면 마지막 것을 쓴다 */
export function parseBackup(text: string): ParsedBackup {
    const root = JSON.parse(text) as { reflections?: unknown; weekly?: unknown };
    if (!root || !Array.isArray(root.reflections)) throw new Error("회고 목록이 없는 파일이에요");
    if (root.reflections.length > 20000) throw new Error("한 번에 가져올 수 있는 개수(20,000일)를 넘었어요");

    const byDay = new Map<string, BackupRow>();
    let skipped = 0;
    root.reflections.forEach((raw) => {
        if (raw === null || typeof raw !== "object") {
            skipped += 1;
            return;
        }
        const o = raw as Record<string, unknown>;
        const day = typeof o.day === "string" ? o.day : "";
        const valid = isRealDay(day);
        const moodOk = o.mood == null || (Number.isInteger(o.mood) && (o.mood as number) >= 1 && (o.mood as number) <= 5);
        if (!valid || !moodOk) {
            skipped += 1;
            return;
        }
        const emotions = Array.isArray(o.emotions)
            ? [...new Set(o.emotions.filter((e): e is string => typeof e === "string" && e.length > 0 && e.length <= 30))].slice(0, 3)
            : [];
        byDay.set(day, {
            day,
            body: typeof o.body === "string" ? o.body.slice(0, 200) : "",
            mood: (o.mood as number | null | undefined) ?? null,
            emotions,
        });
    });

    // 주간 회고 (예전 백업 파일에는 없을 수 있다). 주 시작일은 일요일이어야 한다
    const weeklyByStart = new Map<string, BackupWeekly>();
    if (Array.isArray(root.weekly)) {
        root.weekly.forEach((raw) => {
            if (raw === null || typeof raw !== "object") {
                skipped += 1;
                return;
            }
            const o = raw as Record<string, unknown>;
            const start = typeof o.week_start === "string" ? o.week_start : "";
            const body = typeof o.body === "string" ? o.body.trim().slice(0, 400) : "";
            const [y, m, d] = start.split("-").map(Number);
            if (!isRealDay(start) || new Date(y, m - 1, d).getDay() !== 0 || !body) {
                skipped += 1;
                return;
            }
            weeklyByStart.set(start, { week_start: start, body });
        });
    }
    return {
        rows: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)),
        weekly: [...weeklyByStart.values()].sort((a, b) => a.week_start.localeCompare(b.week_start)),
        skipped,
    };
}

/** 가져온 회고를 저장한다. 같은 날짜의 기존 회고는 가져온 내용으로 바뀐다 */
export async function importRows(userId: string, rows: BackupRow[], weekly: BackupWeekly[] = []) {
    for (let i = 0; i < rows.length; i += 200) {
        const chunk = rows.slice(i, i + 200).map((r) => ({ user_id: userId, ...r }));
        const { error } = await supabase.from("daily_reflections").upsert(chunk, { onConflict: "user_id,day" });
        if (error) throw new Error(error.message);
    }
    for (let i = 0; i < weekly.length; i += 200) {
        const chunk = weekly.slice(i, i + 200).map((w) => ({ user_id: userId, ...w }));
        const { error } = await supabase.from("weekly_reflections").upsert(chunk, { onConflict: "user_id,week_start" });
        if (error) throw new Error(error.message);
    }
}

export function download(filename: string, mime: string, content: string) {
    const url = URL.createObjectURL(new Blob([content], { type: `${mime};charset=utf-8` }));
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}
