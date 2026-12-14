"use client";

import { useEffect, useRef, useState } from "react";
import StatsBar from "@/components/StatsBar";
import TripMap from "@/components/TripMap";
import { supabase } from "@/lib/supabase";
import { computeStats } from "@/lib/stats";
import type { Marker, Point } from "@/lib/types";

type Shared =
    | { status: "expired" }
    | {
        status: "ok";
        privacy_m: number;
        trip: { id: string; name: string; started_at: number; ended_at: number | null };
        points: Point[];
        markers: Marker[];
    };

const privacyLabel = (m: number) => (m >= 1000 ? `${m / 1000}km` : `${m}m`);

export default function SharedView({ token }: { token: string }) {
    const [data, setData] = useState<Shared | null | undefined>(undefined);
    const [error, setError] = useState<string | null>(null);
    const requested = useRef(false);

    useEffect(() => {
        // 개발 모드에서 효과가 두 번 실행돼 조회수가 두 번 오르는 것을 막음
        if (requested.current) return;
        requested.current = true;
        supabase.rpc("get_shared_trip", { p_token: token }).then(({ data, error }) => {
            if (error) setError(error.message);
            else setData((data as Shared | null) ?? null);
        });
    }, [token]);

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
                    </span>
                )}
            </header>
            <div className="map-wrap">
                <TripMap points={data.points} markers={data.markers} fitKey={token} />
                <StatsBar stats={stats} />
            </div>
        </div>
    );
}