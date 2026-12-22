"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { ContestSummary } from "@/lib/types";

let pending: Promise<ContestSummary[]> | null = null;

/** Contests for the landing page, fetched once and shared by every section. */
export function useContests() {
  const [contests, setContests] = useState<ContestSummary[] | null>(null);
  useEffect(() => {
    pending ??= Promise.resolve(supabaseBrowser().rpc("list_contests")).then(
      ({ data }) => (data as ContestSummary[]) ?? [],
      () => [],
    );
    let alive = true;
    pending.then((c) => alive && setContests(c));
    return () => {
      alive = false;
    };
  }, []);
  return contests;
}
