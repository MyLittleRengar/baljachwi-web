"use client";

import { toPng } from "html-to-image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { won } from "@/lib/chagok";
import { useChagokReady } from "@/lib/dayData";
import { MOODS, emotionOf, formatDay } from "@/lib/reflections";
import { buildReport, fetchRaw, periodRange, type RawReport, type ReportScope } from "@/lib/report";
import { formatDistance } from "@/lib/stats";

function MoodBars({ series }: { series: { label: string; value: number | null }[] }) {
    return (
        <div className="sum-bars" role="img" aria-label="기분 흐름">
            {series.map((p, i) => (
                <span
                    key={`${p.label}-${i}`}
                    className="sum-col"
                    title={p.value == null ? `${p.label}: 없음` : `${p.label}: ${p.value.toFixed(1)}`}
                >
                    <i className="mood" style={{ height: p.value ? `${Math.max(6, (p.value / 5) * 100)}%` : "0%" }} />
                </span>
            ))}
        </div>
    );
}

export default function ReportView({ email }: { email: string }) {
    const now = new Date();
    const [scope, setScope] = useState<ReportScope>("month");
    const [year, setYear] = useState(now.getFullYear());
    const [month, setMonth] = useState(now.getMonth() + 1);
    const [raw, setRaw] = useState<RawReport | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const ready = useChagokReady();
    const cardRef = useRef<HTMLDivElement>(null);

    const range = useMemo(() => periodRange(scope, year, month), [scope, year, month]);

    useEffect(() => {
        let cancelled = false;
        setRaw(null);
        fetchRaw(range, ready)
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
    }, [range, ready]);

    const report = useMemo(() => (raw ? buildReport(range, raw) : null), [range, raw]);

    // 현재 달·해보다 미래로는 이동하지 않는다
    const atLatest = scope === "month" ? year === now.getFullYear() && month === now.getMonth() + 1 : year === now.getFullYear();

    function move(delta: number) {
        if (scope === "year") return setYear((y) => y + delta);
        const d = new Date(year, month - 1 + delta, 1);
        setYear(d.getFullYear());
        setMonth(d.getMonth() + 1);
    }

    async function saveImage() {
        if (!cardRef.current || !report) return;
        setSaving(true);
        setError(null);
        try {
            const bg = getComputedStyle(document.body).backgroundColor;
            const url = await toPng(cardRef.current, { pixelRatio: 2, backgroundColor: bg, cacheBust: true });
            const a = document.createElement("a");
            a.download = `회고록-${report.label}.png`;
            a.href = url;
            a.click();
        } catch {
            setError("이미지를 만들지 못했어요. 잠시 후 다시 시도해 주세요");
        } finally {
            setSaving(false);
        }
    }

    const avgMood = report?.avgMood == null ? null : MOODS[Math.min(4, Math.max(0, Math.round(report.avgMood) - 1))];
    const hasAny =
        !!report && (report.written > 0 || report.tripCount > 0 || (report.spend?.total ?? 0) > 0 || report.weekly.length > 0);

    return (
        <div className="stats-page">
            <header className="stats-top">
                <Link href="/reflect" className="btn">
                    ← 회고로
                </Link>
                <span className="email">{email}</span>
            </header>

            <div className="rp-controls">
                <div className="seg" role="group" aria-label="리포트 기간">
                    <button type="button" className={scope === "month" ? "on" : ""} onClick={() => setScope("month")}>
                        월간
                    </button>
                    <button type="button" className={scope === "year" ? "on" : ""} onClick={() => setScope("year")}>
                        연간
                    </button>
                </div>
                <div className="seg" role="group" aria-label="기간 이동">
                    <button type="button" onClick={() => move(-1)} aria-label="이전">
                        ‹
                    </button>
                    <span className="seg-label rp-period">{range.label}</span>
                    <button type="button" onClick={() => move(1)} disabled={atLatest} aria-label="다음">
                        ›
                    </button>
                </div>
                <button type="button" className="primary" onClick={saveImage} disabled={!hasAny || saving}>
                    {saving ? "만드는 중..." : "이미지로 저장"}
                </button>
            </div>

            {error && <p className="error">{error}</p>}

            <div className="rp-card" ref={cardRef}>
                <div className="rp-title">
                    <p className="hint">{scope === "month" ? "월간 회고록" : "연간 회고록"}</p>
                    <h2>{range.label}의 기록</h2>
                    {report && report.written > 0 && (
                        <p className="hint">
                            {report.elapsedDays}일 중 {report.written}일 기록
                            {report.longestRun > 1 ? ` · 가장 길게 ${report.longestRun}일 연속` : ""}
                        </p>
                    )}
                </div>

                {!report ? (
                    <p className="hint">불러오는 중...</p>
                ) : !hasAny ? (
                    <div className="reflect-empty">
                        <span>📖</span>
                        <p className="hint">이 기간에는 아직 기록이 없어요.</p>
                    </div>
                ) : (
                    <>
                        <div className="rp-grid">
                            <div className="rp-stat">
                                <span className="hint">평균 기분</span>
                                <b>{avgMood && report.avgMood != null ? `${avgMood.emoji} ${report.avgMood.toFixed(1)}` : "-"}</b>
                            </div>
                            <div className="rp-stat">
                                <span className="hint">기록한 날</span>
                                <b>{report.written}일</b>
                            </div>
                            <div className="rp-stat">
                                <span className="hint">이동 거리</span>
                                <b>{report.tripCount > 0 ? formatDistance(report.distance) : "-"}</b>
                                {report.tripCount > 0 && (
                                    <span className="hint">
                                        기록 {report.tripCount}개 · {report.activeDays}일 활동
                                    </span>
                                )}
                            </div>
                            <div className="rp-stat">
                                <span className="hint">지출</span>
                                <b>{report.spend ? won(report.spend.total) : "-"}</b>
                                <span className="hint">
                                    {report.spend ? `하루 평균 ${won(report.spend.perDay)}` : "가계부 연결 시 표시"}
                                </span>
                            </div>
                        </div>

                        {report.topEmotions.length > 0 && (
                            <div className="rp-section">
                                <h4>가장 많이 느낀 감정</h4>
                                <div className="rp-top">
                                    {report.topEmotions.map(([k, n], i) => (
                                        <div key={k} className="rp-top-item">
                                            <span className="rp-rank">{i + 1}</span>
                                            <span className="big">{emotionOf(k)?.emoji}</span>
                                            <b>{emotionOf(k)?.label}</b>
                                            <span className="hint">{n}번</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        {report.series.some((p) => p.value != null) && (
                            <div className="rp-section">
                                <h4>{scope === "month" ? "하루하루의 기분" : "달마다의 평균 기분"}</h4>
                                <MoodBars series={report.series} />
                                <div className="sum-dist">
                                    {MOODS.map((m, i) => (
                                        <span key={m.value} title={m.label}>
                                            {m.emoji} {report.moodDist[i]}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        )}

                        {(report.best || report.worst) && (
                            <div className="rp-section">
                                {report.best && (
                                    <div className="rp-quote">
                                        <span className="hint">
                                            가장 좋았던 하루 · {formatDay(report.best.day)}
                                        </span>
                                        <p>
                                            {MOODS.find((m) => m.value === report.best?.mood)?.emoji}{" "}
                                            {report.best.body || "(글은 남기지 않았어요)"}
                                        </p>
                                    </div>
                                )}
                                {report.worst && (
                                    <div className="rp-quote soft">
                                        <span className="hint">
                                            가장 힘들었던 하루 · {formatDay(report.worst.day)}
                                        </span>
                                        <p>
                                            {MOODS.find((m) => m.value === report.worst?.mood)?.emoji}{" "}
                                            {report.worst.body || "(글은 남기지 않았어요)"}
                                        </p>
                                    </div>
                                )}
                            </div>
                        )}

                        {report.weekly.length > 0 && (
                            <div className="rp-section">
                                <h4>주간 회고</h4>
                                {(scope === "year" ? report.weekly.slice(-8) : report.weekly).map((w) => (
                                    <div key={w.start} className="rp-quote soft">
                                        <span className="hint">
                                            {formatDay(w.start)} ~ {formatDay(w.end)}
                                        </span>
                                        <p>{w.body}</p>
                                    </div>
                                ))}
                                {scope === "year" && report.weekly.length > 8 && (
                                    <p className="hint">최근 8주만 보여줘요 (전체 {report.weekly.length}주)</p>
                                )}
                            </div>
                        )}

                        {(report.farthest || (report.spend && report.spend.maxDay)) && (
                            <div className="rp-section">
                                <h4>눈에 띄는 날</h4>
                                <ul className="rp-facts">
                                    {report.farthest && (
                                        <li>
                                            🚶 가장 멀리 간 날 <b>{formatDay(report.farthest.day)}</b> ·{" "}
                                            {formatDistance(report.farthest.distance)}
                                        </li>
                                    )}
                                    {report.spend && report.spend.maxDay && (
                                        <li>
                                            💸 가장 많이 쓴 날 <b>{formatDay(report.spend.maxDay)}</b> ·{" "}
                                            {won(report.spend.maxAmount)}
                                        </li>
                                    )}
                                </ul>
                            </div>
                        )}
                    </>
                )}

                <p className="rp-foot">발자취 · 하루 회고</p>
            </div>
        </div>
    );
}
