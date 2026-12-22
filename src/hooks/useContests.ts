"use client";

import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { ContestSummary } from "@/lib/types";
import { errorMessage } from "@/lib/format";

export function useContests() {
  const [contests, setContests] = useState<ContestSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    setError(null);
    const { data, error } = await supabaseBrowser().rpc("list_contests");
    if (error) setError(errorMessage(error));
    else setContests(data as ContestSummary[]);
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  return { contests, error, reload: load };
}
