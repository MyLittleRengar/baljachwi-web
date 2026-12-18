"use client";

import AuthGate from "@/components/AuthGate";
import ReflectView from "@/components/ReflectView";

export default function ReflectPage() {
    return (
        <AuthGate>{(session) => <ReflectView email={session.user.email ?? ""} userId={session.user.id} />}</AuthGate>
    );
}