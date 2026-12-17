"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import StatsBar from "@/components/StatsBar";
import TripMap from "@/components/TripMap";
import { supabase } from "@/lib/supabase";
import { computeStats } from "@/lib/stats";
import type { Marker, Point } from "@/lib/types";

type Ok = {
  status: "ok";
  privacy_m: number;
  trip: { id: string; name: string; started_at: number; ended_at: number | null };
  points: Point[];
  markers: Marker[];
};
type Shared = { status: "expired" } | Ok;

const POLL_MS = 8000;
const NO_TRAIL: [number, number][][] = [];
const privacyLabel = (m: number) => (m >= 1000 ? `${m / 1000}km` : `${m}m`);

export default function SharedView({ token }: { token: string }) {
  const [data, setData] = useState<Shared | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [follow, setFollow] = useState(true);
  const requested = useRef(false);
  const pointsRef = useRef<Point[]>([]);

  const ok = data && data.status === "ok" ? data : null;
  const live = !!ok && ok.trip.ended_at == null;
  const lastPoint = ok && ok.points.length > 0 ? ok.points[ok.points.length - 1] : null;

  useEffect(() => {
    pointsRef.current = ok?.points ?? [];
  });

  useEffect(() => {
    // 개발 모드에서 효과가 두 번 실행돼 조회수가 두 번 오르는 것을 막음
    if (requested.current) return;
    requested.current = true;
    supabase.rpc("get_shared_trip", { p_token: token }).then(({ data, error }) => {
      if (error) setError(error.message);
      else setData((data as Shared | null) ?? null);
    });
  }, [token]);

  // 기록 중이면 8초마다 새 점만 받아옴 (조회수는 오르지 않음)
  useEffect(() => {
    if (!live) return;
    let stopped = false;
    const id = setInterval(async () => {
      const pts = pointsRef.current;
      const last = pts.length > 0 ? pts[pts.length - 1].recorded_at : 0;
      const { data: res, error } = await supabase.rpc("get_shared_live", { p_token: token, p_after: last });
      if (stopped || error) return;
      if (!res) {
        setData(null); // 공유가 중지됐어요
        return;
      }
      if (res.status === "expired") {
        setData({ status: "expired" });
        return;
      }
      setData((prev) => {
        if (!prev || prev.status !== "ok") return prev;
        return {
          ...prev,
          trip: { ...prev.trip, ended_at: res.ended ? res.ended_at : null },
          points: res.points.length > 0 ? [...prev.points, ...(res.points as Point[])] : prev.points,
        };
      });
    }, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [live, token]);

  const livePlayback = useMemo(
    () => (live && lastPoint ? { lat: lastPoint.latitude, lng: lastPoint.longitude, trail: NO_TRAIL } : null),
    [live, lastPoint?.recorded_at] // eslint-disable-line react-hooks/exhaustive-deps
  );

  if (error) return <div className="center error">{error}</div>;
  if (data === undefined) return <div className="center">불러오는 중...</div>;
  if (data === null) return <div className="center">링크가 없거나 공유가 중지됐어요.</div>;
  if (data.status === "expired") return <div className="center">만료된 링크예요.</div>;

  const stats = computeStats(data.points, data.trip.started_at, data.trip.ended_at);

  return (
    <div className="shared">
      <header className="shared-head">
        <strong>{data.trip.name}</strong>
        <span className="meta">
          {new Date(data.trip.started_at).toLocaleString("ko-KR", {
            dateStyle: "medium",
            timeStyle: "short",
          })}
        </span>
        {data.privacy_m > 0 && (
          <span className="meta">
            개인정보 보호를 위해 시작과 끝 주변 {privacyLabel(data.privacy_m)}는 숨겨져 있어요.
            {live && " 현재 위치도 그만큼 뒤처져 보여요."}
          </span>
        )}
      </header>
      <div className="map-wrap">
        <TripMap
          points={data.points}
          markers={data.markers}
          fitKey={token}
          playback={livePlayback}
          follow={follow && !!livePlayback}
        />
        {live && lastPoint && (
          <div className="live-badge">
            <i />
            실시간 · {new Date(lastPoint.recorded_at).toLocaleTimeString("ko-KR", { hour12: false })} 기준
            <button className="link" onClick={() => setFollow(!follow)}>
              {follow ? "따라가기 끄기" : "따라가기 켜기"}
            </button>
          </div>
        )}
        <StatsBar stats={stats} />
      </div>
    </div>
  );
}