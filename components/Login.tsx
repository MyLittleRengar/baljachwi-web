"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

function Mark({ size = 28 }: { size?: number }) {
    return (
        <svg width={size} height={size} viewBox="0 0 108 108" aria-hidden="true">
            <rect width="108" height="108" rx="26" fill="var(--accent)" />
            <path
                d="M34,74 C34,56 54,60 54,46 C54,36 66,34 74,34"
                fill="none"
                stroke="#fff"
                strokeWidth="9"
                strokeLinecap="round"
            />
            <circle cx="34" cy="74" r="8" fill="#fff" />
            <circle cx="74" cy="34" r="10" fill="#fff" />
        </svg>
    );
}

function GoogleIcon() {
    return (
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
            <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
        </svg>
    );
}

export default function Login() {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function google() {
        setError(null);
        const { error } = await supabase.auth.signInWithOAuth({
            provider: "google",
            options: { redirectTo: window.location.origin },
        });
        if (error) setError(error.message);
    }

    async function emailLogin(e: React.FormEvent) {
        e.preventDefault();
        setLoading(true);
        setError(null);
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) setError(error.message);
        setLoading(false);
    }

    return (
        <div className="auth">
            <main className="auth-card">
                <svg className="auth-route" viewBox="0 0 380 132" aria-hidden="true">
                    <path
                        className="route-draw"
                        pathLength={1}
                        d="M14,112 C14,84 78,96 96,66 C112,38 170,58 214,38 C262,16 318,44 366,18"
                    />
                    <circle className="start-dot" cx="14" cy="112" r="6" />
                    <g className="end-dot">
                        <circle className="ring" cx="366" cy="18" r="10" />
                        <circle className="core" cx="366" cy="18" r="4" />
                    </g>
                </svg>

                <div className="brand">
                    <Mark />
                    발자취
                </div>
                <h1>지나온 길을 지도 위에</h1>
                <p className="sub">앱으로 기록한 이동 경로를 웹에서 돌아보고 공유해요.</p>

                <button className="google" onClick={google}>
                    <GoogleIcon />
                    Google로 계속하기
                </button>

                <div className="or">또는</div>

                <form onSubmit={emailLogin}>
                    <label>
                        이메일
                        <input
                            type="email"
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />
                    </label>
                    <label>
                        비밀번호
                        <input
                            type="password"
                            autoComplete="current-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </label>
                    {error && (
                        <p className="error" role="alert">
                            {error}
                        </p>
                    )}
                    <button className="primary" type="submit" disabled={loading}>
                        {loading ? "로그인 중..." : "이메일로 로그인"}
                    </button>
                </form>
                <p className="hint">계정은 앱에서 만든 것을 그대로 써요.</p>
            </main>
        </div>
    );
}