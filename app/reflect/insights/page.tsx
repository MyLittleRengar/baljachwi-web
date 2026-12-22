"use client";

import AuthGate from "@/components/AuthGate";
import InsightsView from "@/components/InsightsView";

export default function InsightsPage() {
    return <AuthGate>{(session) => <InsightsView email={session.user.email ?? ""} />}</AuthGate>;
}