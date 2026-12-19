"use client";

type Props = {
    month: string; // "YYYY-MM"
    counts: Record<string, number>;
    extra?: Record<string, number>; // 보조 점(다른 색)
    selectedDay: string | null;
    onMonth: (month: string) => void;
    onDay: (day: string | null) => void;
};

const pad = (n: number) => String(n).padStart(2, "0");

export default function Calendar({ month, counts, extra, selectedDay, onMonth, onDay }: Props) {
    const [y, m] = month.split("-").map(Number);
    const offset = new Date(y, m - 1, 1).getDay(); // 일요일 = 0
    const days = new Date(y, m, 0).getDate();
    const cells: (number | null)[] = [
        ...Array(offset).fill(null),
        ...Array.from({ length: days }, (_, i) => i + 1),
    ];
    while (cells.length % 7 !== 0) cells.push(null);

    function shift(delta: number) {
        const d = new Date(y, m - 1 + delta, 1);
        onMonth(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`);
    }

    return (
        <div className="cal">
            <div className="cal-head">
                <button onClick={() => shift(-1)}>‹</button>
                <strong>
                    {y}년 {m}월
                </strong>
                <button onClick={() => shift(1)}>›</button>
            </div>
            <div className="cal-grid">
                {["일", "월", "화", "수", "목", "금", "토"].map((w) => (
                    <span key={w} className="cal-wd">
                        {w}
                    </span>
                ))}
                {cells.map((d, i) => {
                    if (!d) return <span key={i} />;
                    const key = `${y}-${pad(m)}-${pad(d)}`;
                    const n = counts[key] ?? 0;
                    const x = extra?.[key] ?? 0;
                    const sel = selectedDay === key;
                    return (
                        <button
                            key={i}
                            className={`cal-day${sel ? " sel" : ""}${n > 0 ? " has" : ""}`}
                            onClick={() => onDay(sel ? null : key)}
                        >
                            {d}
                            {(n > 0 || x > 0) && (
                                <span className="cal-dots">
                                    {n > 0 && <i>●</i>}
                                    {x > 0 && <i className="x">●</i>}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}