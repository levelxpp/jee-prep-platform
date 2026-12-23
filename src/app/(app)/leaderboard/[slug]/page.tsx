"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Crown, Medal, Trophy } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useContests } from "@/hooks/useContests";
import { errorMessage, formatShortDuration } from "@/lib/format";
import { StatePill } from "@/components/jg/TestBits";

interface Row { rank: number; username: string; full_name: string; score: number; max_score: number; time_spent_seconds: number; is_me: boolean }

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
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load, contest?.state]);

  if (contests && !contest) return <div className="jg-error" style={{ marginTop: 18 }}>Contest not found.</div>;
  if (error) return <div className="jg-error" style={{ marginTop: 18 }}>{error}</div>;
  if (!contest || !rows) return <div className="jg-skel" style={{ height: 400, marginTop: 18 }} />;

  const me = rows.find((r) => r.is_me);
  const top = rows.slice(0, 3);
  const name = (r: Row) => r.full_name || r.username;

  return (
    <>
      <Link href={`/contests/${contest.slug}`} className="jg-btn jg-btn-quiet jg-btn-sm" style={{ marginTop: 14 }}><ArrowLeft size={14} /> {contest.title}</Link>
      <div className="jg-head" style={{ marginTop: 8 }}>
        <div>
          <h1 className="jg-h1">Leaderboard</h1>
          <div className="jg-sub">{contest.title}. {contest.state === "live" ? "Refreshes every 15 seconds." : `${rows.length} ranked ${rows.length === 1 ? "student" : "students"}.`}</div>
        </div>
        <StatePill c={contest} />
      </div>

      {rows.length === 0 ? (
        <div className="jg-panel"><div className="jg-empty">
          <span className="jg-empty-icon"><Trophy size={22} /></span>
          <h3>No ranked submissions yet</h3><p>Ranks appear as soon as students submit during the live window.</p>
        </div></div>
      ) : (
        <>
          {me && (
            <div className="jg-ok" style={{ marginBottom: 14, background: "var(--mark-soft)", borderColor: "#f5e19a", color: "var(--ink)" }}>
              You are <b>#{me.rank}</b> of {rows.length} with <b>{me.score}/{me.max_score}</b> in {formatShortDuration(me.time_spent_seconds)}.
            </div>
          )}
          {top.length === 3 && (
            <div className="jg-podium">
              {[top[1], top[0], top[2]].map((r) => (
                <div key={r.rank} className={`jg-pod p${r.rank}`}>
                  {r.rank === 1 ? <Crown size={22} color="#c77700" /> : <Medal size={20} color={r.rank === 2 ? "#8a909d" : "#b8693a"} />}
                  <div className="jg-pod-rank">#{r.rank}</div>
                  <div className="jg-pod-name">{name(r)}{r.is_me ? " (you)" : ""}</div>
                  <div className="jg-pod-score">{r.score}/{r.max_score} · {formatShortDuration(r.time_spent_seconds)}</div>
                </div>
              ))}
            </div>
          )}
          <div className="jg-panel" style={{ overflowX: "auto" }}>
            <table className="jg-table">
              <thead><tr><th style={{ width: 80 }}>Rank</th><th>Student</th><th className="r">Score</th><th className="r">Time</th></tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={`${r.rank}-${r.username}`} className={r.is_me ? "me" : ""}>
                    <td style={{ fontWeight: 700 }} className="num">#{r.rank}</td>
                    <td><span style={{ fontWeight: 600 }}>{name(r)}</span> <span style={{ color: "var(--ink-3)" }}>@{r.username}</span>{r.is_me && <span className="jg-pill brand" style={{ marginLeft: 8 }}>You</span>}</td>
                    <td className="r" style={{ fontWeight: 600 }}>{r.score} / {r.max_score}</td>
                    <td className="r" style={{ color: "var(--ink-2)" }}>{formatShortDuration(r.time_spent_seconds)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
