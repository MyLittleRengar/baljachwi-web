"use client";

import AccountView from "@/components/AccountView";
import AuthGate from "@/components/AuthGate";

export default function AccountPage() {
    return <AuthGate>{(session) => <AccountView session={session} />}</AuthGate>;
}