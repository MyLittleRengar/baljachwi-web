import type { Metadata } from "next";

export const metadata: Metadata = {
    title: "발자취 공유",
    robots: { index: false, follow: false },
};

export default function SharedLayout({ children }: { children: React.ReactNode }) {
    return children;
}