"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Calendar from "@/components/Calendar";
import DayTimeline from "@/components/DayTimeline";
import OnThisDay from "@/components/OnThisDay";
import PeriodSummary from "@/components/PeriodSummary";
import WeeklyReflection from "@/components/WeeklyReflection";
import ReflectSearch from "@/components/ReflectSearch";
import YearHeatmap from "@/components/YearHeatmap";
import {
    BODY_MAX,
    EMOTIONS,
    EMOTION_MAX,
    MOODS,
    dayKey,
    deleteReflection,
    emotionOf,
    fetchMonth,
    fetchTripDays,
    formatDay,
    monthKey,
    promptFor,
    saveReflection,
    type Reflection,
} from "@/lib/reflections";
import { useStreaks } from "@/lib/streak";

const moodOf = (value: number | null) => MOODS.find((m) => m.value === value);
const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((v, i) => v === b[i]);

export default function ReflectView({ email, userId }: { email: string; userId: string }) {
    const today = dayKey(new Date());
    const [month, setMonth] = useState(monthKey(new Date()));
    const [day, setDay] = useState(today);
    const [items, setItems] = useState<Reflection[]>([]);
    const [tripDays, setTripDays] = useState<Record<string, number>>({});
    const [loaded, setLoaded] = useState(false);
    const [body, setBody] = useState("");
    const [mood, setMood] = useState<number | null>(null);
    const [emotions, setEmotions] = useState<string[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    // 지도 등에서 /reflect?day=YYYY-MM-DD로 들어오면 그 날짜를 연다
    useEffect(() => {
        const q = new URLSearchParams(window.location.search).get("day");
        if (q && /^\d{4}-\d{2}-\d{2}$/.test(q)) {
            setMonth(q.slice(0, 7));
            setDay(q);
        }
    }, []);

    // 달이 바뀌면 그 달의 회고를 다시 가져온다
    useEffect(() => {
        let cancelled = false;
        setLoaded(false);
        fetchMonth(month)
            .then((rows) => {
                if (cancelled) return;
                setItems(rows);
                setError(null);
                setLoaded(true);
            })
            .catch((e: Error) => {
                if (cancelled) return;
                setError(e.message);
                setLoaded(true);
            });
        return () => {
            cancelled = true;
        };
    }, [month]);

    // 그 달에 발자취 기록이 있는 날(달력 보조 점)
    useEffect(() => {
        let cancelled = false;
        fetchTripDays(month)
            .then((d) => {
                if (!cancelled) setTripDays(d);
            })
            .catch(() => {
                if (!cancelled) setTripDays({});
            });
        return () => {
            cancelled = true;
        };
    }, [month]);

    const current = useMemo(() => items.find((r) => r.day === day) ?? null, [items, day]);
    const streaks = useStreaks(`${items.length}:${current?.updated_at ?? ""}`);
    const counts = useMemo(() => Object.fromEntries(items.map((r) => [r.day, 1])), [items]);

    // 이 달의 기록 요약(상단 카드)
    const monthStats = useMemo(() => {
        const rated = items.filter((r) => r.mood != null);
        const avg = rated.length ? rated.reduce((s, r) => s + (r.mood ?? 0), 0) / rated.length : null;
        const emo = new Map<string, number>();
        items.forEach((r) => r.emotions.forEach((k) => emo.set(k, (emo.get(k) ?? 0) + 1)));
        const top = [...emo.entries()].sort((a, b) => b[1] - a[1])[0];
        return {
            days: items.length,
            avg,
            avgMood: avg == null ? null : MOODS[Math.min(4, Math.max(0, Math.round(avg) - 1))],
            top: top ? { emotion: emotionOf(top[0]), n: top[1] } : null,
        };
    }, [items]);

    // 날짜를 고르거나 저장된 내용이 바뀌면 입력칸을 맞춘다
    useEffect(() => {
        if (!loaded) return;
        setBody(current?.body ?? "");
        setMood(current?.mood ?? null);
        setEmotions(current?.emotions ?? []);
    }, [day, current, loaded]);

    function changeMonth(next: string) {
        setMonth(next);
        setDay(next === monthKey(new Date()) ? today : `${next}-01`);
        setNotice(null);
    }

    function goToday() {
        setMonth(monthKey(new Date()));
        setDay(today);
        setNotice(null);
    }

    // 검색 결과에서 고른 날짜로 이동한다
    function jumpTo(target: string) {
        setMonth(target.slice(0, 7));
        setDay(target);
        setNotice(null);
        window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function pickDay(next: string | null) {
        if (!next) return;
        setDay(next);
        setNotice(null);
    }

    function toggleEmotion(key: string) {
        setNotice(null);
        setEmotions((prev) => {
            if (prev.includes(key)) return prev.filter((k) => k !== key);
            if (prev.length >= EMOTION_MAX) {
                setNotice(`감정은 최대 ${EMOTION_MAX}개까지 고를 수 있어요`);
                return prev;
            }
            return [...prev, key];
        });
    }

    const dirty =
        body !== (current?.body ?? "") ||
        mood !== (current?.mood ?? null) ||
        !sameList(emotions, current?.emotions ?? []);
    const canSave = !busy && loaded && dirty && (body.trim().length > 0 || mood !== null || emotions.length > 0);

    async function save() {
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const row = await saveReflection(userId, day, body.trim(), mood, emotions);
            setItems((prev) => [row, ...prev.filter((r) => r.day !== row.day)].sort((a, b) => b.day.localeCompare(a.day)));
            setNotice("저장했어요");
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    async function remove() {
        if (!current || !window.confirm(`${formatDay(day)} 회고를 삭제할까요?`)) return;
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            await deleteReflection(day);
            setItems((prev) => prev.filter((r) => r.day !== day));
            setNotice("삭제했어요");
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    const [y, m] = month.split("-").map(Number);

    return (
        <div className="stats-page">
            <header className="stats-top">
                <Link href="/" className="btn">
                    ← 지도로
                </Link>
                <div className="stats-top-right">
                    <Link href="/reflect/insights" className="btn">
                        🔍 인사이트
                    </Link>
                    <Link href="/reflect/report" className="btn">
                        📖 회고록 리포트
                    </Link>
                    <span className="email">{email}</span>
                </div>
            </header>

            <section className="reflect-hero">
                <div>
                    <p className="hint">
                        {y}년 {m}월
                    </p>
                    <h2>{monthStats.days > 0 ? `${monthStats.days}일 기록했어요` : "이번 달 첫 회고를 남겨보세요"}</h2>
                </div>
                {streaks && streaks.total > 0 && (
                    <div className="streak">
                        <span className="streak-main">
                            <b>🔥 {streaks.current}일</b> 연속 기록
                        </span>
                        <span className="hint">
                            {!streaks.writtenToday && streaks.current > 0
                                ? `오늘 쓰면 ${streaks.current + 1}일째예요`
                                : !streaks.writtenToday
                                    ? "오늘 쓰면 연속 기록이 시작돼요"
                                    : "오늘 기록 완료"}
                            {" · "}최장 {streaks.longest}일 · 총 {streaks.total}일
                        </span>
                    </div>
                )}
                {monthStats.days > 0 && (
                    <div className="hero-stats">
                        {monthStats.avgMood && monthStats.avg != null && (
                            <span>
                                평균 기분 <b>{monthStats.avgMood.emoji}</b> {monthStats.avg.toFixed(1)}
                            </span>
                        )}
                        {monthStats.top?.emotion && (
                            <span>
                                가장 많이 느낀 감정 <b>{monthStats.top.emotion.emoji}</b> {monthStats.top.emotion.label}
                            </span>
                        )}
                    </div>
                )}
            </section>

            <div className="reflect-grid">
                <section className="reflect-card">
                    <Calendar
                        month={month}
                        counts={counts}
                        extra={tripDays}
                        selectedDay={day}
                        onMonth={changeMonth}
                        onDay={pickDay}
                    />
                    <div className="cal-foot">
                        <span className="hint">
                            <span className="cal-key">●</span> 회고 <span className="cal-key x">●</span> 발자취
                        </span>
                        <button type="button" onClick={goToday} disabled={month === monthKey(new Date()) && day === today}>
                            오늘
                        </button>
                    </div>
                </section>

                <section className="reflect-card reflect-editor">
                    <h3>{formatDay(day)}</h3>

                    <div className="field-block">
                        <span className="field-label">오늘의 기분</span>
                        <div className="mood-row" role="radiogroup" aria-label="기분">
                            {MOODS.map((mo) => (
                                <button
                                    key={mo.value}
                                    type="button"
                                    role="radio"
                                    aria-checked={mood === mo.value}
                                    aria-label={mo.label}
                                    title={mo.label}
                                    className={`mood-btn${mood === mo.value ? " on" : ""}`}
                                    onClick={() => setMood(mood === mo.value ? null : mo.value)}
                                >
                                    {mo.emoji}
                                </button>
                            ))}
                            <span className="mood-name">{moodOf(mood)?.label ?? "선택해 주세요"}</span>
                        </div>
                    </div>

                    <div className="field-block">
                        <span className="field-label">
                            느낀 감정 <em>최대 {EMOTION_MAX}개 · {emotions.length}개 선택</em>
                        </span>
                        <div className="emo-grid" role="group" aria-label="감정">
                            {EMOTIONS.map((e) => (
                                <button
                                    key={e.key}
                                    type="button"
                                    aria-pressed={emotions.includes(e.key)}
                                    className={`emo-chip${emotions.includes(e.key) ? " on" : ""}`}
                                    onClick={() => toggleEmotion(e.key)}
                                >
                                    <span>{e.emoji}</span>
                                    {e.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="field-block">
                        <span className="field-label">한 줄 회고</span>
                        <p className="reflect-prompt">💭 {promptFor(day)}</p>
                        <textarea
                            className="reflect-input"
                            value={body}
                            maxLength={BODY_MAX}
                            rows={4}
                            placeholder="오늘을 한 줄로 남겨보세요"
                            onChange={(e) => setBody(e.target.value)}
                            disabled={!loaded}
                        />
                    </div>

                    <div className="reflect-foot">
                        <span className="hint">
                            {body.length}/{BODY_MAX}
                        </span>
                        <div className="reflect-actions">
                            {current && (
                                <button type="button" onClick={remove} disabled={busy}>
                                    삭제
                                </button>
                            )}
                            <button type="button" className="primary" onClick={save} disabled={!canSave}>
                                {busy ? "저장 중..." : "저장"}
                            </button>
                        </div>
                    </div>
                    {error && <p className="error">{error}</p>}
                    {notice && <p className="hint">{notice}</p>}
                </section>
            </div>

            <DayTimeline day={day} reflection={current} />

            <WeeklyReflection day={day} userId={userId} />

            <OnThisDay day={day} onPick={jumpTo} />

            <PeriodSummary month={month} day={day} />

            <YearHeatmap onPick={jumpTo} refreshKey={`${items.length}:${current?.updated_at ?? ""}`} />

            <ReflectSearch onPick={jumpTo} />

            <section className="reflect-card">
                <h3>
                    {y}년 {m}월 회고
                </h3>
                {!loaded ? (
                    <p className="hint">불러오는 중...</p>
                ) : items.length === 0 ? (
                    <div className="reflect-empty">
                        <span>📝</span>
                        <p className="hint">이 달에는 아직 회고가 없어요.</p>
                    </div>
                ) : (
                    <ul className="reflect-list">
                        {items.map((r) => (
                            <li key={r.id}>
                                <button
                                    type="button"
                                    className={`reflect-item${r.day === day ? " sel" : ""}`}
                                    onClick={() => pickDay(r.day)}
                                >
                                    <span className="reflect-mood">{moodOf(r.mood)?.emoji ?? "·"}</span>
                                    <span className="reflect-day">{formatDay(r.day)}</span>
                                    <span className="reflect-text">{r.body || "(기분만 기록)"}</span>
                                    {r.emotions.length > 0 && (
                                        <span className="reflect-emos" aria-hidden="true">
                                            {r.emotions.map((k) => emotionOf(k)?.emoji).join("")}
                                        </span>
                                    )}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>

            <div className="reflect-footer-link">
                <Link href="/reflect/backup" className="btn">
                    💾 회고 내보내기·백업
                </Link>
            </div>
        </div>
    );
}