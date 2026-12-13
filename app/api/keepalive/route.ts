import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

// Vercel Cron이 하루 한 번 호출해서 Supabase 프로젝트가 일시정지되지 않게 함
export async function GET(req: Request) {
    const secret = process.env.CRON_SECRET;
    if (secret && req.headers.get("authorization") !== `Bearer ${secret}`) {
        return new NextResponse("unauthorized", { status: 401 });
    }

    const res = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/get_shared_trip`, {
        method: "POST",
        headers: {
            apikey: process.env.NEXT_PUBLIC_SUPABASE_KEY!,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({ p_token: "keepalive-ping" }),
        cache: "no-store",
    });
    return NextResponse.json({ ok: res.ok, status: res.status });
}