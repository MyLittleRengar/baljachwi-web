"use client";

import { useEffect, useMemo, useState } from "react";
import { won } from "@/lib/chagok";
import { useChagokReady } from "@/lib/dayData";
import { fetchPastEntries, pastTargets, type PastEntry } from "@/lib/onThisDay";
import { MOODS, emotionOf, formatDay } from "@/lib/reflections";
import { formatDistance } from "@/lib/stats";

export default function OnThisDay({ day, onPick }: { day: string; onPick: (day: string) => void }) {
    const ready = useChagokReady();
    const targets = useMemo(() => pastTargets(day), [day]);
    const [entries, setEntries] = useState<PastEntry[]>([]);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        setLoaded(false);
        fetchPastEntries(targets, ready)
            .then((rows) => {
                if (cancelled) return;
                setEntries(rows);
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
    }, [targets, ready]);

    return (
        <section className="reflect-card">
            <h3>지난 오늘</h3>
            <p className="hint">{formatDay(day)}과 같은 날의 지난 기록이에요.</p>

            {error && <p className="error">{error}</p>}

            {!loaded ? (
                <p className="hint">불러오는 중...</p>
            ) : entries.length === 0 ? (
                <div className="reflect-empty">
                    <span>🕰️</span>
                    <p className="hint">같은 날의 지난 기록이 아직 없어요. 오늘 남긴 회고는 내년 오늘 여기서 다시 볼 수 있어요.</p>
                </div>
            ) : (
                <ul className="reflect-list">
                    {entries.map((e) => {
                        const r = e.reflection;
                        const mood = MOODS.find((m) => m.value === r?.mood);
                        const dist = e.trips.filter((t) => t.ended_at != null).reduce((s, t) => s + t.distance_m, 0);
                        const [y] = e.day.split("-");
                        const extras = [
                            e.trips.length > 0 ? `발자취 ${e.trips.length}개 · ${formatDistance(dist)}` : null,
                            e.spend != null && e.spend > 0 ? `지출 ${won(e.spend)}` : null,
                        ].filter(Boolean);
                        return (
                            <li key={e.day}>
                                <button type="button" className="otd-item" onClick={() => onPick(e.day)}>
                                    <span className="otd-head">
                                        <b>{e.label}</b>
                                        <span className="hint">
                                            {y}년 {formatDay(e.day)}
                                        </span>
                                    </span>
                                    {r && (r.body || mood || r.emotions.length > 0) ? (
                                        <span className="otd-body">
                                            <span className="otd-mood">{mood?.emoji ?? "📝"}</span>
                                            <span>{r.body || mood?.label || "감정만 기록"}</span>
                                        </span>
                                    ) : (
                                        <span className="hint">이 날은 회고를 남기지 않았어요.</span>
                                    )}
                                    {r && r.emotions.length > 0 && (
                                        <span className="emo-tags">
                                            {r.emotions.map((k) => (
                                                <span key={k}>
                                                    {emotionOf(k)?.emoji} {emotionOf(k)?.label}
                                                </span>
                                            ))}
                                        </span>
                                    )}
                                    {extras.length > 0 && <span className="hint">{extras.join("  ·  ")}</span>}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </section>
    );
}