import { fetchTxAll, type RangeTx } from "./chagok";
import { fetchTripsBetween, type DayTrip } from "./dayTrips";
import { dayKey, emotionOf, type Reflection } from "./reflections";
import { supabase } from "./supabase";
import { baseLocation, fetchWeatherRange, weatherInfo, type DayWeather, type WeatherGroup } from "./weather";

export const PERIODS = [
    { days: 30, label: "최근 30일" },
    { days: 90, label: "최근 90일" },
    { days: 365, label: "최근 1년" },
];

export type InsightRaw = {
    reflections: Reflection[];
    trips: DayTrip[];
    txs: RangeTx[] | null; // 가계부가 연결되지 않았으면 null
    weather: Record<string, DayWeather> | null; // 불러오지 못했으면 null
};

/** 최근 1년(오늘 포함 365일)의 회고·발자취·지출을 가져온다. 기간별 분석은 화면에서 거른다 */
export async function fetchInsightRaw(withSpend: boolean): Promise<InsightRaw> {
    const t = new Date();
    const first = new Date(t.getFullYear(), t.getMonth(), t.getDate() - 364);
    const end = new Date(t.getFullYear(), t.getMonth(), t.getDate() + 1);
    const [refl, trips, txs, weather] = await Promise.all([
        supabase
            .from("daily_reflections")
            .select("id,day,body,mood,emotions,updated_at")
            .gte("day", dayKey(first))
            .lte("day", dayKey(t))
            .order("day", { ascending: true })
            .limit(1000),
        fetchTripsBetween(first.getTime(), end.getTime()),
        withSpend ? fetchTxAll(first.toISOString(), end.toISOString()) : Promise.resolve(null),
        baseLocation()
            .then((p) => fetchWeatherRange(p, dayKey(first), dayKey(t)))
            .catch(() => null),
    ]);
    if (refl.error) throw new Error(refl.error.message);
    return { reflections: refl.data as Reflection[], trips, txs, weather };
}

// ---------- 자주 쓴 단어 ----------

const STOP = new Set([
    "오늘", "하루", "너무", "정말", "진짜", "그냥", "많이", "조금", "이제", "아주", "다시", "같이", "계속",
    "그리고", "그래서", "하지만", "때문", "생각", "느낌", "우리", "정도", "하나", "어제", "내일", "나는", "내가",
    "저는", "제가", "그런", "이런", "저런", "있는", "없는", "같은", "하는", "되는", "있었", "없었", "그래도",
]);

// 긴 조사부터 먼저 확인한다
const PARTICLES = [
    "에서는", "에서도", "으로는", "까지는", "이라는", "에게서", "에서", "에게", "으로", "까지", "부터", "처럼",
    "보다", "이랑", "하고", "이나", "이고", "이라", "라는", "한테", "은", "는", "을", "를", "에", "의", "와", "과",
    "도", "만", "로", "랑",
];

// "공부했다", "운동해서"처럼 명사에 붙은 동사 꼬리 (떼어내고 명사만 센다)
const VERB_TAILS = ["했습니다", "했어요", "했는데", "했다", "했고", "해서", "하러", "하는", "한다"];

// 그래도 남는 동사·형용사 끝맺음은 명사가 아니라고 보고 거른다
const ENDINGS = ["다", "요", "네", "죠", "고", "며", "서", "니", "까", "지"];

function stem(token: string): string {
    let w = token;
    for (const t of VERB_TAILS) {
        if (w.endsWith(t) && w.length - t.length >= 2) {
            w = w.slice(0, -t.length);
            break;
        }
    }
    if (w.length >= 3) {
        for (const p of PARTICLES) {
            if (w.endsWith(p) && w.length - p.length >= 2) return w.slice(0, -p.length);
        }
    }
    return w;
}

