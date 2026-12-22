"use client";

import { useEffect, useState } from "react";
import type { User } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/client";

export interface Profile {
  id: string;
  username: string;
  full_name: string;
  avatar_url: string | null;
}

export function useSession() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = supabaseBrowser();
    let cancelled = false;

    async function load(u: User | null) {
      if (cancelled) return;
      setUser(u);
      if (!u) {
        setProfile(null);
        setIsAdmin(false);
        setLoading(false);
        return;
      }
      const [{ data: p }, { data: admin }] = await Promise.all([
        supabase.from("profiles").select("id, username, full_name, avatar_url").eq("id", u.id).maybeSingle(),
        supabase.rpc("is_admin"),
      ]);
      if (cancelled) return;
      setProfile(p as Profile | null);
      setIsAdmin(Boolean(admin));
      setLoading(false);
    }

    supabase.auth.getUser().then(({ data }) => load(data.user));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      load(session?.user ?? null);
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  return { user, profile, isAdmin, loading };
}
