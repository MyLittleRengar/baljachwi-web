"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { activityLabel } from "@/lib/activity";
import { supabase } from "@/lib/supabase";
import { formatDistance, formatElapsed } from "@/lib/stats";
import { summarize, type Mode, type TripStat } from "@/lib/summary";
import type { Trip } from "@/lib/types";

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
    const max = Math.max(...summary.buckets.map((b) => b.distance), 1);

    function shift(delta: number) {
        setAnchor((a) =>
            mode === "month" ? new Date(a.getFullYear(), a.getMonth() + delta, 1) : new Date(a.getFullYear() + delta, 0, 1)
        );
    }

    const title = mode === "month" ? `${anchor.getFullYear()}년 ${anchor.getMonth() + 1}월` : `${anchor.getFullYear()}년`;

    return (
        <div className="stats-page">
            <header className="stats-head">
                <Link href="/" className="btn">
                    ← 지도
                </Link>
                <strong>통계</strong>
                <span className="email">{email}</span>
            </header>

            <div className="row">
                <button className={mode === "month" ? "primary" : ""} onClick={() => setMode("month")}>
                    월간
                </button>
                <button className={mode === "year" ? "primary" : ""} onClick={() => setMode("year")}>
                    연간
                </button>
            </div>

            <div className="row spread">
                <button onClick={() => shift(-1)}>‹</button>
                <strong>{title}</strong>
                <button onClick={() => shift(1)}>›</button>
            </div>

            {error && <p className="error">{error}</p>}
            {!loaded && !error && <p className="hint">불러오는 중...</p>}

            {loaded && summary.count === 0 && <p className="hint">이 기간에는 완료된 기록이 없어요.</p>}

            {loaded && summary.count > 0 && (
                <>
                    <div className="cards">
                        <div className="card"><b>{summary.count}회</b><span>기록</span></div>
                        <div className="card"><b>{formatDistance(summary.distance)}</b><span>총 거리</span></div>
                        <div className="card"><b>{formatElapsed(summary.elapsedMs)}</b><span>총 시간</span></div>
                        <div className="card"><b>{formatElapsed(summary.movingMs)}</b><span>이동 시간</span></div>
                        <div className="card"><b>{summary.avgKmh.toFixed(1)} km/h</b><span>평균 속도</span></div>
                        <div className="card"><b>{formatDistance(summary.distance / summary.count)}</b><span>회당 거리</span></div>
                    </div>

                    <h3>{mode === "month" ? "일별 거리" : "월별 거리"}</h3>
                    <div className="bars">
                        {summary.buckets.map((b, i) => (
                            <div key={i} className="bar-col" title={`${b.label}: ${formatDistance(b.distance)}`}>
                                <div className="bar-area">
                                    <div className="bar" style={{ height: `${(b.distance / max) * 100}%` }} />
                                </div>
                                <span>{mode === "month" ? (i === 0 || (i + 1) % 5 === 0 ? b.label : "") : b.label}</span>
                            </div>
                        ))}
                    </div>
                    <p className="hint">가장 많이 간 {mode === "month" ? "날" : "달"}: {formatDistance(max)}</p>

                    <h3>활동 유형별</h3>
                    <table className="type-table">
                        <thead>
                            <tr><th>유형</th><th>횟수</th><th>거리</th><th>이동 시간</th></tr>
                        </thead>
                        <tbody>
                            {summary.byType.map((t) => (
                                <tr key={t.key}>
                                    <td>{activityLabel(t.key)}</td>
                                    <td>{t.count}회</td>
                                    <td>{formatDistance(t.distance)}</td>
                                    <td>{formatElapsed(t.movingMs)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>

                    {summary.longestDistance && (
                        <p>
                            <b>가장 멀리 간 기록</b>
                            <br />
                            {summary.longestDistance.name} · {formatDistance(summary.stat(summary.longestDistance).distance_m)}
                        </p>
                    )}
                    {summary.longestTime && (
                        <p>
                            <b>가장 오래 걸린 기록</b>
                            <br />
                            {summary.longestTime.name} · {formatElapsed(summary.elapsed(summary.longestTime))}
                        </p>
                    )}
                </>
            )}
        </div>
    );
}