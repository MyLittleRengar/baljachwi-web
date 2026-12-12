"use client";

import { useCallback, useEffect, useState } from "react";
import TripMap from "@/components/TripMap";
import { supabase } from "@/lib/supabase";
import type { Marker, Point, Trip } from "@/lib/types";

const PAGE = 1000;

async function fetchAllPoints(tripId: string): Promise<Point[]> {
  const all: Point[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from("track_points")
      .select("latitude,longitude,recorded_at")
      .eq("trip_id", tripId)
      .order("recorded_at", { ascending: true })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...(data as Point[]));
    if (data.length < PAGE) break;
  }
  return all;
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
  const [selected, setSelected] = useState<string | null>(null);
  const [points, setPoints] = useState<Point[]>([]);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadTrips = useCallback(async () => {
    setError(null);
    const { data, error } = await supabase
      .from("trips")
      .select("id,name,started_at,ended_at")
      .order("started_at", { ascending: false });
    if (error) {
      setError(error.message);
      return;
    }
    setTrips(data as Trip[]);
    setSelected((cur) => cur ?? (data.length > 0 ? data[0].id : null));
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  useEffect(() => {
    if (!selected) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([
      fetchAllPoints(selected),
      supabase
        .from("place_markers")
        .select("id,latitude,longitude,title,memo")
        .eq("trip_id", selected)
        .order("created_at", { ascending: true }),
    ])
      .then(([pts, mk]) => {
        if (cancelled) return;
        if (mk.error) throw mk.error;
        setPoints(pts);
        setMarkers(mk.data as Marker[]);
      })
      .catch((e) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [selected]);

  return (
    <div className="app">
      <aside className="side">
        <header className="side-head">
          <strong>발자취</strong>
          <span className="email">{email}</span>
          <div className="actions">
            <button onClick={loadTrips}>새로고침</button>
            <button onClick={() => supabase.auth.signOut()}>로그아웃</button>
          </div>
        </header>
        {error && <p className="error">{error}</p>}
        {trips.length === 0 && !error && <p className="hint">아직 올라온 기록이 없어요.</p>}
        <ul className="trips">
          {trips.map((t) => (
            <li
              key={t.id}
              className={t.id === selected ? "active" : ""}
              onClick={() => setSelected(t.id)}
            >
              <div className="name">{t.name}</div>
              <div className="meta">
                {formatDate(t.started_at)} · {formatDuration(t)}
              </div>
            </li>
          ))}
        </ul>
      </aside>
      <main className="map-wrap">
        <TripMap points={points} markers={markers} />
        {loading && <div className="overlay">불러오는 중...</div>}
      </main>
    </div>
  );
}