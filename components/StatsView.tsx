"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { activityLabel } from "@/lib/activity";
import { supabase } from "@/lib/supabase";
import { formatDistance, formatElapsed } from "@/lib/stats";
import { summarize, type Mode, type TripStat } from "@/lib/summary";
import type { Trip } from "@/lib/types";

const TYPE_COLORS: Record<string, string> = {
    walk: "#1E88E5",
    run: "#7C5CFC",
    bike: "#14B8A6",
    car: "#F59E0B",
    other: "#94A3B8",
};

/** "12.34 km" → ["12.34", "km"] */
function splitUnit(text: string): [string, string] {
    const i = text.lastIndexOf(" ");
    return i < 0 ? [text, ""] : [text.slice(0, i), text.slice(i + 1)];
}

export default function StatsView({ email }: { email: string }) {
    const [trips, setTrips] = useState<Trip[]>([]);
    const [stats, setStats] = useState<Record<string, TripStat>>({});
    const [mode, setMode] = useState<Mode>("month");
    const [anchor, setAnchor] = useState(() => new Date());
    const [error, setError] = useState<string | null>(null);
    const [loaded, setLoaded] = useState(false);

    useEffect(() => {
        (async () => {
            const [t, s] = await Promise.all([
                supabase
                    .from("trips")
                    .select("id,name,started_at,ended_at,activity_type")
                    .eq("deleted_at", 0)
                    .order("started_at", { ascending: false }),
                supabase.rpc("get_trip_stats"),
            ]);
            if (t.error) return setError(t.error.message);
            if (s.error) return setError(s.error.message);
            setTrips(t.data as Trip[]);
            const map: Record<string, TripStat> = {};
            (s.data as (TripStat & { trip_id: string })[]).forEach((r) => {
                map[r.trip_id] = r;
            });
            setStats(map);
            setLoaded(true);
        })();
    }, []);

    const summary = useMemo(() => summarize(trips, stats, mode, anchor), [trips, stats, mode, anchor]);
    const max = Math.max(...summary.buckets.map((b) => b.distance), 0);
    const maxIndex = max > 0 ? summary.buckets.findIndex((b) => b.distance === max) : -1;

    function shift(delta: number) {
        setAnchor((a) =>
            mode === "month"
                ? new Date(a.getFullYear(), a.getMonth() + delta, 1)
                : new Date(a.getFullYear() + delta, 0, 1)
        );
    }

    const title =
        mode === "month" ? `${anchor.getFullYear()}년 ${anchor.getMonth() + 1}월` : `${anchor.getFullYear()}년`;
    const [heroNum, heroUnit] = splitUnit(formatDistance(summary.distance));
    const unitLabel = mode === "month" ? "날" : "달";

    return (
        <div className="stats-page">
            <header className="stats-top">
                <Link href="/" className="btn">
                    ← 지도로
                </Link>
                <span className="email">{email}</span>
            </header>

            <div className="stats-controls">
                <div className="seg" role="group" aria-label="기간 단위">
                    <button className={mode === "month" ? "on" : ""} onClick={() => setMode("month")}>
                        월간
                    </button>
                    <button className={mode === "year" ? "on" : ""} onClick={() => setMode("year")}>
                        연간
                    </button>
                </div>
                <div className="period">
                    <button onClick={() => shift(-1)} aria-label="이전">
                        ‹
                    </button>
                    <strong>{title}</strong>
                    <button onClick={() => shift(1)} aria-label="다음">
                        ›
                    </button>
                </div>
            </div>

            {error && <p className="error">{error}</p>}
            {!loaded && !error && <p className="hint">불러오는 중...</p>}

            {loaded && summary.count === 0 && (
                <p className="hint">이 기간에는 완료된 기록이 없어요. 앱에서 기록을 마치면 여기에 모여요.</p>
            )}

            {loaded && summary.count > 0 && (
                <>
                    <section>
                        <div>
                            <span className="hero-num">{heroNum}</span>
                            <span className="hero-unit">{heroUnit}</span>
                        </div>
                        <p className="hero-label">총 이동 거리</p>
                    </section>

                    <section className="metrics">
                        <div className="metric">
                            <b>{summary.count}회</b>
                            <span>기록</span>
                        </div>
                        <div className="metric">
                            <b>{formatElapsed(summary.elapsedMs)}</b>
                            <span>총 시간</span>
                        </div>
                        <div className="metric">
                            <b>{formatElapsed(summary.movingMs)}</b>
                            <span>이동 시간</span>
                        </div>
                        <div className="metric">
                            <b>{summary.avgKmh.toFixed(1)} km/h</b>
                            <span>평균 속도</span>
                        </div>
                        <div className="metric">
                            <b>{formatDistance(summary.distance / summary.count)}</b>
                            <span>회당 거리</span>
                        </div>
                    </section>

                    <section className="section">
                        <h3>{mode === "month" ? "일별 거리" : "월별 거리"}</h3>
                        <div className="bars">
                            {summary.buckets.map((b, i) => (
                                <div key={i} className="bar-col" title={`${b.label}: ${formatDistance(b.distance)}`}>
                                    <div className="bar-area">
                                        <div
                                            className={`bar${i === maxIndex ? " max" : ""}`}
                                            style={{ height: max > 0 ? `${(b.distance / max) * 100}%` : 0 }}
                                        />
                                    </div>
                                    <span>{mode === "month" ? (i === 0 || (i + 1) % 5 === 0 ? b.label : "") : b.label}</span>
                                </div>
                            ))}
                        </div>
                        <p className="hint">
                            가장 많이 간 {unitLabel}은 {formatDistance(max)}예요.
                        </p>
                    </section>

                    <section className="section">
                        <h3>활동 유형별</h3>
                        <div className="typebar" aria-hidden="true">
                            {summary.byType.map((t) => (
                                <div
                                    key={t.key}
                                    style={{
                                        width: `${summary.distance > 0 ? (t.distance / summary.distance) * 100 : 0}%`,
                                        background: TYPE_COLORS[t.key] ?? TYPE_COLORS.other,
                                    }}
                                />
                            ))}
                        </div>
                        <div>
                            {summary.byType.map((t) => (
                                <div key={t.key} className="type-row">
                                    <span className="dot" style={{ background: TYPE_COLORS[t.key] ?? TYPE_COLORS.other }} />
                                    <span>{activityLabel(t.key)}</span>
                                    <span className="muted hide-sm">{t.count}회</span>
                                    <span>{formatDistance(t.distance)}</span>
                                    <span className="muted">{formatElapsed(t.movingMs)}</span>
                                </div>
                            ))}
                        </div>
                    </section>

                    {(summary.longestDistance || summary.longestTime) && (
                        <section className="records">
                            {summary.longestDistance && (
                                <div className="record">
                                    <span>가장 멀리 간 기록</span>
                                    <b>{summary.longestDistance.name}</b>
                                    <span>{formatDistance(summary.stat(summary.longestDistance).distance_m)}</span>
                                </div>
                            )}
                            {summary.longestTime && (
                                <div className="record">
                                    <span>가장 오래 걸린 기록</span>
                                    <b>{summary.longestTime.name}</b>
                                    <span>{formatElapsed(summary.elapsed(summary.longestTime))}</span>
                                </div>
                            )}
                        </section>
                    )}
                </>
            )}
        </div>
    );
}