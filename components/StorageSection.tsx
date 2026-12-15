"use client";

import { useEffect, useState } from "react";
import { exportAll } from "@/lib/backup";
import { supabase } from "@/lib/supabase";

type Stats = {
    trips: number;
    points: number;
    markers: number;
    points_bytes: number;
    db_bytes: number;
};

const FREE_LIMIT = 500 * 1024 * 1024; // 무료 플랜 기준
const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`;

export default function StorageSection() {
    const [stats, setStats] = useState<Stats | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);
    const [progress, setProgress] = useState<string | null>(null);

    useEffect(() => {
        supabase.rpc("get_storage_stats").then(({ data, error }) => {
            if (error) setError(error.message);
            else setStats(data as Stats);
        });
    }, []);

    async function backup() {
        setBusy(true);
        setError(null);
        try {
            const blob = await exportAll(setProgress);
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `baljachwi-backup-${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(url);
            setProgress("내보냈어요. 앱의 '가져오기'로 복원할 수 있어요.");
        } catch (e) {
            setError(e instanceof Error ? e.message : "내보내지 못했어요");
            setProgress(null);
        }
        setBusy(false);
    }

    const pct = stats ? Math.min(100, (stats.db_bytes / FREE_LIMIT) * 100) : 0;
    const perPoint = stats && stats.points > 0 ? Math.round(stats.points_bytes / stats.points) : 0;

    return (
        <>
            <section>
                <h3>저장 공간</h3>
                {error && <p className="error">{error}</p>}
                {!stats && !error && <p className="hint">불러오는 중...</p>}
                {stats && (
                    <>
                        <div className="usage" role="img" aria-label={`데이터베이스 사용량 ${pct.toFixed(0)}%`}>
                            <div className={`usage-fill${pct > 80 ? " warn" : ""}`} style={{ width: `${pct}%` }} />
                        </div>
                        <div>
                            {mb(stats.db_bytes)} / 500 MB <span className="hint">(무료 플랜 기준)</span>
                        </div>
                        <p className="hint">
                            기록 {stats.trips.toLocaleString()}개 · 점 {stats.points.toLocaleString()}개 · 마커{" "}
                            {stats.markers.toLocaleString()}개
                            {perPoint > 0 && ` · 경로 점이 ${mb(stats.points_bytes)} (점 하나에 약 ${perPoint}바이트)`}
                        </p>
                        <p className="hint">
                            용량을 줄이려면 앱의 설정 → 저장 공간·백업에서 오래된 기록의 점을 줄이세요. 줄인 직후에는 서버 사용량이
                            바로 줄지 않을 수 있어요.
                        </p>
                    </>
                )}
            </section>

            <section>
                <h3>백업</h3>
                <p className="hint">모든 기록, 경로, 마커를 JSON 파일 하나로 내려받아요. 점이 많으면 몇 분 걸릴 수 있어요.</p>
                <div>
                    <button disabled={busy} onClick={backup}>
                        {busy ? "내보내는 중..." : "전체 내보내기 (JSON)"}
                    </button>
                </div>
                {progress && <p className="hint">{progress}</p>}
            </section>
        </>
    );
}