import type { ContestSummary } from "@/lib/types";
import { formatDateTime } from "@/lib/format";

export function StateBadge({ contest }: { contest: Pick<ContestSummary, "state" | "start_time" | "end_time"> }) {
  switch (contest.state) {
    case "live":
      return <span className="chip !border-red-500/50 !text-red-300"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-400" /> Live</span>;
    case "upcoming":
      return <span className="chip !border-sky-500/50 !text-sky-300">Starts {formatDateTime(contest.start_time)}</span>;
    case "ended":
      return <span className="chip">Ended · practice mode</span>;
    default:
      return <span className="chip !border-emerald-500/50 !text-emerald-300">Open anytime</span>;
  }
}
