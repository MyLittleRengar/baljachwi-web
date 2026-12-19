import { supabase } from "./supabase";
import type { Trip } from "./types";

export type DayTrip = Pick<Trip, "id" | "name" | "started_at" | "ended_at" | "activity_type"> & {
    distance_m: number;
};

/** 시작 시각(ms)이 [start, end) 안에 있는 발자취 기록을 시간순으로 가져온다 */
export async function fetchTripsBetween(start: number, end: number): Promise<DayTrip[]> {
    const [t, s] = await Promise.all([
        supabase
            .from("trips")
            .select("id,name,started_at,ended_at,activity_type")
            .eq("deleted_at", 0)
            .gte("started_at", start)
            .lt("started_at", end)
            .order("started_at", { ascending: true }),
        supabase.rpc("get_trip_stats"),
    ]);
    if (t.error) throw new Error(t.error.message);
    if (s.error) throw new Error(s.error.message);

    const dist = new Map<string, number>();
    (s.data as { trip_id: string; distance_m: number }[]).forEach((r) => dist.set(r.trip_id, r.distance_m));

    return (t.data as Omit<DayTrip, "distance_m">[]).map((trip) => ({
        ...trip,
        distance_m: dist.get(trip.id) ?? 0,
    }));
}

/** 해당 날짜(브라우저 시간 기준)에 시작한 발자취 기록 */
export async function fetchDayTrips(day: string): Promise<DayTrip[]> {
    const [y, m, d] = day.split("-").map(Number);
    return fetchTripsBetween(new Date(y, m - 1, d).getTime(), new Date(y, m - 1, d + 1).getTime());
}