import Link from "next/link";
import { Clock, FileText, Trophy } from "lucide-react";
import type { ContestSummary } from "@/lib/types";
import { StateBadge } from "./StateBadge";

export function ContestCard({ c }: { c: ContestSummary }) {
  return (
    <Link href={`/contests/${c.slug}`} className="card flex flex-col p-5 transition hover:border-accent/60">
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-semibold uppercase tracking-wider text-muted">{c.exam_icon} {c.exam_name}</span>
        <StateBadge contest={c} />
      </div>
      <h3 className="mt-3 text-lg font-bold">{c.title}</h3>
      <div className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-4 text-xs text-muted">
        <span className="flex items-center gap-1"><FileText size={13} /> {c.question_count} Q · {c.total_marks} marks</span>
        <span className="flex items-center gap-1"><Clock size={13} /> {c.duration_minutes} min</span>
        {c.my_best_score !== null && (
          <span className="flex items-center gap-1 text-accent"><Trophy size={13} /> Best {c.my_best_score}</span>
        )}
      </div>
    </Link>
  );
}
