"use client";

import AuthGate from "@/components/AuthGate";
import BackupView from "@/components/BackupView";

export default function BackupPage() {
    return <AuthGate>{(session) => <BackupView email={session.user.email ?? ""} userId={session.user.id} />}</AuthGate>;
}