"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import OverviewMap, { type HeatCell, type OverviewRoute } from "@/components/OverviewMap";
import { ACTIVITY_COLORS, ACTIVITY_KEYS, activityLabel } from "@/lib/activity";
import { supabase } from "@/lib/supabase";

type Mode = "routes" | "heat";
type Period = "month" | "3m" | "year" | "all" | "custom";

const MAX = Number.MAX_SAFE_INTEGER;
const LIMIT = 300;

function periodRange(period: Period, from: string, to: string): [number, number] {
    const now = new Date();
    switch (period) {
        case "month":
            return [new Date(now.getFullYear(), now.getMonth(), 1).getTime(), MAX];
        case "3m":
            return [new Date(now.getFullYear(), now.getMonth() - 2, 1).getTime(), MAX];
        case "year":
            return [new Date(now.getFullYear(), 0, 1).getTime(), MAX];
        case "custom": {
            const f = from ? new Date(`${from}T00:00:00`).getTime() : 0;
            const t = to ? new Date(`${to}T00:00:00`).getTime() + 86_400_000 : MAX;
            return [f, t];
        }
        default:
            return [0, MAX];
    }
}

export default function ExploreView({ email }: { email: string }) {
    const [mode, setMode] = useState<Mode>("routes");
    const [period, setPeriod] = useState<Period>("year");
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [type, setType] = useState("all");
    const [routes, setRoutes] = useState<OverviewRoute[]>([]);
    const [cells, setCells] = useState<HeatCell[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedId, setSelectedId] = useState<string | null>(null);

    const [fromMs, toMs] = useMemo(() => periodRange(period, from, to), [period, from, to]);

    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(null);
        setSelectedId(null);
        (async () => {
            const p_type = type === "all" ? null : type;
            const res =
                mode === "routes"
                    ? await supabase.rpc("get_overview_routes", { p_from: fromMs, p_to: toMs, p_type, p_per_trip: 200 })
                    : await supabase.rpc("get_heat_cells", { p_from: fromMs, p_to: toMs, p_type });
            if (cancelled) return;
            if (res.error) {
                setError(res.error.message);
            } else if (mode === "routes") {
                setRoutes((res.data ?? []) as OverviewRoute[]);
            } else {
                setCells((res.data ?? []) as HeatCell[]);
            }
            setLoading(false);
        })();
        return () => {
            cancelled = true;
        };
    }, [mode, fromMs, toMs, type]);

    const picked = routes.find((r) => r.trip_id === selectedId) ?? null;
    const presentTypes = ACTIVITY_KEYS.filter((k) => routes.some((r) => r.activity_type === k));

    return (
        <div className="app">
            <aside className="side">
                <header className="side-head">
                    <strong>전체 지도</strong>
                    <span className="email">{email}</span>
                    <div className="actions">
                        <Link href="/" className="btn">
                            ← 대시보드
                        </Link>
                    </div>
                </header>

                <div className="explore-body">
                    <div className="seg" role="group" aria-label="보기 방식">
                        <button className={mode === "routes" ? "on" : ""} onClick={() => setMode("routes")}>
                            경로 겹쳐보기
                        </button>
                        <button className={mode === "heat" ? "on" : ""} onClick={() => setMode("heat")}>
                            히트맵
                        </button>
                    </div>

                    <div className="field">
                        <label>기간</label>
                        <select value={period} onChange={(e) => setPeriod(e.target.value as Period)}>
                            <option value="month">이번 달</option>
                            <option value="3m">최근 3개월</option>
                            <option value="year">올해</option>
                            <option value="all">전체</option>
                            <option value="custom">직접 선택</option>
                        </select>
                    </div>
                    {period === "custom" && (
                        <div className="row">
                            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="시작일" />
                            <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="종료일" />
                        </div>
                    )}

                    <div className="field">
                        <label>활동 유형</label>
                        <select value={type} onChange={(e) => setType(e.target.value)}>
                            <option value="all">전체</option>
                            {ACTIVITY_KEYS.map((k) => (
                                <option key={k} value={k}>
                                    {activityLabel(k)}
                                </option>
                            ))}
                        </select>
                    </div>

                    {error && <p className="error">{error}</p>}

                    {mode === "routes" ? (
                        <>
                            <p className="hint">
                                기록 {routes.length}개
                                {routes.length >= LIMIT && ` (최근 ${LIMIT}개까지 표시해요)`}
                            </p>
                            <div className="legend">
                                {presentTypes.map((k) => (
                                    <div key={k} className="legend-item">
                                        <i style={{ background: ACTIVITY_COLORS[k] }} />
                                        {activityLabel(k)}
                                    </div>
                                ))}
                            </div>
                            {picked && (
                                <div className="pick">
                                    <b>{picked.name}</b>
                                    <span className="meta">
                                        {activityLabel(picked.activity_type)} ·{" "}
                                        {new Date(picked.started_at).toLocaleDateString("ko-KR", {
                                            year: "numeric",
                                            month: "long",
                                            day: "numeric",
                                        })}
                                    </span>
                                    <div className="row">
                                        <Link href={`/?trip=${picked.trip_id}`} className="btn">
                                            이 기록 열기
                                        </Link>
                                        <button onClick={() => setSelectedId(null)}>선택 해제</button>
                                    </div>
                                </div>
                            )}
                            {!picked && routes.length > 0 && <p className="hint">지도에서 선을 누르면 그 기록을 강조해요.</p>}
                        </>
                    ) : (
                        <p className="hint">
                            {cells.length.toLocaleString()}개 구역. 진할수록 서로 다른 기록이 그 길을 더 자주 지나간 곳이에요.
                        </p>
                    )}
                </div>
            </aside>

            <main className="map-wrap">
                <OverviewMap
                    mode={mode}
                    routes={routes}
                    cells={cells}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    fitKey={`${mode}|${fromMs}|${toMs}|${type}`}
                />
                {loading && <div className="overlay">불러오는 중...</div>}
            </main>
        </div>
    );
}