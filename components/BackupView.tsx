"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import {
    download,
    fetchAllReflections,
    importRows,
    parseBackup,
    toCsv,
    toJson,
    toMarkdown,
    type ParsedBackup,
} from "@/lib/reflectBackup";
import { dayKey, type Reflection } from "@/lib/reflections";
import { fetchAllWeekly, type WeeklyReflection } from "@/lib/weekly";

type Scope = "all" | "year" | "month";

export default function BackupView({ email, userId }: { email: string; userId: string }) {
    const [all, setAll] = useState<Reflection[] | null>(null);
    const [allWeekly, setAllWeekly] = useState<WeeklyReflection[]>([]);
    const [scope, setScope] = useState<Scope>("all");
    const [error, setError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [preview, setPreview] = useState<ParsedBackup | null>(null);
    const [busy, setBusy] = useState(false);
    const fileRef = useRef<HTMLInputElement>(null);

    function load() {
        setAll(null);
        Promise.all([fetchAllReflections(), fetchAllWeekly()])
            .then(([r, w]) => {
                setAll(r);
                setAllWeekly(w);
                setError(null);
            })
            .catch((e: Error) => setError(e.message));
    }

    useEffect(() => {
        load();
    }, []);

    const today = dayKey(new Date());
    const rows = useMemo(() => {
        if (!all) return [];
        if (scope === "year") return all.filter((r) => r.day.startsWith(today.slice(0, 4)));
        if (scope === "month") return all.filter((r) => r.day.startsWith(today.slice(0, 7)));
        return all;
    }, [all, scope, today]);

    const weeklyRows = useMemo(() => {
        if (scope === "year") return allWeekly.filter((w) => w.week_start.startsWith(today.slice(0, 4)));
        if (scope === "month") return allWeekly.filter((w) => w.week_start.startsWith(today.slice(0, 7)));
        return allWeekly;
    }, [allWeekly, scope, today]);

    const suffix = scope === "all" ? "전체" : scope === "year" ? today.slice(0, 4) : today.slice(0, 7);

    function save(kind: "md" | "csv" | "json") {
        setNotice(null);
        if (kind === "md") download(`회고록-${suffix}.md`, "text/markdown", toMarkdown(rows, today, weeklyRows));
        if (kind === "csv") download(`회고록-${suffix}.csv`, "text/csv", toCsv(rows));
        if (kind === "json") download(`회고록-백업-${suffix}.json`, "application/json", toJson(rows, weeklyRows));
        setNotice(`${rows.length}일치${weeklyRows.length > 0 && kind !== "csv" ? `와 주간 회고 ${weeklyRows.length}주` : ""}를 내려받았어요`);
    }

    async function onFile(file: File | undefined) {
        setError(null);
        setNotice(null);
        setPreview(null);
        if (!file) return;
        try {
            const parsed = parseBackup(await file.text());
            if (parsed.rows.length === 0 && parsed.weekly.length === 0) throw new Error("가져올 회고가 없어요");
            setPreview(parsed);
        } catch (e) {
            setError(
                e instanceof SyntaxError
                    ? "백업 파일을 읽지 못했어요. 이 앱에서 내보낸 JSON 파일인지 확인해 주세요"
                    : (e as Error).message,
            );
        }
    }

    async function runImport() {
        if (!preview) return;
        const weeklyText = preview.weekly.length > 0 ? `와 주간 회고 ${preview.weekly.length}주` : "";
        if (!window.confirm(`${preview.rows.length}일치${weeklyText}를 가져올까요?\n같은 날짜(주)의 기존 회고는 가져온 내용으로 바뀌어요.`)) return;
        setBusy(true);
        setError(null);
        try {
            await importRows(userId, preview.rows, preview.weekly);
            setNotice(`${preview.rows.length}일치${preview.weekly.length > 0 ? `와 주간 회고 ${preview.weekly.length}주` : ""}를 가져왔어요`);
            setPreview(null);
            if (fileRef.current) fileRef.current.value = "";
            load();
        } catch (e) {
            setError((e as Error).message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <div className="stats-page">
            <header className="stats-top">
                <Link href="/reflect" className="btn">
                    ← 회고로
                </Link>
                <span className="email">{email}</span>
            </header>

            <h2 className="ins-title">회고 내보내기·백업</h2>
            {error && <p className="error">{error}</p>}
            {notice && <p className="hint">{notice}</p>}

            <section className="reflect-card">
                <h3>내보내기</h3>
                <p className="hint">
                    {all ? `지금까지 ${all.length}일의 회고와 주간 회고 ${allWeekly.length}주가 있어요.` : "불러오는 중..."}
                    {all && all.length > 0 ? ` (${all[0].day} ~ ${all[all.length - 1].day})` : ""}
                </p>
                <div className="seg" role="group" aria-label="내보낼 범위">
                    <button type="button" className={scope === "all" ? "on" : ""} onClick={() => setScope("all")}>
                        전체
                    </button>
                    <button type="button" className={scope === "year" ? "on" : ""} onClick={() => setScope("year")}>
                        올해
                    </button>
                    <button type="button" className={scope === "month" ? "on" : ""} onClick={() => setScope("month")}>
                        이번 달
                    </button>
                </div>
                <p className="hint">
                    선택한 범위 {rows.length}일 · 주간 회고 {weeklyRows.length}주 (CSV에는 하루 회고만 들어가요)
                </p>
                <div className="backup-actions">
                    <button type="button" onClick={() => save("md")} disabled={rows.length === 0}>
                        마크다운 (.md)
                    </button>
                    <button type="button" onClick={() => save("csv")} disabled={rows.length === 0}>
                        엑셀용 (.csv)
                    </button>
                    <button type="button" className="primary" onClick={() => save("json")} disabled={rows.length === 0}>
                        백업 (.json)
                    </button>
                </div>
                <p className="hint">
                    마크다운은 읽기·보관용, CSV는 엑셀에서 열어 볼 수 있고, JSON은 나중에 다시 가져올 수 있는 백업 파일이에요.
                </p>
            </section>

            <section className="reflect-card">
                <h3>백업 파일 가져오기</h3>
                <p className="hint">
                    위에서 내려받은 JSON 백업 파일을 다시 불러와요. 같은 날짜의 회고는 가져온 내용으로 바뀌고, 없는 날짜는 새로
                    추가돼요. 다른 회고는 지워지지 않아요.
                </p>
                <input
                    ref={fileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={(e) => void onFile(e.target.files?.[0])}
                />
                {preview && (
                    <div className="backup-preview">
                        <p>
                            <b>{preview.rows.length}일치</b>
                            {preview.weekly.length > 0 ? `와 주간 회고 ${preview.weekly.length}주` : ""}를 가져올 수 있어요
                            {preview.skipped > 0 ? ` (형식이 맞지 않아 ${preview.skipped}건은 건너뛰어요)` : ""}.
                        </p>
                        <p className="hint">
                            {preview.rows.length > 0
                                ? `${preview.rows[0].day} ~ ${preview.rows[preview.rows.length - 1].day}`
                                : "주간 회고만 들어 있는 파일이에요"}
                        </p>
                        <button type="button" className="primary" onClick={runImport} disabled={busy}>
                            {busy ? "가져오는 중..." : "가져오기"}
                        </button>
                    </div>
                )}
            </section>
        </div>
    );
}
