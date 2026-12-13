import { formatDistance, formatElapsed, type Stats } from "@/lib/stats";

export default function StatsBar({ stats }: { stats: Stats }) {
    return (
        <div className="stats">
            <div>
                <b>{formatDistance(stats.distanceM)}</b>
                <span>거리</span>
            </div>
            <div>
                <b>{formatElapsed(stats.elapsedMs)}</b>
                <span>시간</span>
            </div>
            <div>
                <b>{formatElapsed(stats.movingMs)}</b>
                <span>이동</span>
            </div>
            <div>
                <b>{stats.avgKmh.toFixed(1)} km/h</b>
                <span>평균 속도</span>
            </div>
        </div>
    );
}