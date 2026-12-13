"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import type { Trip } from "@/lib/types";

export default function SharePanel({ trip, onChanged }: { trip: Trip; onChanged: () => void }) {
    const [open, setOpen] = useState(false);
    const [busy, setBusy] = useState(false);
    const [msg, setMsg] = useState<string | null>(null);

    const url = trip.share_token ? `${window.location.origin}/s/${trip.share_token}` : null;

    async function setShare(enable: boolean) {
        setBusy(true);
        setMsg(null);
        const { error } = await supabase.rpc("set_share_token", {
            p_trip_id: trip.id,
            p_enable: enable,
        });
        if (error) setMsg(error.message);
        else onChanged();
        setBusy(false);
    }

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
                                <button disabled={busy} onClick={() => setShare(false)}>
                                    공유 중지
                                </button>
                                <button disabled={busy} onClick={() => setShare(true)}>
                                    새 링크
                                </button>
                            </div>
                        </>
                    ) : (
                        <>
                            <p className="hint">
                                링크를 만들면 링크를 아는 누구나 이 기록의 경로와 마커 메모를 볼 수 있어요.
                            </p>
                            <button className="primary" disabled={busy} onClick={() => setShare(true)}>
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