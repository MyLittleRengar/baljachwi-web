"use client";

import { useEffect, useMemo, useState } from "react";
import { fetchTxBetween, won, type RangeTx } from "@/lib/chagok";
import { useChagokReady } from "@/lib/dayData";
import { fetchTripsBetween, type DayTrip } from "@/lib/dayTrips";
import { MOODS, dayKey, emotionOf, formatDay } from "@/lib/reflections";
import { formatDistance } from "@/lib/stats";
import { dayStartMs, fetchMoodRange, rangeDays, type MoodRow, type Scope } from "@/lib/summaryData";

function Bars({ days, values, kind }: { days: string[]; values: (number | null)[]; kind: "mood" | "money" }) {
    const max = Math.max(1, ...values.map((v) => v ?? 0));
    const top = kind === "mood" ? 5 : max;
    return (
        <div className="sum-bars" role="img" aria-label={kind === "mood" ? "일별 기분" : "일별 지출"}>
            {days.map((d, i) => {
                const v = values[i];
                const label =
                    v == null || v === 0
                        ? `${formatDay(d)}: 없음`
                        : `${formatDay(d)}: ${kind === "mood" ? MOODS.find((m) => m.value === v)?.label : won(v)}`;
                return (
                    <span key={d} className="sum-col" title={label}>
                        <i className={kind} style={{ height: v ? `${Math.max(6, (v / top) * 100)}%` : "0%" }} />
                    </span>
                );
            })}
        </div>
    );
}

