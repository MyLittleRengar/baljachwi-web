"use client";

import { useEffect, useRef, useState } from "react";
import { loadKakao } from "@/lib/kakao";
import type { Marker, Point } from "@/lib/types";
import type { PlaybackFrame } from "@/lib/playback";


type Props = {
    points: Point[];
    markers: Marker[];
    /** 이 값이 바뀔 때만 지도를 경로 전체에 맞춤. 없으면 데이터가 바뀔 때마다 맞춤 */
    fitKey?: string | null;
    onMapClick?: (lat: number, lng: number) => void;
    onMarkerClick?: (id: string) => void;
    playback?: PlaybackFrame | null;
    follow?: boolean;
};

export default function TripMap({ points, markers, fitKey, onMapClick, onMarkerClick, playback, follow }: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const mapRef = useRef<any>(null);
    const shapesRef = useRef<any[]>([]);
    const infosRef = useRef<any[]>([]);
    const fittedKeyRef = useRef<string | null | undefined>(undefined);
    const clickRef = useRef(onMapClick);
    const markerClickRef = useRef(onMarkerClick);
    const [ready, setReady] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const playMarkerRef = useRef<any>(null);
    const trailRef = useRef<any>(null);
    const trailSourceRef = useRef<unknown>(null);

    useEffect(() => {
        clickRef.current = onMapClick;
        markerClickRef.current = onMarkerClick;
    });

    // 지도 생성 (한 번)
    useEffect(() => {
        let cancelled = false;
        let onResize: (() => void) | null = null;
        loadKakao()
            .then((kakao) => {
                if (cancelled || !containerRef.current || mapRef.current) return;
                const map = new kakao.maps.Map(containerRef.current, {
                    center: new kakao.maps.LatLng(37.5665, 126.978),
                    level: 5,
                });
                mapRef.current = map;
                kakao.maps.event.addListener(map, "click", (e: any) => {
                    clickRef.current?.(e.latLng.getLat(), e.latLng.getLng());
                });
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

    // 경로와 마커 그리기
    useEffect(() => {
        if (!ready) return;
        const kakao = (window as any).kakao;
        const map = mapRef.current;

        shapesRef.current.forEach((s) => s.setMap(null));
        infosRef.current.forEach((i) => i.close());
        shapesRef.current = [];
        infosRef.current = [];

        const bounds = new kakao.maps.LatLngBounds();
        const positions: any[] = [];

        const segments = new Map<number, Point[]>();
        points.forEach((p) => {
            const list = segments.get(p.segment ?? 0) ?? [];
            list.push(p);
            segments.set(p.segment ?? 0, list);
        });

        segments.forEach((seg) => {
            const path = seg.map((p) => new kakao.maps.LatLng(p.latitude, p.longitude));
            path.forEach((p) => {
                bounds.extend(p);
            });
            positions.push(...path);
            if (path.length >= 2) {
                shapesRef.current.push(
                    new kakao.maps.Polyline({
                        map,
                        path,
                        strokeWeight: 5,
                        strokeColor: "#1E88E5",
                        strokeOpacity: 0.9,
                        strokeStyle: "solid",
                    })
                );
            }
        });

        markers.forEach((m) => {
            const position = new kakao.maps.LatLng(m.latitude, m.longitude);
            bounds.extend(position);
            positions.push(position);

            const marker = new kakao.maps.Marker({ map, position, title: m.title });
            shapesRef.current.push(marker);

            // 제목/메모는 textContent로 넣어서 HTML이 실행되지 않게 함
            const box = document.createElement("div");
            box.style.padding = "8px 12px";
            box.style.minWidth = "140px";
            const title = document.createElement("strong");
            title.textContent = m.title || "마커";
            box.appendChild(title);
            if (m.memo) {
                const memo = document.createElement("div");
                memo.textContent = m.memo;
                memo.style.marginTop = "4px";
                box.appendChild(memo);
            }
            const info = new kakao.maps.InfoWindow({ content: box, removable: true });
            infosRef.current.push(info);
            kakao.maps.event.addListener(marker, "click", () => {
                info.open(map, marker);
                markerClickRef.current?.(m.id);
            });
        });

        // 기록을 처음 열 때만 지도를 맞춤 (마커 편집 중에 지도가 흔들리지 않게)
        const key = fitKey ?? "__none";
        const shouldFit = fitKey === undefined || fittedKeyRef.current !== key;
        if (positions.length > 0 && shouldFit) {
            if (positions.length === 1) {
                map.setCenter(positions[0]);
                map.setLevel(3);
            } else {
                // 왼쪽 패널에 가리지 않도록 그만큼 여백을 두고 맞춤 (패널이 없는 공유 페이지는 기본 여백)
                const side = document.querySelector<HTMLElement>(".side");
                const desktop = window.innerWidth > 700;
                const left = desktop && side ? Math.round(side.getBoundingClientRect().right + 24) : 60;
                map.setBounds(bounds, 90, 80, 150, left);
            }
            fittedKeyRef.current = key;
        }
    }, [ready, points, markers, fitKey]);

    useEffect(() => {
        if (!ready) return;
        const kakao = (window as any).kakao;
        const map = mapRef.current;

        if (!playback) {
            playMarkerRef.current?.setMap(null);
            playMarkerRef.current = null;
            trailRef.current?.setMap(null);
            trailRef.current = null;
            trailSourceRef.current = null;
            return;
        }

        const pos = new kakao.maps.LatLng(playback.lat, playback.lng);
        if (!playMarkerRef.current) {
            const svg =
                "<svg xmlns='http://www.w3.org/2000/svg' width='26' height='26'>" +
                "<circle cx='13' cy='13' r='11' fill='white' stroke='#1E88E5' stroke-width='3'/>" +
                "<circle cx='13' cy='13' r='4.5' fill='#1E88E5'/></svg>";
            const image = new kakao.maps.MarkerImage(
                "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg),
                new kakao.maps.Size(26, 26),
                { offset: new kakao.maps.Point(13, 13) }
            );
            playMarkerRef.current = new kakao.maps.Marker({ map, position: pos, image, zIndex: 10 });
        } else {
            playMarkerRef.current.setPosition(pos);
        }

        if (trailSourceRef.current !== playback.trail) {
            trailSourceRef.current = playback.trail;
            const path = playback.trail.map((seg) => seg.map(([la, lo]) => new kakao.maps.LatLng(la, lo)));
            if (path.length > 0) {
                if (!trailRef.current) {
                    trailRef.current = new kakao.maps.Polyline({
                        map,
                        path,
                        strokeWeight: 6,
                        strokeColor: "#0D47A1",
                        strokeOpacity: 1,
                        zIndex: 5,
                    });
                } else {
                    trailRef.current.setPath(path);
                }
            }
        }
        if (follow) map.setCenter(pos);
    }, [ready, playback, follow]);

    if (error) return <div className="map-error">{error}</div>;
    return <div ref={containerRef} className="map" />;
}