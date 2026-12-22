"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MOODS, dayKey, emotionOf, formatDay, type Reflection } from "@/lib/reflections";
import { supabase } from "@/lib/supabase";
import type { Trip } from "@/lib/types";

/** 지도에서 기록을 열었을 때, 그 기록이 시작된 날의 회고를 작은 카드로 보여준다 */
export default function TripReflection({ trip }: { trip: Trip }) {
    const day = dayKey(new Date(trip.started_at));
    const [row, setRow] = useState<Reflection | null | undefined>(undefined); // undefined = 불러오는 중
    const [open, setOpen] = useState(false);

    useEffect(() => {
        let cancelled = false;
        setRow(undefined);
        setOpen(false);
        supabase
            .from("daily_reflections")
            .select("id,day,body,mood,emotions,updated_at")
            .eq("day", day)
            .maybeSingle()
            .then(({ data }) => {
                if (!cancelled) setRow((data as Reflection | null) ?? null);
            });
        return () => {
            cancelled = true;
        };
    }, [day]);

    const mood = MOODS.find((m) => m.value === row?.mood);

    return (
        <div className="trip-reflect">
            <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
                {row ? `${mood?.emoji ?? "📝"} 이 날의 회고` : row === null ? "📝 회고 쓰기" : "📝"}
            </button>
            {open && (
                <div className="trip-reflect-panel">
                    <strong>{formatDay(day)}</strong>
                    {row ? (
                        <>
                            <p className="trip-reflect-body">
                                {mood && <span>{mood.emoji} </span>}
                                {row.body || mood?.label || "감정만 기록했어요"}
                            </p>
                            {row.emotions.length > 0 && (
                                <div className="emo-tags">
                                    {row.emotions.map((k) => (
                                        <span key={k}>
                                            {emotionOf(k)?.emoji} {emotionOf(k)?.label}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </>
                    ) : (
                        <p className="hint">이 날은 아직 회고가 없어요.</p>
                    )}
                    <Link href={`/reflect?day=${day}`} className="btn">
                        {row ? "회고 화면에서 보기" : "회고 쓰러 가기"}
                    </Link>
                </div>
            )}
        </div>
    );
}