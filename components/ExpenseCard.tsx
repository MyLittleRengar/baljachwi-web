"use client";

import { useCallback, useEffect, useState } from "react";
import { chagok, chagokConfigured, fetchDayTx, won, type DayTx } from "@/lib/chagok";

type Phase = "checking" | "login" | "mfa" | "ready";

const time = (iso: string) =>
    new Date(iso).toLocaleTimeString("ko-KR", { hour: "2-digit", minute: "2-digit", hour12: false });

export default function ExpenseCard({ day }: { day: string }) {
    const [phase, setPhase] = useState<Phase>("checking");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [txs, setTxs] = useState<DayTx[]>([]);
    const [loaded, setLoaded] = useState(false);

    // 로그인 상태와 2단계 인증 단계를 확인한다
    const checkSession = useCallback(async () => {
        const { data: s } = await chagok.auth.getSession();
        if (!s.session) return setPhase("login");
        const { data: a } = await chagok.auth.mfa.getAuthenticatorAssuranceLevel();
        if (a && a.nextLevel === "aal2" && a.currentLevel !== "aal2") return setPhase("mfa");
        setPhase("ready");
    }, []);

    useEffect(() => {
        if (!chagokConfigured) return;
        void checkSession();
    }, [checkSession]);

    // 연결된 뒤 날짜가 바뀔 때마다 그날 거래를 가져온다
    useEffect(() => {
        if (phase !== "ready") return;
        let cancelled = false;
        setLoaded(false);
        fetchDayTx(day)
            .then((rows) => {
                if (cancelled) return;
                setTxs(rows);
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
    }, [phase, day]);

    async function login() {
        setBusy(true);
        setError(null);
        const { error: e } = await chagok.auth.signInWithPassword({ email, password });
        setBusy(false);
        if (e) return setError("이메일 또는 비밀번호가 맞지 않아요");
        setPassword("");
        await checkSession();
    }

    async function verify() {
        setBusy(true);
        setError(null);
        const { data: f, error: fe } = await chagok.auth.mfa.listFactors();
        const factorId = f?.totp[0]?.id;
        if (fe || !factorId) {
            setBusy(false);
            return setError("인증 수단을 찾지 못했어요");
        }
        const { error: e } = await chagok.auth.mfa.challengeAndVerify({ factorId, code });
        setBusy(false);
        setCode("");
        if (e) return setError("코드가 맞지 않아요. 인증 앱의 최신 6자리를 입력해 주세요");
        await checkSession();
    }

    async function disconnect() {
        await chagok.auth.signOut();
        setTxs([]);
        setError(null);
        setPhase("login");
    }

    if (!chagokConfigured) {
        return (
            <section className="reflect-card">
                <h3>이 날의 지출</h3>
                <p className="hint">가계부 연결 설정(NEXT_PUBLIC_CHAGOK_URL, NEXT_PUBLIC_CHAGOK_ANON_KEY)이 아직 없어요.</p>
            </section>
        );
    }

    const expenses = txs.filter((t) => t.type === "expense");
    const incomes = txs.filter((t) => t.type === "income");
    const expenseSum = expenses.reduce((s, t) => s + t.amount, 0);
    const incomeSum = incomes.reduce((s, t) => s + t.amount, 0);
    const shown = txs.filter((t) => t.type !== "transfer");

    return (
        <section className="reflect-card">
            <div className="expense-head">
                <h3>이 날의 지출</h3>
                {phase === "ready" && (
                    <button type="button" className="link" onClick={disconnect}>
                        연결 해제
                    </button>
                )}
            </div>

            {phase === "checking" && <p className="hint">확인 중...</p>}

            {phase === "login" && (
                <form
                    className="expense-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        void login();
                    }}
                >
                    <p className="hint">가계부 계정으로 한 번 로그인하면 이 기기에서는 계속 연결돼요.</p>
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
                    <button type="submit" className="primary" disabled={busy || !email || !password}>
                        {busy ? "확인 중..." : "가계부 연결"}
                    </button>
                </form>
            )}

            {phase === "mfa" && (
                <form
                    className="expense-form"
                    onSubmit={(e) => {
                        e.preventDefault();
                        void verify();
                    }}
                >
                    <p className="hint">인증 앱에 표시된 6자리 코드를 입력해 주세요.</p>
                    <input
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="000000"
                        value={code}
                        onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                    />
                    <button type="submit" className="primary" disabled={busy || code.length !== 6}>
                        {busy ? "확인 중..." : "확인"}
                    </button>
                    <button type="button" className="link" onClick={disconnect}>
                        다른 계정으로 로그인
                    </button>
                </form>
            )}

            {phase === "ready" &&
                (!loaded ? (
                    <p className="hint">불러오는 중...</p>
                ) : shown.length === 0 ? (
                    <p className="hint">이 날은 거래가 없어요.</p>
                ) : (
                    <>
                        <div className="daytrip-sum">
                            <span>
                                지출 <b>{won(expenseSum)}</b>
                            </span>
                            {incomeSum > 0 && (
                                <span>
                                    수입 <b>{won(incomeSum)}</b>
                                </span>
                            )}
                            <span>
                                <b>{shown.length}</b>건
                            </span>
                        </div>
                        <ul className="daytrip-list">
                            {shown.map((t) => (
                                <li key={t.id} className="daytrip-item">
                                    <span className="expense-emoji">{t.categories?.emoji ?? "·"}</span>
                                    <div className="daytrip-main">
                                        <strong>{t.merchant}</strong>
                                        <span className="hint">
                                            {t.categories?.name ?? "미분류"} · {time(t.occurred_at)}
                                        </span>
                                    </div>
                                    <div className="daytrip-num">
                                        <b className={t.type === "income" ? "expense-in" : undefined}>
                                            {t.type === "income" ? "+" : "-"}
                                            {won(t.amount)}
                                        </b>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    </>
                ))}

            {error && <p className="error">{error}</p>}
        </section>
    );
}