"use client";

import { useEffect, useMemo, useState } from "react";
import { MOODS, dayKey, emotionOf, formatDay } from "@/lib/reflections";
import { fetchMoodRange, type MoodRow } from "@/lib/summaryData";
import {
    WEEKLY_MAX,
    deleteWeekly,
    fetchWeekly,
    saveWeekly,
    weekEndOf,
    weekStartOf,
    weeklyPromptFor,
    type WeeklyReflection as WeeklyRow,
} from "@/lib/weekly";

/** 선택한 날이 속한 주(일~토)를 돌아보는 주간 회고 */
export default function WeeklyReflection({ day, userId }: { day: string; userId: string }) {
    const weekStart = weekStartOf(day);
    const weekEnd = weekEndOf(weekStart);
    const thisWeek = weekStartOf(dayKey(new Date()));
    const future = weekStart > thisWeek;

    const [row, setRow] = useState<WeeklyRow | null | undefined>(undefined); // undefined = 불러오는 중
    const [daily, setDaily] = useState<MoodRow[]>([]);
    const [body, setBody] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        setRow(undefined);
        setNotice(null);
        setError(null);
        Promise.all([fetchWeekly(weekStart), fetchMoodRange(weekStart, weekEnd)])
            .then(([w, d]) => {
                if (cancelled) return;
                setRow(w);
                setBody(w?.body ?? "");
                setDaily(d);
            })
            .catch((e: Error) => {
                if (cancelled) return;
                setRow(null);
                setBody("");
                setError(e.message);
            });
        return () => {
            cancelled = true;
        };
    }, [weekStart, weekEnd]);

    const stats = useMemo(() => {
        const rated = daily.filter((r) => r.mood != null);
        const avg = rated.length ? rated.reduce((s, r) => s + (r.mood ?? 0), 0) / rated.length : null;
        const emo = new Map<string, number>();
        daily.forEach((r) => r.emotions.forEach((k) => emo.set(k, (emo.get(k) ?? 0) + 1)));
        const top = [...emo.entries()].sort((a, b) => b[1] - a[1])[0];
        return {
            days: daily.length,
            avg,
            avgMood: avg == null ? null : MOODS[Math.min(4, Math.max(0, Math.round(avg) - 1))],
            top: top ? emotionOf(top[0]) : undefined,
        };
    }, [daily]);

    const dirty = body !== (row?.body ?? "");
    const canSave = !busy && row !== undefined && !future && dirty && body.trim().length > 0;

    async function save() {
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const saved = await saveWeekly(userId, weekStart, body.trim());
            setRow(saved);
            setBody(saved.body);
            setNotice("저장했어요");
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    async function remove() {
        if (!row || !window.confirm("이 주의 주간 회고를 삭제할까요?")) return;
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            await deleteWeekly(weekStart);
            setRow(null);
            setBody("");
            setNotice("삭제했어요");
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <section className="reflect-card">
            <div className="expense-head">
                <h3>주간 회고</h3>
                <span className="hint">
                    {formatDay(weekStart)} ~ {formatDay(weekEnd)}
                    {weekStart === thisWeek ? " · 이번 주" : ""}
                </span>
            </div>

            <div className="daytrip-sum">
                <span>
                    이 주 <b>{stats.days}</b>일 기록
                </span>
                {stats.avgMood && stats.avg != null && (
                    <span>
                        평균 <b>{stats.avgMood.emoji}</b> {stats.avg.toFixed(1)}
                    </span>
                )}
                {stats.top && (
                    <span>
                        가장 많이 느낀 감정 <b>{stats.top.emoji}</b> {stats.top.label}
                    </span>
                )}
            </div>

            {future ? (
                <p className="hint">아직 오지 않은 주예요. 그 주가 되면 돌아봐요.</p>
            ) : (
                <>
                    <p className="reflect-prompt">🗓️ {weeklyPromptFor(weekStart)}</p>
                    <textarea
                        className="reflect-input"
                        value={body}
                        maxLength={WEEKLY_MAX}
                        rows={5}
                        placeholder="한 주를 돌아보며 자유롭게 적어보세요"
                        onChange={(e) => setBody(e.target.value)}
                        disabled={row === undefined}
                    />
                    <div className="reflect-foot">
                        <span className="hint">
                            {body.length}/{WEEKLY_MAX}
                        </span>
                        <div className="reflect-actions">
                            {row && (
                                <button type="button" onClick={remove} disabled={busy}>
                                    삭제
                                </button>
                            )}
                            <button type="button" className="primary" onClick={save} disabled={!canSave}>
                                {busy ? "저장 중..." : "저장"}
                            </button>
                        </div>
                    </div>
                </>
            )}
            {error && <p className="error">{error}</p>}
            {notice && <p className="hint">{notice}</p>}
        </section>
    );
}