"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ACTIVITY_COLORS, activityLabel } from "@/lib/activity";
import { computeHome, HEAT_WEEKS, type HeatCell, type TripStat } from "@/lib/home";
import { projectRoute } from "@/lib/sharePreview";
import { formatDistance, formatElapsed } from "@/lib/stats";
import { supabase } from "@/lib/supabase";
import type { Trip } from "@/lib/types";

type Route = [number, number, number][];

const GOALS = [10, 20, 30, 50, 100];
const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];

/** "12.34 km" → ["12.34", "km"] */
function splitUnit(text: string): [string, string] {
    const i = text.lastIndexOf(" ");
    return i < 0 ? [text, ""] : [text.slice(0, i), text.slice(i + 1)];
}

const color = (key: string) => ACTIVITY_COLORS[key] ?? ACTIVITY_COLORS.other;

// ───────── 작은 그래프들 ─────────

function Ring({ progress }: { progress: number }) {
    const [p, setP] = useState(0);
    useEffect(() => {
        const id = requestAnimationFrame(() => setP(progress)); // 처음 열릴 때 채워지는 모션
        return () => cancelAnimationFrame(id);
    }, [progress]);
    const r = 42;
    const c = 2 * Math.PI * r;
    return (
        <div className="ring" role="img" aria-label={`주간 목표 ${Math.round(progress * 100)}% 달성`}>
            <svg viewBox="0 0 100 100" aria-hidden="true">
                <circle className="ring-track" cx="50" cy="50" r={r} fill="none" strokeWidth="10" />
                <circle
                    className="ring-fill"
                    cx="50"
                    cy="50"
                    r={r}
                    fill="none"
                    strokeWidth="10"
                    strokeDasharray={c}
                    strokeDashoffset={c * (1 - p)}
                    transform="rotate(-90 50 50)"
                />
            </svg>
            <span>{Math.round(progress * 100)}%</span>
        </div>
    );
}

function WeekBars({ days }: { days: { date: Date; meters: number; today: boolean }[] }) {
    const max = Math.max(1, ...days.map((d) => d.meters));
    return (
        <div className="weekbars">
            {days.map((d, i) => (
                <div key={i} className="wbar-col" title={formatDistance(d.meters)}>
                    <div className="wbar-area">
                        <div
                            className={`wbar${d.meters > 0 ? " has" : ""}${d.today ? " today" : ""}`}
                            style={{ height: d.meters > 0 ? `${Math.max(10, (d.meters / max) * 100)}%` : "6px" }}
                        />
                    </div>
                    <span className={d.today ? "today-label" : ""}>{WEEKDAYS[i]}</span>
                </div>
            ))}
        </div>
    );
}

function Donut({ shares }: { shares: { key: string; meters: number }[] }) {
    const total = shares.reduce((s, x) => s + x.meters, 0);
    const r = 46;
    const c = 2 * Math.PI * r;
    const gap = shares.length > 1 ? 3 : 0;
    let offset = 0;
    const [num, unit] = splitUnit(formatDistance(total));
    return (
        <div className="donut-row">
            <div className="donut">
                <svg viewBox="0 0 120 120" aria-hidden="true">
                    {shares.map((s) => {
                        const len = (s.meters / total) * c;
                        const el = (
                            <circle
                                key={s.key}
                                cx="60"
                                cy="60"
                                r={r}
                                fill="none"
                                stroke={color(s.key)}
                                strokeWidth="18"
                                strokeDasharray={`${Math.max(len - gap, 0.5)} ${c}`}
                                strokeDashoffset={-offset}
                                transform="rotate(-90 60 60)"
                            />
                        );
                        offset += len;
                        return el;
                    })}
                </svg>
                <div className="donut-center">
                    <b>{num}</b>
                    <span>{unit}</span>
                </div>
            </div>
            <ul className="legend">
                {shares.map((s) => (
                    <li key={s.key} className="legend-item">
                        <i style={{ background: color(s.key), width: 10, height: 10, borderRadius: "50%" }} />
                        <span className="grow">{activityLabel(s.key)}</span>
                        <span className="muted">{Math.round((s.meters / total) * 100)}%</span>
                    </li>
                ))}
            </ul>
        </div>
    );
}

