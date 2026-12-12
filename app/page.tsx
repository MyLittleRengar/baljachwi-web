"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import Dashboard from "@/components/Dashboard";
import Login from "@/components/Login";
import { supabase } from "@/lib/supabase";

export default function Home() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <div className="center">불러오는 중...</div>;
  if (!session) return <Login />;
  return <Dashboard email={session.user.email ?? ""} />;
}