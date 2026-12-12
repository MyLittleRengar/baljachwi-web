"use client";

import { useEffect, useRef, useState } from "react";
import { loadKakao } from "@/lib/kakao";
import type { Marker, Point } from "@/lib/types";

export default function TripMap({ points, markers }: { points: Point[]; markers: Marker[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<any>(null);
  const shapesRef = useRef<any[]>([]);
  const infosRef = useRef<any[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

    if (points.length >= 2) {
      const path = points.map((p) => new kakao.maps.LatLng(p.latitude, p.longitude));
      path.forEach((p) => {
        bounds.extend(p);
      });
      positions.push(...path);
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
      kakao.maps.event.addListener(marker, "click", () => info.open(map, marker));
    });

    if (positions.length === 1) {
      map.setCenter(positions[0]);
      map.setLevel(3);
    } else if (positions.length > 1) {
      map.setBounds(bounds);
    }
  }, [ready, points, markers]);

  if (error) return <div className="map-error">{error}</div>;
  return <div ref={containerRef} className="map" />;
}