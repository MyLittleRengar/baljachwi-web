"use client";

import { useCallback, useEffect, useState } from "react";
import { chagok, chagokConfigured, fetchDayTx, type DayTx } from "./chagok";
import { fetchDayTrips, type DayTrip } from "./dayTrips";

/** 그날의 발자취 기록 */
export function useDayTrips(day: string) {
    const [trips, setTrips] = useState<DayTrip[]>([]);
    const [loaded, setLoaded] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let cancelled = false;
        setLoaded(false);
        fetchDayTrips(day)
            .then((rows) => {
                if (cancelled) return;
                setTrips(rows);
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
    }, [day]);

    return { trips, loaded, error };
}

export type ChagokPhase = "off" | "checking" | "login" | "mfa" | "ready";

/** 가계부 연결 상태(로그인·2단계 인증)와 그날의 거래 */
export function useChagokDay(day: string) {
    const [phase, setPhase] = useState<ChagokPhase>(chagokConfigured ? "checking" : "off");
    const [txs, setTxs] = useState<DayTx[]>([]);
    const [loaded, setLoaded] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);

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

    async function login(email: string, password: string) {
        setBusy(true);
        setError(null);
        const { error: e } = await chagok.auth.signInWithPassword({ email, password });
        setBusy(false);
        if (e) return setError("이메일 또는 비밀번호가 맞지 않아요");
        await checkSession();
    }

    async function verify(code: string) {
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
        if (e) return setError("코드가 맞지 않아요. 인증 앱의 최신 6자리를 입력해 주세요");
        await checkSession();
    }

    async function disconnect() {
        await chagok.auth.signOut();
        setTxs([]);
        setError(null);
        setPhase("login");
    }

    return { phase, txs, loaded, busy, error, login, verify, disconnect };
}


/** 가계부가 연결되어 거래를 읽을 수 있는 상태인지(로그인 + 2단계 인증 완료) */
export function useChagokReady() {
    const [ready, setReady] = useState(false);

    useEffect(() => {
        if (!chagokConfigured) return;
        let cancelled = false;
        const check = async () => {
            const { data: s } = await chagok.auth.getSession();
            if (!s.session) {
                if (!cancelled) setReady(false);
                return;
            }
            const { data: a } = await chagok.auth.mfa.getAuthenticatorAssuranceLevel();
            const needMfa = !!a && a.nextLevel === "aal2" && a.currentLevel !== "aal2";
            if (!cancelled) setReady(!needMfa);
        };
        void check();
        const { data: sub } = chagok.auth.onAuthStateChange(() => {
            setTimeout(() => void check(), 0);
        });
        return () => {
            cancelled = true;
            sub.subscription.unsubscribe();
        };
    }, []);

    return ready;
}