function RouteThumb({ route, stroke }: { route: Route; stroke: string }) {
    const { lines, start, end } = projectRoute(
        route.map(([lat, lon, seg]) => ({ lat, lon, seg })),
        160,
        100,
        14
    );
    return (
        <svg className="thumb" viewBox="0 0 160 100" aria-hidden="true">
            {lines.map((pts, i) => (
                <polyline
                    key={i}
                    points={pts}
                    fill="none"
                    stroke={stroke}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                />
            ))}
            {start && <circle cx={start[0]} cy={start[1]} r={4} fill={stroke} />}
            {end && <circle cx={end[0]} cy={end[1]} r={6} fill="var(--surface)" stroke={stroke} strokeWidth="3" />}
        </svg>
    );
}

function Heatmap({ cells, months }: { cells: HeatCell[]; months: string[] }) {
    return (
        <div className="heat-wrap" style={{ "--weeks": HEAT_WEEKS } as React.CSSProperties}>
            <div className="heat-months">
                {months.map((m, i) => (
                    <span key={i}>{m}</span>
                ))}
            </div>
            <div className="heat">
                {cells.map((c, i) => (
                    <div
                        key={i}
                        className={`hcell l${c.level}${c.future ? " off" : ""}`}
                        title={
                            c.future
                                ? ""
                                : `${c.date.toLocaleDateString("ko-KR", { month: "long", day: "numeric" })} · ${c.meters > 0 ? formatDistance(c.meters) : "기록 없음"
                                }`
                        }
                    />
                ))}
            </div>
            <div className="heat-legend">
                <span>적음</span>
                {[0, 1, 2, 3, 4].map((l) => (
                    <i key={l} className={`hcell l${l}`} />
                ))}
                <span>많음</span>
            </div>
        </div>
    );
}

// ───────── 홈 ─────────

