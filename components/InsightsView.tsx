"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useChagokReady } from "@/lib/dayData";
import { PERIODS, buildInsights, fetchInsightRaw, type InsightRaw } from "@/lib/insights";
import { emotionOf } from "@/lib/reflections";

const fix = (v: number | null) => (v == null ? "-" : v.toFixed(1));

export default function InsightsView({ email }: { email: string }) {
    const [days, setDays] = useState(90);
    const [raw, setRaw] = useState<InsightRaw | null>(null);
    const [error, setError] = useState<string | null>(null);
    const ready = useChagokReady();

    useEffect(() => {
        let cancelled = false;
        setRaw(null);
        fetchInsightRaw(ready)
            .then((r) => {
                if (cancelled) return;
                setRaw(r);
                setError(null);
            })
            .catch((e: Error) => {
                if (!cancelled) setError(e.message);
            });
        return () => {
            cancelled = true;
        };
    }, [ready]);

    const ins = useMemo(() => (raw ? buildInsights(raw, days) : null), [raw, days]);
    const maxWord = ins?.words[0]?.[1] ?? 1;

    return (
        <div className="stats-page">
            <header className="stats-top">
                <Link href="/reflect" className="btn">
                    ← 회고로
                </Link>
                <span className="email">{email}</span>
            </header>

            <div className="rp-controls">
                <h2 className="ins-title">패턴 인사이트</h2>
                <div className="seg" role="group" aria-label="분석 기간">
                    {PERIODS.map((p) => (
                        <button key={p.days} type="button" className={days === p.days ? "on" : ""} onClick={() => setDays(p.days)}>
                            {p.label}
                        </button>
                    ))}
                </div>
            </div>

            {error && <p className="error">{error}</p>}

            {!ins ? (
                <p className="hint">불러오는 중...</p>
            ) : (
                <>
                    <section className="reflect-card">
                        <h3>한눈에 보기</h3>
                        {ins.highlights.length > 0 ? (
                            <ul className="rp-facts">
                                {ins.highlights.map((h) => (
                                    <li key={h}>💡 {h}</li>
                                ))}
                            </ul>
                        ) : (
                            <div className="reflect-empty">
                                <span>🔍</span>
                                <p className="hint">
                                    기분을 기록한 날이 7일 이상 쌓이면 패턴이 보여요. 지금까지 {ins.ratedDays}일 기록했어요.
                                </p>
                            </div>
                        )}
                    </section>

                    <section className="reflect-card">
                        <h3>요일별 평균 기분</h3>
                        <div className="wk">
                            {ins.weekday.map((w) => (
                                <div key={w.label} className="wk-col" title={w.n ? `${w.n}일 기록` : "기록 없음"}>
                                    <span className="hint wk-val">{fix(w.avg)}</span>
                                    <div className="wk-bar-wrap">
                                        <i className={w.best ? "best" : ""} style={{ height: w.avg ? `${(w.avg / 5) * 100}%` : "0%" }} />
                                    </div>
                                    <span className="wk-label">{w.label}</span>
                                </div>
                            ))}
                        </div>
                    </section>

                    <section className="reflect-card">
                        <h3>움직임과 기분</h3>
                        <div className="rp-grid">
                            <div className="rp-stat">
                                <span className="hint">발자취를 남긴 날</span>
                                <b>{fix(ins.movement.movedAvg)}</b>
                                <span className="hint">{ins.movement.movedN}일</span>
                            </div>
                            <div className="rp-stat">
                                <span className="hint">남기지 않은 날</span>
                                <b>{fix(ins.movement.stillAvg)}</b>
                                <span className="hint">{ins.movement.stillN}일</span>
                            </div>
                        </div>
                    </section>

                    <section className="reflect-card">
                        <h3>지출과 기분</h3>
                        {ins.spending ? (
                            <div className="rp-grid">
                                <div className="rp-stat">
                                    <span className="hint">지출이 많은 날</span>
                                    <b>{fix(ins.spending.highAvg)}</b>
                                    <span className="hint">{ins.spending.highN}일</span>
                                </div>
                                <div className="rp-stat">
                                    <span className="hint">지출이 적은 날</span>
                                    <b>{fix(ins.spending.lowAvg)}</b>
                                    <span className="hint">{ins.spending.lowN}일</span>
                                </div>
                            </div>
                        ) : (
                            <p className="hint">
                                {ready
                                    ? "지출 기록이 더 쌓이면 비교해서 보여드려요."
                                    : "가계부를 연결하면 지출이 많은 날과 적은 날의 기분을 비교해요. 회고 화면의 하루 타임라인에서 연결할 수 있어요."}
                            </p>
                        )}
                    </section>

                    <section className="reflect-card">
                        <h3>날씨와 기분</h3>
                        {ins.weatherMood ? (
                            <div className="rp-grid wx-grid">
                                {ins.weatherMood.map((g) => (
                                    <div key={g.group} className="rp-stat">
                                        <span className="hint">
                                            {g.group === "맑음" ? "☀️" : g.group === "흐림" ? "☁️" : "🌧️"} {g.group}인 날
                                        </span>
                                        <b>{fix(g.avg)}</b>
                                        <span className="hint">{g.n}일</span>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="hint">날씨를 불러오지 못했어요. 잠시 후 다시 열어 주세요.</p>
                        )}
                        <p className="hint">
                            최근 발자취의 출발 지점(대략적인 위치)을 기준으로 한 날씨예요. 위치와 날짜만 날씨 서비스(Open-Meteo)에
                            보내요.
                        </p>
                    </section>

                    <section className="reflect-card">
                        <h3>감정별 평균 기분</h3>
                        {ins.emotionMoods.length > 0 ? (
                            <ul className="reflect-list">
                                {ins.emotionMoods.map((e) => (
                                    <li key={e.key} className="emo-row">
                                        <span>
                                            {emotionOf(e.key)?.emoji} {emotionOf(e.key)?.label}
                                        </span>
                                        <span className="hint">{e.n}번</span>
                                        <b>{fix(e.avg)}</b>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="hint">같은 감정을 3번 이상 고르면 이 감정을 느낀 날의 평균 기분이 나와요.</p>
                        )}
                    </section>

                    <section className="reflect-card">
                        <h3>자주 나온 말</h3>
                        {ins.words.length > 0 ? (
                            <div className="word-cloud">
                                {ins.words.map(([w, n]) => (
                                    <span key={w} className="word-chip" style={{ fontSize: `${13 + (n / maxWord) * 9}px` }}>
                                        {w} <em>{n}</em>
                                    </span>
                                ))}
                            </div>
                        ) : (
                            <p className="hint">회고 글이 더 쌓이면 자주 쓴 말을 모아서 보여드려요.</p>
                        )}
                        <p className="hint">간단한 방식으로 뽑은 것이라 완벽하지 않을 수 있어요.</p>
                    </section>

                    <p className="hint ins-note">
                        위 내용은 기록에서 나타난 경향일 뿐, 원인을 뜻하지는 않아요. 기록이 적을수록 우연일 수 있어요.
                    </p>
                </>
            )}
        </div>
    );
}