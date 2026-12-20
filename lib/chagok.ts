import { createClient } from "@supabase/supabase-js";

// 가계부(Chagok)는 별도 Supabase 프로젝트라서 클라이언트와 로그인 세션을 따로 둔다.
export const chagok = createClient(
    process.env.NEXT_PUBLIC_CHAGOK_URL ?? "https://invalid.local",
    process.env.NEXT_PUBLIC_CHAGOK_ANON_KEY ?? "invalid",
    { auth: { storageKey: "chagok-auth", persistSession: true, autoRefreshToken: true } },
);

export const chagokConfigured = Boolean(process.env.NEXT_PUBLIC_CHAGOK_URL && process.env.NEXT_PUBLIC_CHAGOK_ANON_KEY);

export type DayTx = {
    id: string;
    amount: number;
    type: "expense" | "income" | "transfer";
    merchant: string;
    occurred_at: string;
    memo: string | null;
    categories: { name: string; emoji: string | null } | null;
};

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 해당 날짜(브라우저 시간 기준)의 가계부 거래를 시간순으로 가져온다 */
export async function fetchDayTx(day: string): Promise<DayTx[]> {
    const [y, m, d] = day.split("-").map(Number);
    const start = new Date(y, m - 1, d).toISOString();
    const end = new Date(y, m - 1, d + 1).toISOString();
    const { data, error } = await chagok
        .from("transactions")
        .select("id,amount,type,merchant,occurred_at,memo,categories(name,emoji)")
        .is("deleted_at", null)
        .gte("occurred_at", start)
        .lt("occurred_at", end)
        .order("occurred_at", { ascending: true });
    if (error) throw new Error(error.message);
    return data as unknown as DayTx[];
}


export type RangeTx = Pick<DayTx, "amount" | "type" | "occurred_at">;

/** 기간 안의 거래(금액·종류·시각만). 시작 포함, 끝 미포함 */
export async function fetchTxBetween(startIso: string, endIso: string): Promise<RangeTx[]> {
    const { data, error } = await chagok
        .from("transactions")
        .select("amount,type,occurred_at")
        .is("deleted_at", null)
        .gte("occurred_at", startIso)
        .lt("occurred_at", endIso);
    if (error) throw new Error(error.message);
    return data as RangeTx[];
}

/** 기간 안의 모든 거래. 한 번에 1000건 제한이 있어서 나눠서 가져온다 */
export async function fetchTxAll(startIso: string, endIso: string): Promise<RangeTx[]> {
    const pageSize = 1000;
    const out: RangeTx[] = [];
    for (let from = 0; ; from += pageSize) {
        const { data, error } = await chagok
            .from("transactions")
            .select("amount,type,occurred_at")
            .is("deleted_at", null)
            .gte("occurred_at", startIso)
            .lt("occurred_at", endIso)
            .order("occurred_at", { ascending: true })
            .range(from, from + pageSize - 1);
        if (error) throw new Error(error.message);
        out.push(...(data as RangeTx[]));
        if (!data || data.length < pageSize) break;
    }
    return out;
}