import type { Metadata } from "next";
import { Suspense } from "react";
import SharedView from "@/components/SharedView";
import { activityLabel } from "@/lib/activity";
import { fetchSharePreview } from "@/lib/sharePreview";
import { formatDistance } from "@/lib/stats";

type Props = { params: Promise<{ token: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { token } = await params;
    const robots = { index: false, follow: false };
    const p = await fetchSharePreview(token);
    if (!p) return { title: "발자취 공유", robots };

    const date = new Date(p.started_at).toLocaleDateString("ko-KR", {
        year: "numeric",
        month: "long",
        day: "numeric",
        timeZone: "Asia/Seoul",
    });
    const description = `${activityLabel(p.activity_type)} · ${date} · ${formatDistance(p.distance_m)}`;
    return {
        title: `${p.name} · 발자취`,
        description,
        robots,
        openGraph: { title: p.name, description, type: "website", siteName: "발자취" },
        twitter: { card: "summary_large_image", title: p.name, description },
    };
}

// cacheComponents 사용 중이라 요청마다 달라지는 params는 Suspense 안에서 읽어야 빌드됨
export default function SharedPage({ params }: Props) {
    return (
        <Suspense fallback={null}>
            <SharedContent params={params} />
        </Suspense>
    );
}

async function SharedContent({ params }: Props) {
    const { token } = await params;
    return <SharedView token={token} />;
}