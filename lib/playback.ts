import { haversine } from "./stats";
import type { Point } from "./types";

export type Timeline = {
    points: Point[];
    cum: number[]; // 각 점까지의 누적 재생 시간(ms). 멈춘/끊긴 구간은 5초로 줄임
    total: number;
    speeds: number[]; // 각 점 직전 구간의 속도(km/h, 5점 이동평균)
    segStart: number[]; // 각 점이 속한 구간의 첫 점 인덱스
};

export type PlaybackFrame = {
    lat: number;
    lng: number;
    trail: [number, number][][]; // 지금까지 지나온 경로 (구간별)
};

export type Position = { lat: number; lng: number; index: number; time: number; speed: number };

const MAX_GAP_MS = 120_000;
const SKIP_MS = 5_000;

export function buildTimeline(points: Point[]): Timeline {
    const n = points.length;
    const cum = new Array<number>(n).fill(0);
    const raw = new Array<number>(n).fill(0);
    const segStart = new Array<number>(n).fill(0);

    for (let i = 1; i < n; i++) {
        const a = points[i - 1];
        const b = points[i];
        const dt = b.recorded_at - a.recorded_at;
        const same = a.segment === b.segment;
        const moving = same && dt > 0 && dt <= MAX_GAP_MS;
        cum[i] = cum[i - 1] + (moving ? dt : SKIP_MS);
        segStart[i] = same ? segStart[i - 1] : i;
        if (moving) {
            const v = (haversine(a.latitude, a.longitude, b.latitude, b.longitude) / (dt / 1000)) * 3.6;
            raw[i] = v <= 360 ? v : 0;
        }
    }

    const speeds = raw.map((_, i) => {
        let sum = 0;
        let count = 0;
        for (let k = Math.max(0, i - 2); k <= Math.min(n - 1, i + 2); k++) {
            sum += raw[k];
            count++;
        }
        return sum / count;
    });

    return { points, cum, total: cum[n - 1] ?? 0, speeds, segStart };
}

/** progress(0~1)에 해당하는 위치. 점 사이는 직선으로 보간 */
export function positionAt(tl: Timeline, progress: number): Position {
    const { points, cum, total } = tl;
    const n = points.length;
    const target = Math.min(Math.max(progress, 0), 1) * total;

    let lo = 0;
    let hi = n - 1;
    while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (cum[mid] <= target) lo = mid;
        else hi = mid - 1;
    }
    const i = lo;
    const a = points[i];
    const b = points[i + 1];
    if (!b || a.segment !== b.segment) {
        return { lat: a.latitude, lng: a.longitude, index: i, time: a.recorded_at, speed: tl.speeds[i] };
    }
    const span = cum[i + 1] - cum[i];
    const f = span > 0 ? (target - cum[i]) / span : 0;
    return {
        lat: a.latitude + (b.latitude - a.latitude) * f,
        lng: a.longitude + (b.longitude - a.longitude) * f,
        index: i,
        time: a.recorded_at + (b.recorded_at - a.recorded_at) * f,
        speed: tl.speeds[i + 1],
    };
}

/** index까지 지나온 경로를 구간별로 (점이 많으면 줄여서 최대 약 1200개) */
export function buildTrail(
    tl: Timeline,
    index: number,
    head: { lat: number; lng: number }
): [number, number][][] {
    const { points, segStart } = tl;
    const step = Math.max(1, Math.ceil((index + 1) / 1200));
    const trail: [number, number][][] = [];
    let cur: [number, number][] = [];
    for (let i = 0; i <= index; i++) {
        if (i > 0 && segStart[i] === i) {
            trail.push(cur);
            cur = [];
        }
        if (i % step === 0 || segStart[i] === i || i === index) {
            cur.push([points[i].latitude, points[i].longitude]);
        }
    }
    cur.push([head.lat, head.lng]);
    trail.push(cur);
    return trail.filter((t) => t.length >= 2);
}