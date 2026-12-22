"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { StatCard } from "@/components/ui";

export function Overview() {
  const [o, setO] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    supabaseBrowser().rpc("admin_overview").then(({ data }) => setO(data as Record<string, number>));
  }, []);
  if (!o) return null;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <StatCard label="Users" value={o.users} />
      <StatCard label="Questions" value={o.questions} />
      <StatCard label="Contests" value={o.contests} />
      <StatCard label="Submitted attempts" value={o.attempts} />
      <StatCard label="Attempts (24 h)" value={o.attempts_today} />
    </div>
  );
}
