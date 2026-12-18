"use client";

import { useEffect, useState } from "react";
import { ACTIVITY_COLORS, activityLabel } from "@/lib/activity";
import { fetchDayTrips, type DayTrip } from "@/lib/dayTrips";
import { formatDistance, formatElapsed } from "@/lib/stats";

const time = (ms: number) =>
    new Date(ms).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

export default function DayTrips({ day }: { day: string }) {
    const [trips, setTrips] = useState<DayTrip[]>([]);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        setLoaded(false);
        fetchDayTrips(day)
            .then((rows) => {
                if (cancelled) return;
                setTrips(rows);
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
    }, [day]);

    const done = trips.filter((t) => t.ended_at != null);
    const totalDistance = done.reduce((s, t) => s + t.distance_m, 0);
    const totalElapsed = done.reduce((s, t) => s + ((t.ended_at ?? t.started_at) - t.started_at), 0);

    return (
        <section className="reflect-card">
            <h3>이 날의 발자취</h3>
            {!loaded ? (
                <p className="hint">불러오는 중...</p>
            ) : error ? (
                <p className="error">{error}</p>
            ) : trips.length === 0 ? (
                <p className="hint">이 날은 기록이 없어요.</p>
            ) : (
                <>
                    <div className="daytrip-sum">
                        <span>
                            <b>{trips.length}</b>개 기록
                        </span>
                        <span>
                            총 <b>{formatDistance(totalDistance)}</b>
                        </span>
                        <span>
                            이동 <b>{formatElapsed(totalElapsed)}</b>
                        </span>
                    </div>
                    <ul className="daytrip-list">
                        {trips.map((t) => (
                            <li key={t.id} className="daytrip-item">
                                <i
                                    className="daytrip-dot"
                                    style={{ background: ACTIVITY_COLORS[t.activity_type] ?? ACTIVITY_COLORS.other }}
                                />
                                <div className="daytrip-main">
                                    <strong>{t.name}</strong>
                                    <span className="hint">
                                        {activityLabel(t.activity_type)} · {time(t.started_at)}
                                        {t.ended_at != null ? `–${time(t.ended_at)}` : " · 기록 중"}
                                    </span>
                                </div>
                                <div className="daytrip-num">
                                    <b>{formatDistance(t.distance_m)}</b>
                                    {t.ended_at != null && (
                                        <span className="hint">{formatElapsed(t.ended_at - t.started_at)}</span>
                                    )}
                                </div>
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    );
}