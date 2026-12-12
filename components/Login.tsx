"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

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
        <div className="center">
            <div className="login">
                <h1>발자취</h1>
                <button className="primary" onClick={google}>
                    Google로 계속하기
                </button>
                <hr />
                <form onSubmit={emailLogin}>
                    <input
                        type="email"
                        placeholder="이메일"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                    <input
                        type="password"
                        placeholder="비밀번호"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                    <button type="submit" disabled={loading}>
                        {loading ? "처리 중..." : "이메일로 로그인"}
                    </button>
                </form>
                {error && <p className="error">{error}</p>}
                <p className="hint">계정은 앱에서 만든 것을 그대로 써요.</p>
            </div>
        </div>
    );
}