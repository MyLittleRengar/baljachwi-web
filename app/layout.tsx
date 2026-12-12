import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "발자취",
  description: "내 이동 경로 기록",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}