export default function PeriodSummary({ month, day }: { month: string; day: string }) {
    const [scope, setScope] = useState<Scope>("week");
    const days = useMemo(() => rangeDays(scope, month, day), [scope, month, day]);
    const from = days[0];
    const to = days[days.length - 1];

    const [moods, setMoods] = useState<MoodRow[]>([]);
    const [trips, setTrips] = useState<DayTrip[]>([]);
    const [txs, setTxs] = useState<RangeTx[]>([]);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const ready = useChagokReady();

    // 기분·발자취는 기간이 바뀔 때마다 가져온다
    useEffect(() => {
        let cancelled = false;
        setLoaded(false);
        const end = dayStartMs(to) + 24 * 60 * 60 * 1000;
        Promise.all([fetchMoodRange(from, to), fetchTripsBetween(dayStartMs(from), end)])
            .then(([m, t]) => {
                if (cancelled) return;
                setMoods(m);
                setTrips(t);
                setError(null);
                setLoaded(true);
            })
            .catch((e: Error) => {
                if (cancelled) return;
                setError(e.message);
                setLoaded(true);
            });
        return () => {
            cancelled = true;
        };
    }, [from, to]);

    // 지출은 가계부가 연결된 경우에만
    useEffect(() => {
        if (!ready) {
            setTxs([]);
            return;
        }
        let cancelled = false;
        const startIso = new Date(dayStartMs(from)).toISOString();
        const endIso = new Date(dayStartMs(to) + 24 * 60 * 60 * 1000).toISOString();
        fetchTxBetween(startIso, endIso)
            .then((rows) => {
                if (!cancelled) setTxs(rows);
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message);
            });
        return () => {
            cancelled = true;
        };
    }, [ready, from, to]);

    const stats = useMemo(() => {
        const moodByDay = new Map(moods.map((r) => [r.day, r.mood]));
        const moodValues = days.map((d) => moodByDay.get(d) ?? null);
        const rated = moodValues.filter((v): v is number => v != null);
        const avg = rated.length ? rated.reduce((s, v) => s + v, 0) / rated.length : null;
        const dist = MOODS.map((mo) => ({ ...mo, n: rated.filter((v) => v === mo.value).length }));

        const emoCount = new Map<string, number>();
        moods.forEach((r) => r.emotions.forEach((k) => emoCount.set(k, (emoCount.get(k) ?? 0) + 1)));
        const topEmotions = [...emoCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4);

        const done = trips.filter((t) => t.ended_at != null);
        const distance = done.reduce((s, t) => s + t.distance_m, 0);
        const activeDays = new Set(trips.map((t) => dayKey(new Date(t.started_at))));

        const spendByDay = new Map<string, number>();
        let income = 0;
        txs.forEach((t) => {
            if (t.type === "expense") {
                const k = dayKey(new Date(t.occurred_at));
                spendByDay.set(k, (spendByDay.get(k) ?? 0) + t.amount);
            } else if (t.type === "income") income += t.amount;
        });
        const spendValues = days.map((d) => spendByDay.get(d) ?? 0);
        const spend = spendValues.reduce((s, v) => s + v, 0);
        let maxDay: string | null = null;
        spendValues.forEach((v, i) => {
            if (v > 0 && (maxDay === null || v > (spendByDay.get(maxDay) ?? 0))) maxDay = days[i];
        });

        return {
            moodValues,
            rated: rated.length,
            avg,
            dist,
            topEmotions,
            tripCount: trips.length,
            distance,
            activeDays: activeDays.size,
            spendValues,
            spend,
            income,
            maxDay: maxDay as string | null,
            maxSpend: maxDay ? (spendByDay.get(maxDay) ?? 0) : 0,
        };
    }, [days, moods, trips, txs]);

    const label =
        scope === "month"
            ? `${month.split("-")[0]}년 ${Number(month.split("-")[1])}월`
            : `${formatDay(from).split(" (")[0]} ~ ${formatDay(to).split(" (")[0]}`;
    const avgMood = stats.avg == null ? null : MOODS[Math.min(4, Math.max(0, Math.round(stats.avg) - 1))];

    return (
        <section className="reflect-card">
            <div className="expense-head">
                <h3>요약</h3>
                <div className="seg" role="group" aria-label="요약 기간">
                    <button type="button" className={scope === "week" ? "on" : ""} onClick={() => setScope("week")}>
                        주간
                    </button>
                    <button type="button" className={scope === "month" ? "on" : ""} onClick={() => setScope("month")}>
                        월간
                    </button>
                </div>
            </div>
            <p className="hint">{label}</p>

            {!loaded ? (
                <p className="hint">불러오는 중...</p>
            ) : (
                <>
                    <div className="sum-block">
                        <h4>기분 흐름</h4>
                        {stats.rated === 0 ? (
                            <p className="hint">이 기간에는 기분 기록이 없어요.</p>
                        ) : (
                            <>
                                <div className="daytrip-sum">
                                    <span>
                                        기록 <b>{stats.rated}</b>/{days.length}일
                                    </span>
                                    {avgMood && stats.avg != null && (
                                        <span>
                                            평균 <b>{avgMood.emoji}</b> {stats.avg.toFixed(1)}
                                        </span>
                                    )}
                                </div>
                                <Bars days={days} values={stats.moodValues} kind="mood" />
                                <div className="sum-dist">
                                    {stats.dist.map((d) => (
                                        <span key={d.value} title={d.label}>
                                            {d.emoji} {d.n}
                                        </span>
                                    ))}
                                </div>
                            </>
                        )}
                        {stats.topEmotions.length > 0 && (
                            <div className="emo-tags">
                                <span className="hint">자주 느낀 감정</span>
                                {stats.topEmotions.map(([k, n]) => (
                                    <span key={k}>
                                        {emotionOf(k)?.emoji} {emotionOf(k)?.label} {n}
                                    </span>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="sum-block">
                        <h4>이동</h4>
                        {stats.tripCount === 0 ? (
                            <p className="hint">이 기간에는 발자취 기록이 없어요.</p>
                        ) : (
                            <div className="daytrip-sum">
                                <span>
                                    총 <b>{formatDistance(stats.distance)}</b>
                                </span>
                                <span>
                                    기록 <b>{stats.tripCount}</b>개
                                </span>
                                <span>
                                    활동한 날 <b>{stats.activeDays}</b>일
                                </span>
                            </div>
                        )}
                    </div>

                    <div className="sum-block">
                        <h4>지출</h4>
                        {!ready ? (
                            <p className="hint">가계부를 연결하면 지출도 보여요. 하루 타임라인에서 연결할 수 있어요.</p>
                        ) : stats.spend === 0 && stats.income === 0 ? (
                            <p className="hint">이 기간에는 가계부 거래가 없어요.</p>
                        ) : (
                            <>
                                <div className="daytrip-sum">
                                    <span>
                                        지출 <b>{won(stats.spend)}</b>
                                    </span>
                                    {stats.income > 0 && (
                                        <span>
                                            수입 <b>{won(stats.income)}</b>
                                        </span>
                                    )}
                                    <span>
                                        하루 평균 <b>{won(Math.round(stats.spend / days.length))}</b>
                                    </span>
                                </div>
                                <Bars days={days} values={stats.spendValues} kind="money" />
                                {stats.maxDay && (
                                    <p className="hint">
                                        가장 많이 쓴 날: {formatDay(stats.maxDay)} · {won(stats.maxSpend)}
                                    </p>
                                )}
                            </>
                        )}
                    </div>
                </>
            )}
            {error && <p className="error">{error}</p>}
        </section>
    );
}