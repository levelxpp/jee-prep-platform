"use client";

import { useEffect, useState } from "react";
import type { ContestSummary } from "@/lib/types";
import { formatDateTime } from "@/lib/format";

export function StatePill({ c }: { c: Pick<ContestSummary, "state" | "start_time"> }) {
  switch (c.state) {
    case "live": return <span className="jg-pill live"><i />Live now</span>;
    case "upcoming": return <span className="jg-pill brand">Starts {formatDateTime(c.start_time)}</span>;
    case "ended": return <span className="jg-pill">Ended · practice mode</span>;
    default: return <span className="jg-pill good">Open anytime</span>;
  }
}

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

export function CountdownBlocks({ to }: { to: string }) {
  const now = useNow();
  const ms = Math.max(0, new Date(to).getTime() - now);
  const parts = [
    [Math.floor(ms / 86400000), "days"],
    [Math.floor((ms % 86400000) / 3600000), "hours"],
    [Math.floor((ms % 3600000) / 60000), "min"],
    [Math.floor((ms % 60000) / 1000), "sec"],
  ] as const;
  return (
    <div className="jg-countdown" aria-label="Time until start">
      {parts.map(([v, l]) => <div key={l}><b>{String(v).padStart(2, "0")}</b><span>{l}</span></div>)}
    </div>
  );
}
