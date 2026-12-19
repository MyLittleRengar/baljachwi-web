"use client";

import { useEffect, useState } from "react";
import { dayKey } from "./reflections";
import { supabase } from "./supabase";

export type Streaks = { current: number; longest: number; total: number; writtenToday: boolean };

/** 연속 기록 일수. 어제까지 이어지고 있으면 오늘 안 썼어도 끊기지 않은 것으로 센다 */
export function useStreaks(refreshKey: string) {
    const [streaks, setStreaks] = useState<Streaks | null>(null);

    useEffect(() => {
        let cancelled = false;
        supabase.rpc("get_reflection_streaks", { p_today: dayKey(new Date()) }).then(({ data, error }) => {
            if (cancelled || error || !data) return;
            const r = (
                data as { current_streak: number; longest_streak: number; total_days: number; written_today: boolean }[]
            )[0];
            if (r) {
                setStreaks({
                    current: r.current_streak,
                    longest: r.longest_streak,
                    total: r.total_days,
                    writtenToday: r.written_today,
                });
            }
        });
        return () => {
            cancelled = true;
        };
    }, [refreshKey]);

    return streaks;
}