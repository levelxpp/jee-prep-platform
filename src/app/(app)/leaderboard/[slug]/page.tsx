"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useContests } from "@/hooks/useContests";
import { EmptyState, ErrorBox, PageTitle, Spinner } from "@/components/ui";
import { StateBadge } from "@/components/StateBadge";
import { errorMessage, formatShortDuration } from "@/lib/format";

interface Row {
  rank: number;
  username: string;
  full_name: string;
  score: number;
  max_score: number;
  time_spent_seconds: number;
  is_me: boolean;
}

export default function LeaderboardPage() {
  const { slug } = useParams<{ slug: string }>();
  const { contests } = useContests();
  const contest = contests?.find((c) => c.slug === slug);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!contest) return;
    const { data, error } = await supabaseBrowser().rpc("contest_leaderboard", { p_contest: contest.id, p_limit: 200 });
    if (error) setError(errorMessage(error));
    else setRows(data as Row[]);
  }, [contest]);

  useEffect(() => {
    load();
    if (contest?.state !== "live") return;
    const t = setInterval(load, 15000); // live contests refresh every 15 s
    return () => clearInterval(t);
  }, [load, contest?.state]);

  if (contests && !contest) return <ErrorBox message="Contest not found." />;
  if (error) return <ErrorBox message={error} onRetry={load} />;
  if (!contest || !rows) return <Spinner />;

  return (
    <>
      <PageTitle title="Leaderboard" subtitle={contest.title} action={<StateBadge contest={contest} />} />
      {rows.length === 0 ? (
        <EmptyState title="No ranked submissions yet" text="Ranks appear as soon as participants submit during the live window." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
              <tr><th className="p-4">Rank</th><th className="p-4">Student</th><th className="p-4 text-right">Score</th><th className="p-4 text-right">Time</th></tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i} className={`border-b border-line/60 ${r.is_me ? "bg-amber-500/10" : ""}`}>
                  <td className="p-4 font-bold">{r.rank <= 3 ? ["🥇", "🥈", "🥉"][r.rank - 1] : r.rank}</td>
                  <td className="p-4"><span className="font-semibold">{r.username}</span>{r.is_me && <span className="ml-2 text-xs text-accent">(you)</span>}</td>
                  <td className="p-4 text-right font-mono">{r.score} / {r.max_score}</td>
                  <td className="p-4 text-right text-muted">{formatShortDuration(r.time_spent_seconds)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
