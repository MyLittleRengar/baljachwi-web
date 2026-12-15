import { ImageResponse } from "next/og";

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
    const { size } = await params;
    const n = Math.min(1024, Math.max(48, parseInt(size, 10) || 192));
    return new ImageResponse(
        (
            <div style={{ width: "100%", height: "100%", display: "flex", background: "#1E88E5" }}>
                <svg width={n} height={n} viewBox="0 0 108 108">
                    <path
                        d="M34,74 C34,56 54,60 54,46 C54,36 66,34 74,34"
                        fill="none"
                        stroke="#ffffff"
                        strokeWidth={9}
                        strokeLinecap="round"
                    />
                    <circle cx="34" cy="74" r="8" fill="#ffffff" />
                    <circle cx="74" cy="34" r="10" fill="#ffffff" />
                </svg>
            </div>
        ),
        { width: n, height: n }
    );
}