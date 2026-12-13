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