/** 회고 글에서 자주 나온 말을 센다. 간단한 방식이라 완벽하지는 않다 */
export function topWords(bodies: string[], limit = 14): [string, number][] {
    const perBody = bodies.map((body) => {
        const words: string[] = [];
        body
            .split(/[^가-힣a-zA-Z0-9]+/)
            .filter((t) => t.length >= 2)
            .forEach((raw) => {
                const w = stem(raw);
                if (w.length < 2 || ENDINGS.some((e) => w.endsWith(e))) return;
                if (STOP.has(w) || /^[0-9]+$/.test(w)) return;
                words.push(w);
            });
        return words;
    });

    // "커피가"처럼 가·이가 붙은 말은, 붙지 않은 "커피"가 다른 곳에 나올 때만 합친다
    const known = new Set(perBody.flat());
    const merged = perBody.map((words) =>
        words.map((w) => {
            if (w.length >= 3 && (w.endsWith("가") || w.endsWith("이"))) {
                const base = w.slice(0, -1);
                if (base.length >= 2 && known.has(base)) return base;
            }
            return w;
        }),
    );

    const count = new Map<string, number>();
    merged.forEach((words) => {
        new Set(words).forEach((w) => count.set(w, (count.get(w) ?? 0) + 1)); // 한 글에서 여러 번 나와도 1번
    });
    return [...count.entries()]
        .filter(([, n]) => n >= 2)
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .slice(0, limit);
}

// ---------- 패턴 인사이트 ----------

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

const localDow = (day: string) => {
    const [y, m, d] = day.split("-").map(Number);
    return new Date(y, m - 1, d).getDay();
};

const avg = (xs: number[]) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null);

export type Insights = {
    ratedDays: number;
    weekday: { label: string; avg: number | null; n: number; best: boolean }[];
    movement: { movedAvg: number | null; movedN: number; stillAvg: number | null; stillN: number };
    spending: null | { highAvg: number | null; highN: number; lowAvg: number | null; lowN: number };
    emotionMoods: { key: string; avg: number; n: number }[];
    weatherMood: null | { group: WeatherGroup; avg: number | null; n: number }[];
    words: [string, number][];
    highlights: string[];
};

const fix = (v: number) => v.toFixed(1);

