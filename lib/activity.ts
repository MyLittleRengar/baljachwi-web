export const ACTIVITY_KEYS = ["walk", "run", "bike", "car", "other"] as const;

const LABELS: Record<string, string> = {
    walk: "걷기",
    run: "달리기",
    bike: "자전거",
    car: "자동차",
    other: "기타",
};

export function activityLabel(key: string) {
    return LABELS[key] ?? "기타";
}

// 유형별 색 (전체 지도의 선 색, 범례)
export const ACTIVITY_COLORS: Record<string, string> = {
    walk: "#1E88E5",
    run: "#7C5CFC",
    bike: "#14B8A6",
    car: "#F59E0B",
    other: "#94A3B8",
};