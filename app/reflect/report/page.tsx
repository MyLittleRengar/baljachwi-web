"use client";

import AuthGate from "@/components/AuthGate";
import ReportView from "@/components/ReportView";

export default function ReportPage() {
    return <AuthGate>{(session) => <ReportView email={session.user.email ?? ""} />}</AuthGate>;
}