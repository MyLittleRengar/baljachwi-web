"use client";

import AuthGate from "@/components/AuthGate";
import ExploreView from "@/components/ExploreView";

export default function ExplorePage() {
    return <AuthGate>{(session) => <ExploreView email={session.user.email ?? ""} />}</AuthGate>;
}