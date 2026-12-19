"use client";

import { useEffect, useMemo, useState } from "react";
import { MOODS, dayKey, formatDay } from "@/lib/reflections";
import { fetchMoodRange, type MoodRow } from "@/lib/summaryData";

const DAY_MS = 86_400_000;

export default function YearHeatmap({ onPick, refreshKey }: { onPick: (day: string) => void; refreshKey: string }) {
    const thisYear = new Date().getFullYear();
    const todayKey = dayKey(new Date());
    const [year, setYear] = useState(thisYear);
    const [rows, setRows] = useState<MoodRow[]>([]);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // 연도가 바뀌거나 회고가 저장·삭제되면 그 해의 기록을 다시 가져온다
    useEffect(() => {
        let cancelled = false;
        setLoaded(false);
        fetchMoodRange(`${year}-01-01`, `${year}-12-31`)
            .then((r) => {
                if (cancelled) return;
                setRows(r);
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
    }, [year, refreshKey]);

    const byDay = useMemo(() => new Map(rows.map((r) => [r.day, r])), [rows]);

    // 1월 1일이 무슨 요일인지에 맞춰 열(주)을 계산한다
    const layout = useMemo(() => {
        const first = new Date(year, 0, 1);
        const offset = first.getDay();
        const total = Math.round((new Date(year + 1, 0, 1).getTime() - first.getTime()) / DAY_MS);
        const days = Array.from({ length: total }, (_, i) => dayKey(new Date(year, 0, 1 + i)));
        const cols = Math.ceil((offset + total) / 7);
        const labels = Array.from({ length: 12 }, (_, m) => {
            const dayIndex = Math.round((new Date(year, m, 1).getTime() - first.getTime()) / DAY_MS);
            return { month: m + 1, col: Math.floor((offset + dayIndex) / 7) };
        });
        return { offset, days, cols, labels };
    }, [year]);

    const stats = useMemo(() => {
        const rated = rows.filter((r) => r.mood != null);
        const avg = rated.length ? rated.reduce((s, r) => s + (r.mood ?? 0), 0) / rated.length : null;
        return {
            written: rows.length,
            avg,
            avgMood: avg == null ? null : MOODS[Math.min(4, Math.max(0, Math.round(avg) - 1))],
        };
    }, [rows]);

    return (
        <section className="reflect-card">
            <div className="expense-head">
                <h3>올해의 기분</h3>
                <div className="seg" role="group" aria-label="연도">
                    <button type="button" onClick={() => setYear((y) => y - 1)} aria-label="이전 해">
                        ‹
                    </button>
                    <span className="seg-label">{year}</span>
                    <button type="button" onClick={() => setYear((y) => y + 1)} disabled={year >= thisYear} aria-label="다음 해">
                        ›
                    </button>
                </div>
            </div>

            {error && <p className="error">{error}</p>}

            <div className="daytrip-sum">
                {loaded ? (
                    <>
                        <span>
                            <b>{stats.written}</b>일 기록
                        </span>
                        {stats.avgMood && stats.avg != null && (
                            <span>
                                평균 <b>{stats.avgMood.emoji}</b> {stats.avg.toFixed(1)}
                            </span>
                        )}
                    </>
                ) : (
                    <span>불러오는 중...</span>
                )}
            </div>

            <div className="hm-scroll">
                <div className="hm" style={{ ["--hm-cols" as string]: layout.cols }}>
                    <div className="hm-months" aria-hidden="true">
                        {layout.labels.map((l) => (
                            <span key={l.month} style={{ gridColumn: l.col + 1 }}>
                                {l.month}월
                            </span>
                        ))}
                    </div>
                    <div className="hm-grid">
                        {Array.from({ length: layout.offset }, (_, i) => (
                            <i key={`b${i}`} className="hm-cell blank" />
                        ))}
                        {layout.days.map((d) => {
                            const r = byDay.get(d);
                            if (!r) {
                                return <i key={d} className={`hm-cell empty${d > todayKey ? " future" : ""}`} title={formatDay(d)} />;
                            }
                            const mo = MOODS.find((m) => m.value === r.mood);
                            return (
                                <button
                                    key={d}
                                    type="button"
                                    className={`hm-cell m${r.mood ?? 0}`}
                                    title={`${formatDay(d)} · ${mo ? `${mo.emoji} ${mo.label}` : "기록만 있음"}`}
                                    aria-label={`${formatDay(d)} 회고 보기`}
                                    onClick={() => onPick(d)}
                                />
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className="hm-legend">
                <span className="hint">기분</span>
                {MOODS.map((m) => (
                    <span key={m.value} className="hm-key">
                        <i className={`hm-cell m${m.value}`} /> {m.emoji}
                    </span>
                ))}
                <span className="hm-key">
                    <i className="hm-cell m0" /> <span className="hint">점수 없음</span>
                </span>
            </div>
        </section>
    );
}