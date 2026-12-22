"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MarkerPanel from "@/components/MarkerPanel";
import SharePanel from "@/components/SharePanel";
import StatsBar from "@/components/StatsBar";
import TripReflection from "@/components/TripReflection";
import TripMap from "@/components/TripMap";
import { activityLabel } from "@/lib/activity";
import { supabase } from "@/lib/supabase";
import { computeStats, formatDistance } from "@/lib/stats";
import type { Marker, Point, Trip } from "@/lib/types";
import Link from "next/link";
import TripFilters from "@/components/TripFilters";
import { applyFilters, defaultFilters, type Filters } from "@/lib/filters";
import ExportMenu from "@/components/ExportMenu";
import TrashPanel from "@/components/TrashPanel";
import PlaybackBar from "@/components/PlaybackBar";
import type { PlaybackFrame } from "@/lib/playback";

const PAGE = 1000;
const NO_TRAIL: [number, number][][] = [];

async function fetchAllPoints(tripId: string): Promise<Point[]> {
    const all: Point[] = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
            .from("track_points")
            .select("latitude,longitude,recorded_at,segment")
            .eq("trip_id", tripId)
            .order("recorded_at", { ascending: true })
            .range(from, from + PAGE - 1);
        if (error) throw error;
        all.push(...(data as Point[]));
        if (data.length < PAGE) break;
    }
    return all;
}

async function fetchMarkers(tripId: string): Promise<Marker[]> {
    const { data, error } = await supabase
        .from("place_markers")
        .select("id,latitude,longitude,title,memo")
        .eq("trip_id", tripId)
        .order("created_at", { ascending: true });
    if (error) throw error;
    return data as Marker[];
}

function formatDate(ms: number) {
    return new Date(ms).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });
}

function formatDuration(t: Trip) {
    if (t.ended_at == null) return "기록 중";
    const min = Math.round((t.ended_at - t.started_at) / 60000);
    return min >= 60 ? `${Math.floor(min / 60)}시간 ${min % 60}분` : `${min}분`;
}

