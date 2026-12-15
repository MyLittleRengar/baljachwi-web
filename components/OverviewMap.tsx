"use client";

import { useEffect, useRef, useState } from "react";
import { ACTIVITY_COLORS } from "@/lib/activity";
import { loadKakao } from "@/lib/kakao";

export type OverviewRoute = {
    trip_id: string;
    name: string;
    activity_type: string;
    started_at: number;
    route: [number, number, number][]; // [위도, 경도, 구간]
};
export type HeatCell = { lat: number; lon: number; visits: number };

type Props = {
    mode: "routes" | "heat";
    routes: OverviewRoute[];
    cells: HeatCell[];
    selectedId: string | null;
    onSelect: (id: string | null) => void;
    fitKey: string;
};

export default function OverviewMap({ mode, routes, cells, selectedId, onSelect, fitKey }: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<any>(null);
    const shapesRef = useRef<any[]>([]);
    const fittedRef = useRef<string | null>(null);
    const selectRef = useRef(onSelect);
    const [ready, setReady] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        selectRef.current = onSelect;
    });

    useEffect(() => {
        let cancelled = false;
        let onResize: (() => void) | null = null;
        loadKakao()
            .then((kakao) => {
                if (cancelled || !containerRef.current || mapRef.current) return;
                const map = new kakao.maps.Map(containerRef.current, {
                    center: new kakao.maps.LatLng(37.5665, 126.978),
                    level: 7,
                });
                mapRef.current = map;
                onResize = () => map.relayout();
                window.addEventListener("resize", onResize);
                setReady(true);
            })
            .catch((e) => setError(e.message));
        return () => {
            cancelled = true;
            if (onResize) window.removeEventListener("resize", onResize);
        };
    }, []);

    useEffect(() => {
        if (!ready) return;
        const kakao = (window as any).kakao;
        const map = mapRef.current;

        shapesRef.current.forEach((s) => s.setMap(null));
        shapesRef.current = [];

        const bounds = new kakao.maps.LatLngBounds();
        let count = 0;

        if (mode === "routes") {
            // 선택한 기록이 맨 위에 오도록 마지막에 그림
            const ordered = [...routes].sort(
                (a, b) => Number(a.trip_id === selectedId) - Number(b.trip_id === selectedId)
            );
            ordered.forEach((r) => {
                const color = ACTIVITY_COLORS[r.activity_type] ?? ACTIVITY_COLORS.other;
                const selected = r.trip_id === selectedId;
                const bySegment = new Map<number, any[]>();
                r.route.forEach(([la, lo, seg]) => {
                    const p = new kakao.maps.LatLng(la, lo);
                    bounds.extend(p);
                    count++;
                    const list = bySegment.get(seg) ?? [];
                    list.push(p);
                    bySegment.set(seg, list);
                });
                bySegment.forEach((path) => {
                    if (path.length < 2) return;
                    const line = new kakao.maps.Polyline({
                        map,
                        path,
                        strokeWeight: selected ? 6 : 3,
                        strokeColor: color,
                        strokeOpacity: selected ? 1 : 0.6,
                        zIndex: selected ? 5 : 1,
                    });
                    kakao.maps.event.addListener(line, "click", () => selectRef.current(r.trip_id));
                    shapesRef.current.push(line);
                });
            });
        } else {
            const max = Math.max(...cells.map((c) => c.visits), 1);
            cells.forEach((c) => {
                const center = new kakao.maps.LatLng(c.lat, c.lon);
                bounds.extend(center);
                count++;
                // 방문 횟수가 많을수록 진하게 (로그 스케일)
                const norm = max <= 1 ? 0.5 : Math.log(c.visits) / Math.log(max);
                shapesRef.current.push(
                    new kakao.maps.Circle({
                        map,
                        center,
                        radius: 20,
                        strokeWeight: 0,
                        strokeOpacity: 0,
                        fillColor: "#1E88E5",
                        fillOpacity: 0.15 + 0.75 * norm,
                    })
                );
            });
        }

        // 조건이 바뀐 뒤 처음 데이터가 오면 전체가 보이게 맞춤 (왼쪽 패널에 가리지 않게)
        if (count > 0 && fittedRef.current !== fitKey) {
            const side = document.querySelector<HTMLElement>(".side");
            const desktop = window.innerWidth > 700;
            const left = desktop && side ? Math.round(side.getBoundingClientRect().right + 24) : 60;
            map.setBounds(bounds, 90, 80, 90, left);
            fittedRef.current = fitKey;
        }
    }, [ready, mode, routes, cells, selectedId, fitKey]);

    if (error) return <div className="map-error">{error}</div>;
    return <div ref={containerRef} className="map" />;
}