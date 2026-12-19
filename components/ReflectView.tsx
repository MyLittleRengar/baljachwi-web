"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Calendar from "@/components/Calendar";
import DayTimeline from "@/components/DayTimeline";
import PeriodSummary from "@/components/PeriodSummary";
import ReflectSearch from "@/components/ReflectSearch";
import {
    BODY_MAX,
    MOODS,
    dayKey,
    deleteReflection,
    fetchMonth,
    fetchTripDays,
    formatDay,
    monthKey,
    saveReflection,
    type Reflection,
} from "@/lib/reflections";

const moodOf = (value: number | null) => MOODS.find((m) => m.value === value);

export default function ReflectView({ email, userId }: { email: string; userId: string }) {
    const today = dayKey(new Date());
    const [month, setMonth] = useState(monthKey(new Date()));
    const [day, setDay] = useState(today);
    const [items, setItems] = useState<Reflection[]>([]);
    const [tripDays, setTripDays] = useState<Record<string, number>>({});
    const [loaded, setLoaded] = useState(false);
    const [body, setBody] = useState("");
    const [mood, setMood] = useState<number | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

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
    const counts = useMemo(() => Object.fromEntries(items.map((r) => [r.day, 1])), [items]);

    // 날짜를 고르거나 저장된 내용이 바뀌면 입력칸을 맞춘다
    useEffect(() => {
        if (!loaded) return;
        setBody(current?.body ?? "");
        setMood(current?.mood ?? null);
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

    const dirty = body !== (current?.body ?? "") || mood !== (current?.mood ?? null);
    const canSave = !busy && loaded && dirty && (body.trim().length > 0 || mood !== null);

    async function save() {
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            const row = await saveReflection(userId, day, body.trim(), mood);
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
                <span className="email">{email}</span>
            </header>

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
                    <p className="hint">{day === today ? "오늘 하루는 어땠나요?" : "이 날의 한 줄 회고"}</p>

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
                    </div>

                    <textarea
                        className="reflect-input"
                        value={body}
                        maxLength={BODY_MAX}
                        rows={4}
                        placeholder="오늘을 한 줄로 남겨보세요"
                        onChange={(e) => setBody(e.target.value)}
                        disabled={!loaded}
                    />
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

            <PeriodSummary month={month} day={day} />

            <ReflectSearch onPick={jumpTo} />

            <section className="reflect-card">
                <h3>
                    {y}년 {m}월 회고
                </h3>
                {!loaded ? (
                    <p className="hint">불러오는 중...</p>
                ) : items.length === 0 ? (
                    <p className="hint">이 달에는 아직 회고가 없어요.</p>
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
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </section>
        </div>
    );
}