export default function Dashboard({ email }: { email: string }) {
    const [trips, setTrips] = useState<Trip[]>([]);
    const [distances, setDistances] = useState<Record<string, number> | null>(null);
    const [selected, setSelected] = useState<string | null>(null);
    const [points, setPoints] = useState<Point[]>([]);
    const [markers, setMarkers] = useState<Marker[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [filters, setFilters] = useState<Filters>(defaultFilters());
    const [showTrash, setShowTrash] = useState(false);
    const [playerOpen, setPlayerOpen] = useState(false);
    const [playback, setPlayback] = useState<PlaybackFrame | null>(null);
    const [follow, setFollow] = useState(false);
    const pointsRef = useRef<Point[]>([]);
    const [liveFollow, setLiveFollow] = useState(true);
    useEffect(() => {
        pointsRef.current = points;
    });

    // 기록 이름 변경
    const [editingId, setEditingId] = useState<string | null>(null);
    const [editName, setEditName] = useState("");
    const [saving, setSaving] = useState(false);

    // 마커 편집
    const [addMode, setAddMode] = useState(false);
    const [draft, setDraft] = useState<{ lat: number; lng: number } | null>(null);
    const [editingMarker, setEditingMarker] = useState<string | null>(null);

    const selectedTrip = trips.find((t) => t.id === selected) ?? null;
    const visibleTrips = useMemo(
        () => applyFilters(trips, distances, filters),
        [trips, distances, filters]
    );
    const liveTrip = selectedTrip && selectedTrip.ended_at == null ? selectedTrip : null;
    const lastPoint = points.length > 0 ? points[points.length - 1] : null;
    const livePlayback = useMemo(
        () => (liveTrip && lastPoint ? { lat: lastPoint.latitude, lng: lastPoint.longitude, trail: NO_TRAIL } : null),
        [liveTrip?.id, lastPoint?.recorded_at] // eslint-disable-line react-hooks/exhaustive-deps
    );
    const stats = useMemo(
        () => (selectedTrip ? computeStats(points, selectedTrip.started_at, selectedTrip.ended_at) : null),
        [points, selectedTrip]
    );

    const loadTrips = useCallback(async () => {
        setError(null);
        const [tripsRes, distRes] = await Promise.all([
            supabase
                .from("trips")
                .select("id,name,started_at,ended_at,share_token,activity_type,share_expires_at,share_privacy_m,share_view_count,share_last_viewed_at,share_stop_on_end")
                .eq("deleted_at", 0)
                .order("started_at", { ascending: false }),
            supabase.rpc("get_trip_stats"),
        ]);
        if (tripsRes.error) {
            setError(tripsRes.error.message);
            return;
        }
        const list = tripsRes.data as Trip[];
        setTrips(list);
        if (!distRes.error) {
            const map: Record<string, number> = {};
            (distRes.data as { trip_id: string; distance_m: number }[]).forEach((r) => {
                map[r.trip_id] = r.distance_m;
            });
            setDistances(map);
        }
        const wanted =
            typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("trip") : null;
        setSelected(
            (cur) => cur ?? (wanted && list.some((t) => t.id === wanted) ? wanted : list.length > 0 ? list[0].id : null)
        );
    }, []);

    useEffect(() => {
        loadTrips();
    }, [loadTrips]);

    useEffect(() => {
        if (!selected || !liveTrip) return;
        let stopped = false;
        const id = setInterval(async () => {
            const pts = pointsRef.current;
            const last = pts.length > 0 ? pts[pts.length - 1].recorded_at : 0;
            const { data } = await supabase
                .from("track_points")
                .select("latitude,longitude,recorded_at,segment")
                .eq("trip_id", selected)
                .gt("recorded_at", last)
                .order("recorded_at", { ascending: true })
                .limit(1000);
            if (stopped) return;
            if (data && data.length > 0) setPoints((p) => [...p, ...(data as Point[])]);
            // 기록이 끝났는지 확인
            const { data: t } = await supabase.from("trips").select("ended_at").eq("id", selected).single();
            if (!stopped && t && t.ended_at != null) loadTrips();
        }, 8000);
        return () => {
            stopped = true;
            clearInterval(id);
        };
    }, [selected, liveTrip?.id, loadTrips]); // eslint-disable-line react-hooks/exhaustive-deps

    async function saveName(id: string) {
        const name = editName.trim().slice(0, 50);
        if (!name) return;
        setSaving(true);
        const { error } = await supabase.from("trips").update({ name }).eq("id", id);
        setSaving(false);
        if (error) {
            setError(error.message);
            return;
        }
        setEditingId(null);
        loadTrips();
    }

    async function trashTrip(t: Trip) {
        if (!window.confirm(`'${t.name}' 기록을 휴지통으로 옮길까요?\n30일 동안 보관된 뒤 영구 삭제돼요.`)) return;
        const { error } = await supabase.from("trips").update({ deleted_at: Date.now() }).eq("id", t.id);
        if (error) {
            setError(error.message);
            return;
        }
        setSelected(null);
        setPoints([]);
        setMarkers([]);
        loadTrips();
    }

    async function reloadMarkers() {
        if (!selected) return;
        try {
            setMarkers(await fetchMarkers(selected));
        } catch (e: any) {
            setError(e.message);
        }
    }

    async function addMarker(title: string, memo: string) {
        if (!selected || !draft) return;
        const { error } = await supabase.from("place_markers").insert({
            id: crypto.randomUUID(),
            trip_id: selected,
            latitude: draft.lat,
            longitude: draft.lng,
            title: title || `마커 ${markers.length + 1}`,
            memo,
            created_at: Date.now(),
        });
        if (error) {
            setError(error.message);
            return;
        }
        setDraft(null);
        setAddMode(false);
        reloadMarkers();
    }

    async function saveMarker(id: string, title: string, memo: string) {
        const { error } = await supabase
            .from("place_markers")
            .update({ title: title || "마커", memo })
            .eq("id", id);
        if (error) {
            setError(error.message);
            return;
        }
        setEditingMarker(null);
        reloadMarkers();
    }

    async function removeMarker(id: string) {
        if (!window.confirm("이 마커를 삭제할까요?")) return;
        const { error } = await supabase.from("place_markers").delete().eq("id", id);
        if (error) {
            setError(error.message);
            return;
        }
        setEditingMarker(null);
        reloadMarkers();
    }

    // 지도에 새 마커 위치를 미리 보여주기 위한 임시 마커
    const mapMarkers: Marker[] = draft
        ? [...markers, { id: "__draft", latitude: draft.lat, longitude: draft.lng, title: "새 마커", memo: "" }]
        : markers;

    return (
        <div className="app">
            <aside className="side">
                <header className="side-head">
                    <strong>발자취</strong>
                    <span className="email">{email}</span>
                    <div className="actions">
                        <Link href="/home" className="btn">
                            홈
                        </Link>
                        <Link href="/reflect" className="btn">
                            회고
                        </Link>
                        <Link href="/stats" className="btn">
                            통계
                        </Link>
                        <Link href="/explore" className="btn">
                            전체 지도
                        </Link>
                        <Link href="/account" className="btn">
                            계정
                        </Link>
                        <button onClick={() => setShowTrash(true)}>휴지통</button>
                        <button onClick={loadTrips}>새로고침</button>
                        <button onClick={() => supabase.auth.signOut()}>로그아웃</button>
                    </div>
                </header>
                {showTrash ? (
                    <TrashPanel onClose={() => setShowTrash(false)} onChanged={loadTrips} />
                ) : (
                    <>
                        {error && <p className="error">{error}</p>}
                        {trips.length === 0 && !error && <p className="hint">아직 올라온 기록이 없어요.</p>}
                        <TripFilters trips={trips} filters={filters} onChange={setFilters} />
                        {trips.length > 0 && visibleTrips.length === 0 && <p className="hint">조건에 맞는 기록이 없어요.</p>}
                        <ul className="trips">
                            {visibleTrips.map((t) => (
                                <li
                                    key={t.id}
                                    className={t.id === selected ? "active" : ""}
                                    onClick={() => setSelected(t.id)}
                                >
                                    {editingId === t.id ? (
                                        <div className="edit" onClick={(e) => e.stopPropagation()}>
                                            <input
                                                value={editName}
                                                maxLength={50}
                                                autoFocus
                                                onChange={(e) => setEditName(e.target.value)}
                                                onKeyDown={(e) => {
                                                    if (e.key === "Enter") saveName(t.id);
                                                    if (e.key === "Escape") setEditingId(null);
                                                }}
                                            />
                                            <button disabled={saving || !editName.trim()} onClick={() => saveName(t.id)}>
                                                저장
                                            </button>
                                            <button onClick={() => setEditingId(null)}>취소</button>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="name-row">
                                                <span className="name">{t.name}</span>
                                                {t.id === selected && (
                                                    <span className="row">
                                                        <button
                                                            className="link"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                setEditingId(t.id);
                                                                setEditName(t.name);
                                                            }}
                                                        >
                                                            이름 변경
                                                        </button>
                                                        {/* 기록 중인 여행은 삭제할 수 없음 */}
                                                        {t.ended_at != null && (
                                                            <button
                                                                className="link"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    trashTrip(t);
                                                                }}
                                                            >
                                                                휴지통
                                                            </button>
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="meta">
                                                {activityLabel(t.activity_type)} · {formatDate(t.started_at)} · {formatDuration(t)} ·{" "}
                                                {distances ? formatDistance(distances[t.id] ?? 0) : "—"}
                                            </div>
                                        </>
                                    )}
                                </li>
                            ))}
                        </ul>
                        {selectedTrip && (
                            <MarkerPanel
                                markers={markers}
                                addMode={addMode}
                                draft={draft}
                                editingId={editingMarker}
                                onToggleAdd={() => {
                                    setAddMode((v) => !v);
                                    setDraft(null);
                                }}
                                onAdd={addMarker}
                                onCancelDraft={() => setDraft(null)}
                                onEdit={setEditingMarker}
                                onSave={saveMarker}
                                onDelete={removeMarker}
                            />
                        )}
                    </>
                )}
            </aside>
            <main className="map-wrap">
                <TripMap
                    points={points}
                    markers={mapMarkers}
                    fitKey={selected}
                    playback={playerOpen ? playback : livePlayback}
                    follow={playerOpen ? follow : liveFollow && !!livePlayback}
                    onMapClick={(lat, lng) => {
                        if (addMode) setDraft({ lat, lng });
                    }}
                    onMarkerClick={(id) => {
                        if (id !== "__draft") setEditingMarker(id);
                    }}

                />
                {liveTrip && lastPoint && !playerOpen && (
                    <div className="live-badge">
                        <i />
                        실시간 · {new Date(lastPoint.recorded_at).toLocaleTimeString("ko-KR", { hour12: false })} 기준
                    </div>
                )}
                {selectedTrip && (
                    <div className="map-tools">
                        {liveTrip && !playerOpen && (
                            <button onClick={() => setLiveFollow(!liveFollow)}>
                                {liveFollow ? "따라가기 끄기" : "따라가기 켜기"}
                            </button>
                        )}
                        {!loading && points.length >= 2 && (
                            <button
                                onClick={() => {
                                    if (playerOpen) setPlayback(null);
                                    setPlayerOpen(!playerOpen);
                                }}
                            >
                                {playerOpen ? "재생 닫기" : "재생"}
                            </button>
                        )}
                        <TripReflection trip={selectedTrip} />
                        {!loading && <ExportMenu trip={selectedTrip} points={points} markers={markers} />}
                        <SharePanel trip={selectedTrip} onChanged={loadTrips} />
                    </div>
                )}
                {playerOpen && points.length >= 2 ? (
                    <PlaybackBar
                        points={points}
                        follow={follow}
                        onFollow={setFollow}
                        onFrame={setPlayback}
                        onClose={() => {
                            setPlayerOpen(false);
                            setPlayback(null);
                        }}
                    />
                ) : (
                    stats && !loading && <StatsBar stats={stats} />
                )}
                {loading && <div className="overlay">불러오는 중...</div>}
            </main>
        </div>
    );
}