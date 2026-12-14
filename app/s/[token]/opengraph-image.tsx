import { ImageResponse } from "next/og";
import { fetchSharePreview, projectRoute } from "@/lib/sharePreview";

export const alt = "발자취 경로";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const p = await fetchSharePreview(token);
  const W = 1040;
  const H = 470;
  const { lines, start, end } = projectRoute(p?.route ?? [], W, H, 30);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#1E88E5",
        }}
      >
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {lines.length === 0 && (
            <path
              d="M200,380 C200,260 440,300 440,200 C440,120 600,100 760,100"
              fill="none"
              stroke="#ffffff"
              strokeWidth={14}
              strokeLinecap="round"
            />
          )}
          {lines.map((pts, i) => (
            <polyline
              key={i}
              points={pts}
              fill="none"
              stroke="#ffffff"
              strokeWidth={10}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          {start && <circle cx={start[0]} cy={start[1]} r={14} fill="#ffffff" />}
          {end && <circle cx={end[0]} cy={end[1]} r={20} fill="#ffffff" />}
          {end && <circle cx={end[0]} cy={end[1]} r={8} fill="#1E88E5" />}
        </svg>
      </div>
    ),
    { ...size }
  );
}