export function buildInsights(raw: InsightRaw, days: number): Insights {
    const t = new Date();
    const cutoff = dayKey(new Date(t.getFullYear(), t.getMonth(), t.getDate() - (days - 1)));
    const refl = raw.reflections.filter((r) => r.day >= cutoff);
    const rated = refl.filter((r) => r.mood != null) as (Reflection & { mood: number })[];

    // 요일별 평균 기분
    const byWd = WEEKDAYS.map((label, i) => {
        const moods = rated.filter((r) => localDow(r.day) === i).map((r) => r.mood);
        return { label, avg: avg(moods), n: moods.length };
    });
    const eligible = byWd.filter((w) => w.n >= 2 && w.avg != null);
    const bestAvg = eligible.length ? Math.max(...eligible.map((w) => w.avg ?? 0)) : null;
    const weekday = byWd.map((w) => ({ ...w, best: bestAvg != null && w.n >= 2 && w.avg === bestAvg }));

    // 발자취를 남긴 날 vs 남기지 않은 날
    const movedDays = new Set(
        raw.trips.filter((tr) => tr.ended_at != null && tr.distance_m > 0).map((tr) => dayKey(new Date(tr.started_at))),
    );
    const moved = rated.filter((r) => movedDays.has(r.day)).map((r) => r.mood);
    const still = rated.filter((r) => !movedDays.has(r.day)).map((r) => r.mood);
    const movement = { movedAvg: avg(moved), movedN: moved.length, stillAvg: avg(still), stillN: still.length };

    // 지출이 큰 날 vs 작은 날 (가계부가 연결된 경우)
    let spending: Insights["spending"] = null;
    if (raw.txs) {
        const byDay = new Map<string, number>();
        raw.txs.forEach((x) => {
            if (x.type === "expense") {
                const k = dayKey(new Date(x.occurred_at));
                byDay.set(k, (byDay.get(k) ?? 0) + x.amount);
            }
        });
        const positives = [...byDay.values()].sort((a, b) => a - b);
        if (positives.length >= 4) {
            const median = positives[Math.floor(positives.length / 2)];
            const high = rated.filter((r) => (byDay.get(r.day) ?? 0) > median).map((r) => r.mood);
            const low = rated.filter((r) => (byDay.get(r.day) ?? 0) <= median).map((r) => r.mood);
            spending = { highAvg: avg(high), highN: high.length, lowAvg: avg(low), lowN: low.length };
        }
    }

    // 감정별 평균 기분 (3번 이상 고른 감정만)
    const emo = new Map<string, number[]>();
    rated.forEach((r) => r.emotions.forEach((k) => emo.set(k, [...(emo.get(k) ?? []), r.mood])));
    const emotionMoods = [...emo.entries()]
        .filter(([, v]) => v.length >= 3)
        .map(([key, v]) => ({ key, avg: avg(v) ?? 0, n: v.length }))
        .sort((a, b) => b.avg - a.avg);

    // 날씨별 평균 기분 (기준 위치의 날씨로 비교하는 참고용 값)
    let weatherMood: Insights["weatherMood"] = null;
    if (raw.weather) {
        const groups: WeatherGroup[] = ["맑음", "흐림", "비·눈"];
        weatherMood = groups.map((group) => {
            const moods = rated
                .filter((r) => {
                    const w = raw.weather?.[r.day];
                    return w != null && weatherInfo(w.code).group === group;
                })
                .map((r) => r.mood);
            return { group, avg: avg(moods), n: moods.length };
        });
    }

    const words = topWords(refl.map((r) => r.body));

    // 한눈에 보기 문장 (원인이 아니라 경향만 말한다)
    const highlights: string[] = [];
    if (rated.length >= 7) {
        const hi = eligible.filter((w) => w.avg === bestAvg)[0];
        const loAvg = Math.min(...eligible.map((w) => w.avg ?? 5));
        const lo = eligible.filter((w) => w.avg === loAvg)[0];
        if (hi && hi.avg != null) highlights.push(`${hi.label}요일에 기분이 가장 좋은 편이에요 (평균 ${fix(hi.avg)})`);
        if (lo && lo.avg != null && lo.label !== hi?.label) {
            highlights.push(`${lo.label}요일은 가장 낮은 편이에요 (평균 ${fix(lo.avg)})`);
        }
        if (
            movement.movedN >= 3 &&
            movement.stillN >= 3 &&
            movement.movedAvg != null &&
            movement.stillAvg != null &&
            Math.abs(movement.movedAvg - movement.stillAvg) >= 0.2
        ) {
            highlights.push(
                `발자취를 남긴 날의 평균 기분은 ${fix(movement.movedAvg)}, 남기지 않은 날은 ${fix(movement.stillAvg)}이에요`,
            );
        }
        if (
            spending &&
            spending.highN >= 3 &&
            spending.lowN >= 3 &&
            spending.highAvg != null &&
            spending.lowAvg != null &&
            Math.abs(spending.highAvg - spending.lowAvg) >= 0.2
        ) {
            highlights.push(
                `지출이 많은 날의 평균 기분은 ${fix(spending.highAvg)}, 적은 날은 ${fix(spending.lowAvg)}이에요`,
            );
        }
        const clear = weatherMood?.find((g) => g.group === "맑음");
        const wet = weatherMood?.find((g) => g.group === "비·눈");
        if (
            clear &&
            wet &&
            clear.n >= 3 &&
            wet.n >= 3 &&
            clear.avg != null &&
            wet.avg != null &&
            Math.abs(clear.avg - wet.avg) >= 0.3
        ) {
            highlights.push(`맑은 날의 평균 기분은 ${fix(clear.avg)}, 비·눈 오는 날은 ${fix(wet.avg)}이에요`);
        }
        const topEmo = emotionMoods[0];
        if (topEmo) {
            const e = emotionOf(topEmo.key);
            highlights.push(`${e?.emoji ?? ""} ${e?.label ?? topEmo.key}을(를) 느낀 날의 평균 기분이 ${fix(topEmo.avg)}로 가장 높아요`);
        }
    }

    return { ratedDays: rated.length, weekday, movement, spending, emotionMoods, weatherMood, words, highlights };
}