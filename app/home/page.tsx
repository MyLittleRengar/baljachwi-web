"use client";

import AuthGate from "@/components/AuthGate";
import HomeView from "@/components/HomeView";

export default function HomePage() {
    return <AuthGate>{(session) => <HomeView email={session.user.email ?? ""} />}</AuthGate>;
}