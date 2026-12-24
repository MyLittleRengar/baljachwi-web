"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ACTIVITY_COLORS, activityLabel } from "@/lib/activity";
import { won } from "@/lib/chagok";
import { useChagokDay, useDayTrips } from "@/lib/dayData";
import { MOODS, emotionOf, type Reflection } from "@/lib/reflections";
import { formatDistance, formatElapsed } from "@/lib/stats";
import { useDayWeather, weatherInfo } from "@/lib/weather";

const clock = (ms: number) =>
    new Date(ms).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

type Item =
    | { kind: "trip"; at: number; key: string; trip: ReturnType<typeof useDayTrips>["trips"][number] }
    | { kind: "tx"; at: number; key: string; tx: ReturnType<typeof useChagokDay>["txs"][number] };

export default function DayTimeline({ day, reflection }: { day: string; reflection: Reflection | null }) {
    const { trips, loaded: tripsLoaded, error: tripsError } = useDayTrips(day);
    const ck = useChagokDay(day);
    const weather = useDayWeather(day, tripsLoaded ? (trips[0]?.id ?? null) : undefined);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [code, setCode] = useState("");

    const items = useMemo<Item[]>(() => {
        const list: Item[] = trips.map((trip) => ({ kind: "trip", at: trip.started_at, key: `t${trip.id}`, trip }));
        ck.txs
            .filter((t) => t.type !== "transfer")
            .forEach((tx) => list.push({ kind: "tx", at: Date.parse(tx.occurred_at), key: `x${tx.id}`, tx }));
        return list.sort((a, b) => a.at - b.at);
    }, [trips, ck.txs]);

    const doneTrips = trips.filter((t) => t.ended_at != null);
    const totalDistance = doneTrips.reduce((s, t) => s + t.distance_m, 0);
    const expenseSum = ck.txs.filter((t) => t.type === "expense").reduce((s, t) => s + t.amount, 0);
    const mood = MOODS.find((m) => m.value === reflection?.mood);
    const loading = !tripsLoaded || (ck.phase === "ready" && !ck.loaded);

    return (
        <section className="reflect-card">
            <h3>하루 타임라인</h3>

            <div className="tl-reflect">
                {reflection && (reflection.body || mood || reflection.emotions.length > 0) ? (
                    <>
                        <span className="tl-mood">{mood?.emoji ?? "📝"}</span>
                        <div className="tl-reflect-main">
                            <p>{reflection.body || mood?.label || "감정만 기록"}</p>
                            {reflection.emotions.length > 0 && (
                                <div className="emo-tags">
                                    {reflection.emotions.map((k) => (
                                        <span key={k}>
                                            {emotionOf(k)?.emoji} {emotionOf(k)?.label}
                                        </span>
                                    ))}
                                </div>
                            )}
                        </div>
                    </>
                ) : (
                    <p className="hint">아직 이 날의 회고가 없어요.</p>
                )}
            </div>

            {weather && (
                <div className="tl-weather">
                    <span>
                        {weatherInfo(weather.code).emoji} {weatherInfo(weather.code).label}
                    </span>
                    {weather.tmax != null && weather.tmin != null && (
                        <span>
                            {Math.round(weather.tmin)}° ~ {Math.round(weather.tmax)}°
                        </span>
                    )}
                    {weather.rain != null && weather.rain > 0 && <span>강수 {weather.rain.toFixed(1)}mm</span>}
                </div>
            )}

            <div className="daytrip-sum">
                <span>
                    기록 <b>{trips.length}</b>개
                </span>
                {doneTrips.length > 0 && (
                    <span>
                        총 <b>{formatDistance(totalDistance)}</b>
                    </span>
                )}
                {ck.phase === "ready" && ck.loaded && (
                    <span>
                        지출 <b>{won(expenseSum)}</b>
                    </span>
                )}
            </div>

            {loading ? (
                <p className="hint">불러오는 중...</p>
            ) : items.length === 0 ? (
                <p className="hint">이 날은 발자취나 지출 기록이 없어요.</p>
            ) : (
                <ul className="tl-list">
                    {items.map((it) => (
                        <li key={it.key} className="tl-item">
                            <span className="tl-time">{clock(it.at)}</span>
                            {it.kind === "trip" ? (
                                <>
                                    <i
                                        className="tl-dot"
                                        style={{ background: ACTIVITY_COLORS[it.trip.activity_type] ?? ACTIVITY_COLORS.other }}
                                    />
                                    <div className="tl-body">
                                        <strong>{it.trip.name}</strong>
                                        <span className="hint">
                                            {activityLabel(it.trip.activity_type)}
                                            {it.trip.ended_at != null
                                                ? ` · ${clock(it.trip.started_at)}–${clock(it.trip.ended_at)} · ${formatElapsed(
                                                    it.trip.ended_at - it.trip.started_at,
                                                )}`
                                                : " · 기록 중"}
                                            {" · "}
                                            <Link href={`/?trip=${it.trip.id}`} className="tl-map">
                                                지도에서 보기
                                            </Link>
                                        </span>
                                    </div>
                                    <b className="tl-num">{formatDistance(it.trip.distance_m)}</b>
                                </>
                            ) : (
                                <>
                                    <span className="tl-emoji">{it.tx.categories?.emoji ?? "·"}</span>
                                    <div className="tl-body">
                                        <strong>{it.tx.merchant}</strong>
                                        <span className="hint">{it.tx.categories?.name ?? "미분류"}</span>
                                    </div>
                                    <b className={`tl-num${it.tx.type === "income" ? " expense-in" : ""}`}>
                                        {it.tx.type === "income" ? "+" : "-"}
                                        {won(it.tx.amount)}
                                    </b>
                                </>
                            )}
                        </li>
                    ))}
                </ul>
            )}

            {(tripsError || ck.error) && <p className="error">{tripsError ?? ck.error}</p>}

            {ck.phase === "login" && (
                <form
                    className="expense-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        void ck.login(email, password).then(() => setPassword(""));
                    }}
                >
                    <p className="hint">가계부를 연결하면 지출도 함께 보여요. 한 번 로그인하면 이 기기에서는 유지돼요.</p>
                    <input
                        type="email"
                        autoComplete="email"
                        placeholder="가계부 이메일"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                    <input
                        type="password"
                        autoComplete="current-password"
                        placeholder="가계부 비밀번호"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                    <button type="submit" className="primary" disabled={ck.busy || !email || !password}>
                        {ck.busy ? "확인 중..." : "가계부 연결"}
                    </button>
                </form>
            )}

            {ck.phase === "mfa" && (
                <form
                    className="expense-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        void ck.verify(code).then(() => setCode(""));
                    }}
                >
                    <p className="hint">가계부 인증 앱에 표시된 6자리 코드를 입력해 주세요.</p>
                    <input
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="000000"
                        value={code}
                        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    />
                    <button type="submit" className="primary" disabled={ck.busy || code.length !== 6}>
                        {ck.busy ? "확인 중..." : "확인"}
                    </button>
                    <button type="button" className="link" onClick={ck.disconnect}>
                        다른 계정으로 로그인
                    </button>
                </form>
            )}

            {ck.phase === "ready" && (
                <button type="button" className="link tl-disconnect" onClick={ck.disconnect}>
                    가계부 연결 해제
                </button>
            )}
        </section>
    );
}