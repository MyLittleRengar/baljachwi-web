"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type Row = { id: string; name: string; started_at: number; deleted_at: number };

const DAY = 86_400_000;
const KEEP_DAYS = 30;

export default function TrashPanel({
    onClose,
    onChanged,
}: {
    onClose: () => void;
    onChanged: () => void;
}) {
    const [rows, setRows] = useState<Row[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [loaded, setLoaded] = useState(false);

    const load = useCallback(async () => {
        // 30일이 지난 기록은 영구 삭제
        await supabase
            .from("trips")
            .delete()
            .gt("deleted_at", 0)
            .lt("deleted_at", Date.now() - KEEP_DAYS * DAY);
        const { data, error } = await supabase
            .from("trips")
            .select("id,name,started_at,deleted_at")
            .gt("deleted_at", 0)
            .order("deleted_at", { ascending: false });
        if (error) setError(error.message);
        else setRows(data as Row[]);
        setLoaded(true);
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    async function restore(id: string) {
        const { error } = await supabase.from("trips").update({ deleted_at: 0 }).eq("id", id);
        if (error) return setError(error.message);
        await load();
        onChanged();
    }

    async function remove(r: Row) {
        if (!window.confirm(`'${r.name}'을(를) 영구 삭제할까요?\n되돌릴 수 없어요.`)) return;
        const { error } = await supabase.from("trips").delete().eq("id", r.id);
        if (error) return setError(error.message);
        load();
    }

    async function empty() {
        if (!window.confirm(`휴지통의 기록 ${rows.length}개를 모두 영구 삭제할까요?\n되돌릴 수 없어요.`)) return;
        const { error } = await supabase.from("trips").delete().gt("deleted_at", 0);
        if (error) return setError(error.message);
        load();
    }

    const daysLeft = (r: Row) =>
        Math.max(0, Math.ceil((r.deleted_at + KEEP_DAYS * DAY - Date.now()) / DAY));

    return (
        <div className="trash">
            <div className="marker-head">
                <strong>휴지통</strong>
                <span className="row">
                    <button className="link" disabled={rows.length === 0} onClick={empty}>
                        비우기
                    </button>
                    <button className="link" onClick={onClose}>
                        닫기
                    </button>
                </span>
            </div>
            {error && <p className="error">{error}</p>}
            {loaded && rows.length === 0 && <p className="hint">휴지통이 비어 있어요.</p>}
            <ul className="trips">
                {rows.map((r) => (
                    <li key={r.id}>
                        <div className="name-row">
                            <span className="name">{r.name}</span>
                            <span className="row">
                                <button className="link" onClick={() => restore(r.id)}>
                                    복원
                                </button>
                                <button className="link" onClick={() => remove(r)}>
                                    영구 삭제
                                </button>
                            </span>
                        </div>
                        <div className="meta">{daysLeft(r)}일 뒤에 영구 삭제돼요</div>
                    </li>
                ))}
            </ul>
        </div>
    );
}