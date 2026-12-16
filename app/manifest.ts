import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
    return {
        name: "발자취",
        short_name: "발자취",
        description: "내 이동 경로 기록",
        start_url: "/home",
        display: "standalone",
        background_color: "#F6F6F7",
        theme_color: "#1E88E5",
        lang: "ko",
        icons: [
            { src: "/icons/192", sizes: "192x192", type: "image/png" },
            { src: "/icons/512", sizes: "512x512", type: "image/png" },
            { src: "/icons/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
    };
}