import { supabase } from "./supabase";

const PAGE = 1000;

async function fetchPaged<T>(
    table: string,
    columns: string,
    onPage?: (loaded: number) => void
): Promise<T[]> {
    const out: T[] = [];
    for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
            .from(table)
            .select(columns)
            .order("id", { ascending: true })
            .range(from, from + PAGE - 1);
        if (error) throw error;
        out.push(...(data as unknown as T[]));
        onPage?.(out.length);
        if (data.length < PAGE) break;
    }
    return out;
}

type TripRow = {
    id: string;
    name: string;
    started_at: number;
    ended_at: number | null;
    activity_type: string;
    deleted_at: number;
};
type PointRow = {
    trip_id: string;
    latitude: number;
    longitude: number;
    accuracy: number;
    recorded_at: number;
    segment: number;
};
type MarkerRow = {
    trip_id: string;
    latitude: number;
    longitude: number;
    title: string;
    memo: string;
    created_at: number;
};

/** 모든 기록, 점, 마커를 JSON 파일 하나로 만듦 (공유 링크 토큰은 포함하지 않음) */
export async function exportAll(onProgress: (text: string) => void): Promise<Blob> {
    onProgress("기록을 불러오는 중...");
    const trips = await fetchPaged<TripRow>("trips", "id,name,started_at,ended_at,activity_type,deleted_at");

    const points = await fetchPaged<PointRow>(
        "track_points",
        "trip_id,latitude,longitude,accuracy,recorded_at,segment",
        (n) => onProgress(`경로 점을 불러오는 중... ${n.toLocaleString()}개`)
    );
    onProgress("마커를 불러오는 중...");
    const markers = await fetchPaged<MarkerRow>(
        "place_markers",
        "trip_id,latitude,longitude,title,memo,created_at"
    );

    const pointsByTrip = new Map<string, PointRow[]>();
    points.forEach((p) => {
        const list = pointsByTrip.get(p.trip_id) ?? [];
        list.push(p);
        pointsByTrip.set(p.trip_id, list);
    });
    const markersByTrip = new Map<string, MarkerRow[]>();
    markers.forEach((m) => {
        const list = markersByTrip.get(m.trip_id) ?? [];
        list.push(m);
        markersByTrip.set(m.trip_id, list);
    });

    onProgress("파일을 만드는 중...");
    const payload = {
        app: "baljachwi",
        version: 1,
        exported_at: new Date().toISOString(),
        trips: trips.map((t) => ({
            name: t.name,
            started_at: t.started_at,
            ended_at: t.ended_at,
            activity_type: t.activity_type,
            deleted_at: t.deleted_at,
            // 점: [위도, 경도, 시각(ms), 구간, 정확도]
            points: (pointsByTrip.get(t.id) ?? [])
                .sort((a, b) => a.recorded_at - b.recorded_at)
                .map((p) => [p.latitude, p.longitude, p.recorded_at, p.segment, p.accuracy]),
            markers: (markersByTrip.get(t.id) ?? []).map((m) => ({
                latitude: m.latitude,
                longitude: m.longitude,
                title: m.title,
                memo: m.memo,
                created_at: m.created_at,
            })),
        })),
    };
    return new Blob([JSON.stringify(payload)], { type: "application/json" });
}