"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildTimeline, buildTrail, positionAt, type PlaybackFrame } from "@/lib/playback";
import type { Point } from "@/lib/types";

const LENGTHS = [15, 30, 60, 120];
const GRAPH_W = 600;
const GRAPH_H = 52;

type Props = {
    points: Point[];
    follow: boolean;
    onFollow: (v: boolean) => void;
    onFrame: (f: PlaybackFrame | null) => void;
    onClose: () => void;
};

export default function PlaybackBar({ points, follow, onFollow, onFrame, onClose }: Props) {
    const tl = useMemo(() => buildTimeline(points), [points]);
    const [progress, setProgress] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [seconds, setSeconds] = useState(30);
    const progressRef = useRef(0);
    const trailCache = useRef<{ at: number; value: [number, number][][] } | null>(null);
    const onFrameRef = useRef(onFrame);

    useEffect(() => {
        onFrameRef.current = onFrame;
    });

    const pos = useMemo(() => positionAt(tl, progress), [tl, progress]);

    // 재생 루프
    useEffect(() => {
        if (!playing) return;
        let raf = 0;
        let last = performance.now();
        const tick = (now: number) => {
            const dt = now - last;
            last = now;
            const next = Math.min(1, progressRef.current + dt / (seconds * 1000));
            progressRef.current = next;
            setProgress(next);
            if (next >= 1) {
                setPlaying(false);
                return;
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(raf);
    }, [playing, seconds]);

    // 지도에 현재 위치와 지나온 경로를 전달 (경로는 재생 중에는 0.15초마다만 갱신)
    useEffect(() => {
        const now = performance.now();
        if (!playing || !trailCache.current || now - trailCache.current.at > 150) {
            trailCache.current = { at: now, value: buildTrail(tl, pos.index, pos) };
        }
        onFrameRef.current({ lat: pos.lat, lng: pos.lng, trail: trailCache.current.value });
    }, [pos, tl, playing]);

    useEffect(() => () => onFrameRef.current(null), []);

    function toggle() {
        if (playing) {
            setPlaying(false);
            return;
        }
        if (progressRef.current >= 1) {
            progressRef.current = 0;
            setProgress(0);
        }
        setPlaying(true);
    }

    function seek(p: number) {
        const v = Math.min(1, Math.max(0, p));
        progressRef.current = v;
        setProgress(v);
    }

    // 속도 그래프: 재생 시간 축을 240칸으로 나눠 칸마다 평균 속도
    const graph = useMemo(() => {
        const n = tl.points.length;
        if (tl.total <= 0) return { d: "", max: 0 };
        const buckets = 240;
        const sums = new Array<number>(buckets).fill(0);
        const counts = new Array<number>(buckets).fill(0);
        for (let i = 1; i < n; i++) {
            const b = Math.min(buckets - 1, Math.floor((tl.cum[i] / tl.total) * buckets));
            sums[b] += tl.speeds[i];
            counts[b]++;
        }
        const vals = sums.map((s, i) => (counts[i] ? s / counts[i] : 0));
        const max = Math.max(...vals, 1);
        const d = vals
            .map((v, i) => {
                const x = (i / (buckets - 1)) * GRAPH_W;
                const y = GRAPH_H - 4 - (v / max) * (GRAPH_H - 10);
                return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
            })
            .join(" ");
        return { d, max };
    }, [tl]);

    function onPointer(e: React.PointerEvent<SVGSVGElement>) {
        if (e.type === "pointermove" && e.buttons === 0) return;
        const r = e.currentTarget.getBoundingClientRect();
        seek((e.clientX - r.left) / r.width);
    }

    if (tl.total <= 0) return null;

    return (
        <div className="player">
            <div className="player-row">
                <button className="primary" onClick={toggle}>
                    {playing ? "일시정지" : progress >= 1 ? "다시 재생" : "재생"}
                </button>
                <select aria-label="재생 시간" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
                    {LENGTHS.map((s) => (
                        <option key={s} value={s}>
                            {s}초에 재생
                        </option>
                    ))}
                </select>
                <label className="check">
                    <input type="checkbox" checked={follow} onChange={(e) => onFollow(e.target.checked)} />
                    따라가기
                </label>
                <span className="player-info">
                    <b>{new Date(pos.time).toLocaleTimeString("ko-KR", { hour12: false })}</b>
                    <b>{pos.speed.toFixed(1)} km/h</b>
                </span>
                <button onClick={onClose}>닫기</button>
            </div>

            <svg
                className="speed-graph"
                viewBox={`0 0 ${GRAPH_W} ${GRAPH_H}`}
                preserveAspectRatio="none"
                onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId);
                    onPointer(e);
                }}
                onPointerMove={onPointer}
            >
                <path className="line" d={graph.d} />
                <line className="cursor" x1={progress * GRAPH_W} x2={progress * GRAPH_W} y1={0} y2={GRAPH_H} />
            </svg>
            <div className="player-axis">
                <span>속도 (최대 {graph.max.toFixed(0)} km/h)</span>
                <span>그래프를 드래그해서 이동</span>
            </div>
        </div>
    );
}