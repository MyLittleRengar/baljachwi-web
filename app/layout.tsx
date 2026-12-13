import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "발자취",
  description: "내 이동 경로 기록",
};

export const viewport: Viewport = {
  themeColor: "#1E88E5",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}