"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Trip } from "@/lib/types";

const DAY = 86_400_000;
const EXPIRY = [
    { label: "무제한", days: 0 },
    { label: "1일 뒤", days: 1 },
    { label: "7일 뒤", days: 7 },
    { label: "30일 뒤", days: 30 },
];
const PRIVACY = [0, 100, 200, 500, 1000];
const privacyLabel = (m: number) => (m === 0 ? "끔" : m >= 1000 ? `${m / 1000}km` : `${m}m`);
const fmt = (ms: number) =>
    new Date(ms).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" });

export default function SharePanel({ trip, onChanged }: { trip: Trip; onChanged: () => void }) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<string | null>(null);
    const [privacy, setPrivacy] = useState(trip.share_privacy_m ?? 0); // 새 링크를 만들 때 쓸 값
    const [newExpiryDays, setNewExpiryDays] = useState(0);
    const [newStop, setNewStop] = useState(false);

    useEffect(() => {
        setPrivacy(trip.share_privacy_m ?? 0);
        setNewStop(false);
        setMsg(null);
    }, [trip.id, trip.share_privacy_m]);

    const url = trip.share_token ? `${window.location.origin}/s/${trip.share_token}` : null;
    const expiresAt = trip.share_expires_at ?? 0;
    const expired = expiresAt > 0 && expiresAt <= Date.now();

    async function call(p: {
        enable: boolean;
        regenerate?: boolean;
        expires?: number | null; // null이면 유지, 0이면 만료 없음
        privacy?: number | null; // null이면 유지
        stopOnEnd?: boolean | null;
    }) {
        setBusy(true);
        setMsg(null);
        const { error } = await supabase.rpc("set_share", {
            p_trip_id: trip.id,
            p_enable: p.enable,
            p_regenerate: p.regenerate ?? false,
            p_expires_at: p.expires ?? null,
            p_privacy_m: p.privacy ?? null,
            p_stop_on_end: p.stopOnEnd ?? null,
        });
        if (error) setMsg(error.message);
        else onChanged();
        setBusy(false);
    }

    const expiresFor = (days: number) => (days === 0 ? 0 : Date.now() + days * DAY);

    async function copy() {
        if (!url) return;
        await navigator.clipboard.writeText(url);
        setMsg("링크를 복사했어요");
    }

    return (
        <div className="share">
            <button onClick={() => setOpen(!open)}>{trip.share_token ? "공유 중" : "공유"}</button>
            {open && (
                <div className="share-panel">
                    {url ? (
                        <>
                            <input readOnly value={url} onFocus={(e) => e.currentTarget.select()} />
                            <div className="row">
                                <button onClick={copy}>복사</button>
                                <button disabled={busy} onClick={() => call({ enable: false })}>
                                    공유 중지
                                </button>
                                <button
                                    disabled={busy}
                                    onClick={() => {
                                        if (window.confirm("새 링크를 만들면 이전 링크는 열리지 않고 조회수도 0으로 돌아가요.")) {
                                            call({ enable: true, regenerate: true });
                                        }
                                    }}
                                >
                                    새 링크
                                </button>
                            </div>

                            <p className="hint">
                                조회 {trip.share_view_count ?? 0}회
                                {(trip.share_last_viewed_at ?? 0) > 0 && ` · 마지막 ${fmt(trip.share_last_viewed_at!)}`}
                            </p>

                            <div className="field">
                                <label>
                                    만료: {expiresAt === 0 ? "없음" : expired ? `만료됨 (${fmt(expiresAt)})` : fmt(expiresAt)}
                                </label>
                                <select
                                    disabled={busy}
                                    value=""
                                    onChange={(e) => {
                                        if (e.target.value === "") return;
                                        call({ enable: true, expires: expiresFor(Number(e.target.value)) });
                                    }}
                                >
                                    <option value="">만료 변경...</option>
                                    {EXPIRY.map((o) => (
                                        <option key={o.days} value={o.days}>
                                            {o.label}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="field">
                                <label>프라이버시 구역 (시작·끝 주변 숨김)</label>
                                <select
                                    disabled={busy}
                                    value={trip.share_privacy_m ?? 0}
                                    onChange={(e) => call({ enable: true, privacy: Number(e.target.value) })}
                                >
                                    {PRIVACY.map((m) => (
                                        <option key={m} value={m}>
                                            {privacyLabel(m)}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="field">
                                <label className="check">
                                    <input
                                        type="checkbox"
                                        checked={trip.share_stop_on_end ?? false}
                                        disabled={busy}
                                        onChange={(e) => call({ enable: true, stopOnEnd: e.target.checked })}
                                    />
                                    기록이 끝나면 공유 중지
                                </label>
                            </div>
                        </>
                    ) : (
                        <>
                            <p className="hint">
                                링크를 만들면 링크를 아는 누구나 이 기록의 경로와 마커 메모를 볼 수 있어요. 집이나 직장이
                                시작·끝점이라면 프라이버시 구역을 켜세요.
                            </p>
                            <div className="field">
                                <label>만료</label>
                                <select value={newExpiryDays} onChange={(e) => setNewExpiryDays(Number(e.target.value))}>
                                    {EXPIRY.map((o) => (
                                        <option key={o.days} value={o.days}>
                                            {o.label}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <div className="field">
                                <label className="check">
                                    <input
                                        type="checkbox"
                                        checked={newStop}
                                        disabled={busy}
                                        onChange={(e) => setNewStop(e.target.checked)}
                                    />
                                    기록이 끝나면 공유 중지
                                </label>
                                {trip.ended_at == null && (
                                    <p className="hint">기록 중이라서 이 링크를 연 사람이 내 현재 위치를 실시간으로 볼 수 있어요.</p>
                                )}
                                <label>프라이버시 구역 (시작·끝 주변 숨김)</label>
                                <select value={privacy} onChange={(e) => setPrivacy(Number(e.target.value))}>
                                    {PRIVACY.map((m) => (
                                        <option key={m} value={m}>
                                            {privacyLabel(m)}
                                        </option>
                                    ))}
                                </select>
                            </div>
                            <button
                                className="primary"
                                disabled={busy}
                                onClick={() => call({ enable: true, expires: expiresFor(newExpiryDays), privacy, stopOnEnd: newStop })}
                            >
                                {busy ? "처리 중..." : "공유 링크 만들기"}
                            </button>
                        </>
                    )}
                    {msg && <p className="hint">{msg}</p>}
                </div>
            )}
        </div>
    );
}