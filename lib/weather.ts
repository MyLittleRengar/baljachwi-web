"use client";

import { useEffect, useState } from "react";
import { dayKey } from "./reflections";
import { supabase } from "./supabase";

export type DayWeather = { code: number; tmax: number | null; tmin: number | null; rain: number | null };
export type GeoPoint = { lat: number; lon: number };
export type WeatherGroup = "맑음" | "흐림" | "비·눈";

/** 위치를 모를 때 쓰는 기본값(서울 부근) */
export const DEFAULT_POINT: GeoPoint = { lat: 37.6, lon: 127.0 };

/** 날씨 서비스에는 정확한 위치가 아니라 소수 첫째 자리(약 10km)로 뭉뚱그린 좌표만 보낸다 */
const coarse = (n: number) => Math.round(n * 10) / 10;

/** WMO 날씨 코드 → 이모지·이름·묶음 */
export function weatherInfo(code: number): { emoji: string; label: string; group: WeatherGroup } {
    if (code === 0) return { emoji: "☀️", label: "맑음", group: "맑음" };
    if (code === 1) return { emoji: "🌤️", label: "대체로 맑음", group: "맑음" };
    if (code === 2) return { emoji: "⛅", label: "구름 조금", group: "맑음" };
    if (code === 3) return { emoji: "☁️", label: "흐림", group: "흐림" };
    if (code === 45 || code === 48) return { emoji: "🌫️", label: "안개", group: "흐림" };
    if (code >= 51 && code <= 55) return { emoji: "🌦️", label: "이슬비", group: "비·눈" };
    if (code === 56 || code === 57) return { emoji: "🌧️", label: "어는 이슬비", group: "비·눈" };
    if (code >= 61 && code <= 67) return { emoji: "🌧️", label: "비", group: "비·눈" };
    if (code >= 71 && code <= 75) return { emoji: "🌨️", label: "눈", group: "비·눈" };
    if (code === 77) return { emoji: "❄️", label: "싸락눈", group: "비·눈" };
    if (code >= 80 && code <= 82) return { emoji: "🌦️", label: "소나기", group: "비·눈" };
    if (code === 85 || code === 86) return { emoji: "🌨️", label: "눈 소나기", group: "비·눈" };
    if (code >= 95 && code <= 99) return { emoji: "⛈️", label: "뇌우", group: "비·눈" };
    return { emoji: "🌡️", label: "알 수 없음", group: "흐림" };
}

type DailyJson = {
    daily?: {
        time?: string[];
        weather_code?: (number | null)[];
        temperature_2m_max?: (number | null)[];
        temperature_2m_min?: (number | null)[];
        precipitation_sum?: (number | null)[];
    };
};

/** Open-Meteo의 daily 응답을 날짜별 날씨로 바꾼다 (값이 없는 날은 건너뜀) */
export function parseDaily(json: DailyJson): Record<string, DayWeather> {
    const d = json.daily;
    const out: Record<string, DayWeather> = {};
    if (!d?.time) return out;
    d.time.forEach((day, i) => {
        const code = d.weather_code?.[i];
        if (code == null) return;
        out[day] = {
            code,
            tmax: d.temperature_2m_max?.[i] ?? null,
            tmin: d.temperature_2m_min?.[i] ?? null,
            rain: d.precipitation_sum?.[i] ?? null,
        };
    });
    return out;
}

const DAILY = "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum";

const addDays = (day: string, n: number) => {
    const [y, m, d] = day.split("-").map(Number);
    return dayKey(new Date(y, m - 1, d + n));
};

async function getJson(url: string): Promise<DailyJson> {
    const res = await fetch(url);
    if (!res.ok) throw new Error("날씨를 불러오지 못했어요");
    return (await res.json()) as DailyJson;
}

/**
 * 기간(from~to, 날짜 포함)의 날짜별 날씨. 최근 7일은 예보 서비스의 지난 기록으로,
 * 그보다 이전은 과거 관측 자료로 가져와 합친다.
 */
export async function fetchWeatherRange(p: GeoPoint, from: string, to: string): Promise<Record<string, DayWeather>> {
    const lat = coarse(p.lat);
    const lon = coarse(p.lon);
    const today = dayKey(new Date());
    const recentStart = addDays(today, -7);
    const out: Record<string, DayWeather> = {};

    if (from < recentStart) {
        const end = to < recentStart ? to : addDays(recentStart, -1);
        const url =
            `https://archive-api.open-meteo.com/v1/archive?latitude=${lat}&longitude=${lon}` +
            `&start_date=${from}&end_date=${end}&daily=${DAILY}&timezone=auto`;
        Object.assign(out, parseDaily(await getJson(url)));
    }
    if (to >= recentStart) {
        const url =
            `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
            `&daily=${DAILY}&timezone=auto&past_days=7&forecast_days=1`;
        const recent = parseDaily(await getJson(url));
        Object.entries(recent).forEach(([day, w]) => {
            if (day >= from && day <= to) out[day] = w;
        });
    }
    return out;
}

// ---------- 위치 ----------

async function firstPointOf(tripId: string): Promise<GeoPoint | null> {
    const { data } = await supabase
        .from("track_points")
        .select("latitude,longitude")
        .eq("trip_id", tripId)
        .order("recorded_at", { ascending: true })
        .limit(1);
    const p = (data as { latitude: number; longitude: number }[] | null)?.[0];
    return p ? { lat: p.latitude, lon: p.longitude } : null;
}

let baseCache: GeoPoint | null = null;

/** 기준 위치: 가장 최근 발자취 기록의 출발 지점. 기록이 없으면 서울 부근 */
export async function baseLocation(): Promise<GeoPoint> {
    if (baseCache) return baseCache;
    try {
        const { data } = await supabase
            .from("trips")
            .select("id")
            .eq("deleted_at", 0)
            .order("started_at", { ascending: false })
            .limit(1);
        const id = (data as { id: string }[] | null)?.[0]?.id;
        const p = id ? await firstPointOf(id) : null;
        baseCache = p ?? DEFAULT_POINT;
    } catch {
        baseCache = DEFAULT_POINT;
    }
    return baseCache;
}

/** 하루의 날씨. 그날 발자취가 있으면 그 출발 지점, 없으면 기준 위치로 조회한다 (tripId가 undefined면 기다림) */
export function useDayWeather(day: string, tripId: string | null | undefined) {
    const [weather, setWeather] = useState<DayWeather | null | undefined>(undefined); // undefined = 불러오는 중

    useEffect(() => {
        if (tripId === undefined) return;
        let cancelled = false;
        setWeather(undefined);
        (async () => {
            try {
                const p = (tripId ? await firstPointOf(tripId) : null) ?? (await baseLocation());
                const m = await fetchWeatherRange(p, day, day);
                if (!cancelled) setWeather(m[day] ?? null);
            } catch {
                if (!cancelled) setWeather(null);
            }
        })();
        return () => {
            cancelled = true;
        };
    }, [day, tripId]);

    return weather;
}