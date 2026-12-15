import type { Point } from "./types";

export type Stats = {
    distanceM: number;
    elapsedMs: number;
    movingMs: number;
    avgKmh: number;
};

const MAX_GAP_MS = 120_000; // 이보다 긴 간격은 멈춰 있던 구간
const MAX_SPEED_MPS = 100; // 이보다 빠르면 GPS 튐으로 보고 제외

export function haversine(lat1: number, lon1: number, lat2: number, lon2: number) {
    const r = 6_371_000;
    const rad = (d: number) => (d * Math.PI) / 180;
    const dLat = rad(lat2 - lat1);
    const dLon = rad(lon2 - lon1);
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * r * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

/** points는 recorded_at 오름차순이어야 함 */
export function computeStats(points: Point[], startedAt: number, endedAt: number | null): Stats {
    let distance = 0;
    let movingDistance = 0;
    let moving = 0;

    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        if (a.segment !== b.segment) continue; // 일시정지/재시작으로 끊긴 구간은 잇지 않음
        const dt = b.recorded_at - a.recorded_at;
        if (dt <= 0) continue;
        const d = haversine(a.latitude, a.longitude, b.latitude, b.longitude);
        if (d / (dt / 1000) > MAX_SPEED_MPS) continue;

        distance += d;
        if (dt <= MAX_GAP_MS) {
            movingDistance += d;
            moving += dt;
        }
    }

    const end = endedAt ?? points[points.length - 1]?.recorded_at ?? startedAt;
    return {
        distanceM: distance,
        elapsedMs: Math.max(0, end - startedAt),
        movingMs: moving,
        avgKmh: moving > 0 ? movingDistance / 1000 / (moving / 3_600_000) : 0,
    };
}

export function formatDistance(m: number) {
    return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(2)} km`;
}

export function formatElapsed(ms: number) {
    const min = Math.floor(ms / 60000);
    if (ms <= 0) return "0분";
    if (min === 0) return "1분 미만";
    return min >= 60 ? `${Math.floor(min / 60)}시간 ${min % 60}분` : `${min}분`;
}