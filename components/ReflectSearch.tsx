"use client";

import { useEffect, useState } from "react";
import { MOODS, formatDay, searchReflections, type Reflection } from "@/lib/reflections";

export default function ReflectSearch({ onPick }: { onPick: (day: string) => void }) {
    const [q, setQ] = useState("");
    const [mood, setMood] = useState<number | null>(null);
    const [results, setResults] = useState<Reflection[]>([]);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const active = q.trim().length > 0 || mood !== null;

    // 입력이 멈추고 0.3초 뒤에 검색한다
    useEffect(() => {
        if (!active) {
            setResults([]);
            setError(null);
            return;
        }
        let cancelled = false;
        setBusy(true);
        const timer = setTimeout(() => {
            searchReflections(q, mood)
                .then((rows) => {
                    if (cancelled) return;
                    setResults(rows);
                    setError(null);
                })
                .catch((e: Error) => {
                    if (!cancelled) setError(e.message);
                })
                .finally(() => {
                    if (!cancelled) setBusy(false);
                });
        }, 300);
        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [q, mood, active]);

    return (
        <section className="reflect-card">
            <h3>회고 검색</h3>
            <input
                type="search"
                placeholder="회고에서 찾을 단어"
                value={q}
                onChange={(e) => setQ(e.target.value)}
            />
            <div className="mood-row" role="group" aria-label="기분 필터">
                {MOODS.map((mo) => (
                    <button
                        key={mo.value}
                        type="button"
                        aria-pressed={mood === mo.value}
                        aria-label={mo.label}
                        title={mo.label}
                        className={`mood-btn${mood === mo.value ? " on" : ""}`}
                        onClick={() => setMood(mood === mo.value ? null : mo.value)}
                    >
                        {mo.emoji}
                    </button>
                ))}
            </div>

            {error && <p className="error">{error}</p>}
            {!active ? (
                <p className="hint">단어를 입력하거나 기분을 골라 전체 기간의 회고를 찾아보세요.</p>
            ) : busy ? (
                <p className="hint">검색 중...</p>
            ) : results.length === 0 ? (
                <p className="hint">검색 결과가 없어요.</p>
            ) : (
                <>
                    <p className="hint">
                        {results.length}건{results.length === 50 ? " (최신 50건까지 표시)" : ""}
                    </p>
                    <ul className="reflect-list">
                        {results.map((r) => (
                            <li key={r.id}>
                                <button type="button" className="reflect-item" onClick={() => onPick(r.day)}>
                                    <span className="reflect-mood">
                                        {MOODS.find((mo) => mo.value === r.mood)?.emoji ?? "·"}
                                    </span>
                                    <span className="reflect-day">{formatDay(r.day)}</span>
                                    <span className="reflect-text">{r.body || "(기분만 기록)"}</span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}