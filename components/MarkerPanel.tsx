"use client";

import { useState } from "react";
import type { Marker } from "@/lib/types";

function MarkerForm({
    title: initialTitle = "",
    memo: initialMemo = "",
    onSubmit,
    onCancel,
}: {
    title?: string;
    memo?: string;
    onSubmit: (title: string, memo: string) => void;
    onCancel: () => void;
}) {
    const [title, setTitle] = useState(initialTitle);
    const [memo, setMemo] = useState(initialMemo);
    return (
        <div className="marker-form">
            <input placeholder="제목" value={title} maxLength={50} onChange={(e) => setTitle(e.target.value)} />
            <input placeholder="메모" value={memo} onChange={(e) => setMemo(e.target.value)} />
            <div className="row">
                <button className="primary" onClick={() => onSubmit(title.trim(), memo.trim())}>
                    저장
                </button>
                <button onClick={onCancel}>취소</button>
            </div>
        </div>
    );
}

type Props = {
    markers: Marker[];
    addMode: boolean;
    draft: { lat: number; lng: number } | null;
    editingId: string | null;
    onToggleAdd: () => void;
    onAdd: (title: string, memo: string) => void;
    onCancelDraft: () => void;
    onEdit: (id: string | null) => void;
    onSave: (id: string, title: string, memo: string) => void;
    onDelete: (id: string) => void;
};

export default function MarkerPanel(p: Props) {
    return (
        <section className="marker-panel">
            <div className="marker-head">
                <strong>마커 ({p.markers.length})</strong>
                <button onClick={p.onToggleAdd}>{p.addMode ? "취소" : "마커 추가"}</button>
            </div>

            {p.addMode && !p.draft && <p className="hint">지도에서 마커를 놓을 곳을 클릭하세요.</p>}
            {p.draft && <MarkerForm onSubmit={p.onAdd} onCancel={p.onCancelDraft} />}

            {p.markers.length === 0 && !p.addMode && <p className="hint">마커가 없어요.</p>}
            {p.markers.map((m) =>
                p.editingId === m.id ? (
                    <MarkerForm
                        key={m.id}
                        title={m.title}
                        memo={m.memo}
                        onSubmit={(title, memo) => p.onSave(m.id, title, memo)}
                        onCancel={() => p.onEdit(null)}
                    />
                ) : (
                    <div key={m.id} className="marker-row">
                        <div>
                            <div className="name">{m.title || "마커"}</div>
                            {m.memo && <div className="meta">{m.memo}</div>}
                        </div>
                        <div className="row">
                            <button className="link" onClick={() => p.onEdit(m.id)}>
                                수정
                            </button>
                            <button className="link" onClick={() => p.onDelete(m.id)}>
                                삭제
                            </button>
                        </div>
                    </div>
                )
            )}
        </section>
    );
}