export default function HomeView({ email }: { email: string }) {
    const [trips, setTrips] = useState<Trip[]>([]);
    const [stats, setStats] = useState<Record<string, TripStat>>({});
    const [routes, setRoutes] = useState<Record<string, Route>>({});
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [goal, setGoal] = useState(20);

    useEffect(() => {
        try {
            const saved = Number(window.localStorage.getItem("weeklyGoalKm"));
            if (GOALS.includes(saved)) setGoal(saved);
        } catch {
            /* 저장소를 쓸 수 없으면 기본값 */
        }
    }, []);

    useEffect(() => {
        (async () => {
            const [t, s, r] = await Promise.all([
                supabase
                    .from("trips")
                    .select("id,name,started_at,ended_at,activity_type")
                    .eq("deleted_at", 0)
                    .order("started_at", { ascending: false }),
                supabase.rpc("get_trip_stats"),
                supabase.rpc("get_recent_routes", { p_limit: 8, p_per_trip: 80 }),
            ]);
            if (t.error) return setError(t.error.message);
            if (s.error) return setError(s.error.message);
            setTrips(t.data as Trip[]);
            const sm: Record<string, TripStat> = {};
            (s.data as (TripStat & { trip_id: string })[]).forEach((x) => {
                sm[x.trip_id] = x;
            });
            setStats(sm);
            if (!r.error) {
                const rm: Record<string, Route> = {};
                (r.data as { trip_id: string; route: Route }[]).forEach((x) => {
                    rm[x.trip_id] = x.route;
                });
                setRoutes(rm);
            }
            setLoaded(true);
        })();
    }, []);

    const now = useMemo(() => new Date(), []);
    const home = useMemo(() => computeHome(trips, stats, now), [trips, stats, now]);
    const progress = Math.min(1, home.weekMeters / (goal * 1000));
    const [weekNum, weekUnit] = splitUnit(formatDistance(home.weekMeters));
    const [totalNum, totalUnit] = splitUnit(formatDistance(home.totalMeters));

    function changeGoal(v: number) {
        setGoal(v);
        try {
            window.localStorage.setItem("weeklyGoalKm", String(v));
        } catch {
            /* 무시 */
        }
    }

    return (
        <div className="home">
            <header className="home-top">
                <div className="home-date">
                    <div className="dow">{now.toLocaleDateString("ko-KR", { weekday: "long" })}</div>
                    <div className="day">{now.toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}</div>
                </div>
                <nav className="home-nav">
                    <Link href="/" className="btn">지도</Link>
                    <Link href="/reflect" className="btn">회고</Link>
                    <Link href="/stats" className="btn">통계</Link>
                    <Link href="/explore" className="btn">전체 지도</Link>
                    <Link href="/account" className="btn">계정</Link>
                </nav>
            </header>

            {error && <p className="error">{error}</p>}
            {!loaded && !error && <p className="hint">불러오는 중...</p>}

            {loaded && home.totalCount === 0 && (
                <section className="hcard">
                    <h3>아직 완료된 기록이 없어요</h3>
                    <p className="hint">앱에서 기록을 마치면 이번 주 거리, 활동 달력, 유형별 비중이 여기에 모여요. ({email})</p>
                </section>
            )}

            {loaded && home.totalCount > 0 && (
                <div className="home-grid">
                    {/* 이번 주 */}
                    <section className="hcard span-7">
                        <div className="week-top">
                            <div>
                                <p className="eyebrow">이번 주</p>
                                <div className="big">
                                    <span>{weekNum}</span>
                                    <span className="unit">{weekUnit}</span>
                                </div>
                                <p className="sub2">
                                    {home.weekCount}회 · 목표{" "}
                                    <select
                                        className="goal"
                                        aria-label="주간 목표"
                                        value={goal}
                                        onChange={(e) => changeGoal(Number(e.target.value))}
                                    >
                                        {GOALS.map((g) => (
                                            <option key={g} value={g}>
                                                {g}km
                                            </option>
                                        ))}
                                    </select>
                                </p>
                            </div>
                            <Ring progress={progress} />
                        </div>
                        <WeekBars days={home.weekDays} />
                    </section>

                    {/* 유형별 비중 */}
                    <section className="hcard span-5">
                        <div>
                            <h3>유형별 비중</h3>
                            <p className="sub">최근 30일</p>
                        </div>
                        {home.shares.length === 0 ? (
                            <p className="hint">최근 30일 동안 기록이 없어요.</p>
                        ) : (
                            <Donut shares={home.shares} />
                        )}
                    </section>

                    {/* 최근 기록 */}
                    <section className="hcard span-12">
                        <div className="card-head">
                            <h3>최근 기록</h3>
                            <Link href="/" className="link-btn">지도에서 보기</Link>
                        </div>
                        <div className="recent">
                            {home.recent.map((t) => (
                                <Link key={t.id} href={`/?trip=${t.id}`} className="rcard">
                                    {routes[t.id]?.length ? (
                                        <RouteThumb route={routes[t.id]} stroke={color(t.activity_type)} />
                                    ) : (
                                        <div className="thumb" />
                                    )}
                                    <b className="rname">{t.name}</b>
                                    <span className="rmeta">
                                        <i style={{ background: color(t.activity_type) }} />
                                        {activityLabel(t.activity_type)} ·{" "}
                                        {new Date(t.started_at).toLocaleDateString("ko-KR", { month: "short", day: "numeric" })}
                                    </span>
                                    <span className="rdist">{formatDistance(home.distOf(t))}</span>
                                </Link>
                            ))}
                        </div>
                    </section>

                    {/* 활동 달력 */}
                    <section className="hcard span-8">
                        <div>
                            <h3>활동 달력</h3>
                            <p className="sub">최근 {HEAT_WEEKS}주 · 진할수록 많이 이동한 날</p>
                        </div>
                        <Heatmap cells={home.heat} months={home.months} />
                    </section>

                    {/* 기록 */}
                    <section className="hcard span-4">
                        <h3>기록</h3>
                        <div className="tiles">
                            <div className="tile">
                                <b>{totalNum}</b>
                                <span>누적 거리 ({totalUnit})</span>
                            </div>
                            <div className="tile">
                                <b>{home.totalCount}회</b>
                                <span>기록 횟수</span>
                            </div>
                            <div className="tile">
                                <b>{formatElapsed(home.totalMovingMs)}</b>
                                <span>이동 시간</span>
                            </div>
                        </div>
                        {home.longestDistance && (
                            <Link href={`/?trip=${home.longestDistance.id}`} className="rec-row">
                                <span>
                                    <small>가장 멀리 간 기록</small>
                                    <b>{home.longestDistance.name}</b>
                                </span>
                                <em>{formatDistance(home.distOf(home.longestDistance))}</em>
                            </Link>
                        )}
                        {home.longestTime && (
                            <Link href={`/?trip=${home.longestTime.id}`} className="rec-row">
                                <span>
                                    <small>가장 오래 걸린 기록</small>
                                    <b>{home.longestTime.name}</b>
                                </span>
                                <em>{formatElapsed(home.elapsedOf(home.longestTime))}</em>
                            </Link>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
}