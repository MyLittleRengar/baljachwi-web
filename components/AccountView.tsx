"use client";

import Link from "next/link";
import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import StorageSection from "@/components/StorageSection";

export default function AccountView({ session }: { session: Session }) {
    const email = session.user.email ?? "";
    const providers = (session.user.app_metadata?.providers as string[] | undefined) ?? [];
    const providerText =
        providers.map((p) => (p === "google" ? "Google" : p === "email" ? "이메일" : p)).join(", ") || "-";

    const [pw, setPw] = useState("");
    const [pw2, setPw2] = useState("");
    const [pwMsg, setPwMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const [pwBusy, setPwBusy] = useState(false);

    const [wipeText, setWipeText] = useState("");
    const [wipeMsg, setWipeMsg] = useState<{ ok: boolean; text: string } | null>(null);
    const [wipeBusy, setWipeBusy] = useState(false);

    const [delText, setDelText] = useState("");
    const [delMsg, setDelMsg] = useState<string | null>(null);
    const [delBusy, setDelBusy] = useState(false);

    async function changePassword(e: React.FormEvent) {
        e.preventDefault();
        setPwMsg(null);
        if (pw.length < 6) return setPwMsg({ ok: false, text: "비밀번호는 6자 이상이어야 해요." });
        if (pw !== pw2) return setPwMsg({ ok: false, text: "두 비밀번호가 달라요." });
        setPwBusy(true);
        const { error } = await supabase.auth.updateUser({ password: pw });
        setPwBusy(false);
        if (error) return setPwMsg({ ok: false, text: error.message });
        setPw("");
        setPw2("");
        setPwMsg({ ok: true, text: "비밀번호를 바꿨어요." });
    }

    async function wipeData() {
        setWipeMsg(null);
        setWipeBusy(true);
        const trips = await supabase.from("trips").delete().gte("started_at", 0).select("id");
        const daily = trips.error
            ? null
            : await supabase.from("daily_reflections").delete().gte("day", "0001-01-01").select("id");
        const weekly =
            !daily || daily.error
                ? null
                : await supabase.from("weekly_reflections").delete().gte("week_start", "0001-01-01").select("id");
        setWipeBusy(false);
        const error = trips.error ?? daily?.error ?? weekly?.error;
        if (error) {
            const done = trips.error ? "" : daily?.error ? "이동 기록은 삭제했지만 " : "이동 기록과 하루 회고는 삭제했지만 ";
            return setWipeMsg({ ok: false, text: `${done}삭제를 끝내지 못했어요. 다시 시도해 주세요. (${error.message})` });
        }
        setWipeText("");
        setWipeMsg({
            ok: true,
            text: `이동 기록 ${trips.data?.length ?? 0}개, 하루 회고 ${daily?.data?.length ?? 0}개, 주간 회고 ${weekly?.data?.length ?? 0}개를 삭제했어요. 앱 기기에는 기록과 회고가 남아 있을 수 있어요. 앱의 설정에서 로그아웃하면 기기에서도 지워져요.`,
        });
    }

    async function deleteAccount() {
        setDelMsg(null);
        setDelBusy(true);
        const { error } = await supabase.rpc("delete_my_account");
        if (error) {
            setDelBusy(false);
            return setDelMsg(error.message);
        }
        await supabase.auth.signOut();
        window.location.href = "/";
    }

    return (
        <div className="page">
            <header className="stats-top">
                <Link href="/" className="btn">
                    ← 지도로
                </Link>
                <button onClick={() => supabase.auth.signOut()}>로그아웃</button>
            </header>

            <section>
                <h3>계정</h3>
                <div>
                    <div>{email || "-"}</div>
                    <p className="hint">로그인 방식: {providerText}</p>
                </div>
            </section>

            <StorageSection />

            <section>
                <h3>비밀번호 변경</h3>
                <form onSubmit={changePassword}>
                    <input
                        type="password"
                        placeholder="새 비밀번호 (6자 이상)"
                        autoComplete="new-password"
                        value={pw}
                        onChange={(e) => setPw(e.target.value)}
                    />
                    <input
                        type="password"
                        placeholder="새 비밀번호 확인"
                        autoComplete="new-password"
                        value={pw2}
                        onChange={(e) => setPw2(e.target.value)}
                    />
                    <button className="primary" type="submit" disabled={pwBusy || !pw}>
                        {pwBusy ? "변경 중..." : "비밀번호 변경"}
                    </button>
                </form>
                {pwMsg && <p className={pwMsg.ok ? "hint" : "error"}>{pwMsg.text}</p>}
                {providers.includes("google") && !providers.includes("email") && (
                    <p className="hint">Google로만 로그인하던 계정이라면, 여기서 비밀번호를 정하면 이메일로도 로그인할 수 있어요.</p>
                )}
            </section>

            <section className="danger-zone">
                <h3>내 데이터 전체 삭제</h3>
                <p className="hint">
                    모든 이동 기록, 경로, 마커, 공유 링크와 하루·주간 회고가 삭제돼요. 계정은 그대로 남아요. 되돌릴 수 없어요. 계속하려면 아래에
                    &quot;삭제&quot;를 입력하세요.
                </p>
                <form onSubmit={(e) => e.preventDefault()}>
                    <input value={wipeText} onChange={(e) => setWipeText(e.target.value)} placeholder="삭제" />
                    <button className="danger" disabled={wipeBusy || wipeText !== "삭제"} onClick={wipeData}>
                        {wipeBusy ? "삭제 중..." : "내 데이터 전체 삭제"}
                    </button>
                </form>
                {wipeMsg && <p className={wipeMsg.ok ? "hint" : "error"}>{wipeMsg.text}</p>}
            </section>

            <section className="danger-zone">
                <h3>계정 삭제</h3>
                <p className="hint">
                    계정과 모든 데이터가 삭제되고 되돌릴 수 없어요. <b>신규 가입을 막아 둔 상태라면 같은 계정을 다시 만들 수 없어요.</b>{" "}
                    계속하려면 이메일 주소({email})를 입력하세요.
                </p>
                <form onSubmit={(e) => e.preventDefault()}>
                    <input value={delText} onChange={(e) => setDelText(e.target.value)} placeholder={email} />
                    <button className="danger" disabled={delBusy || !email || delText !== email} onClick={deleteAccount}>
                        {delBusy ? "삭제 중..." : "계정 삭제"}
                    </button>
                </form>
                {delMsg && <p className="error">{delMsg}</p>}
            </section>
        </div>
    );
}