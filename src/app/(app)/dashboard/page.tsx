"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Bar, BarChart, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowRight, BookOpen, Flame, Sparkles, Target } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useSession } from "@/hooks/useSession";
import { useContests } from "@/hooks/useContests";
import type { Dashboard } from "@/lib/types";
import { errorMessage, formatDate, subjectColor } from "@/lib/format";
import { ErrorBox, Spinner, StatCard } from "@/components/ui";
import { Heatmap } from "@/components/Heatmap";
import { ContestCard } from "@/components/ContestCard";

const LEAGUE_COLOR: Record<string, string> = { Bronze: "#cd7f32", Silver: "#cbd5e1", Gold: "#f59e0b", Platinum: "#67e8f9", Diamond: "#a78bfa" };

export default function DashboardPage() {
  const { profile } = useSession();
  const { contests } = useContests();
  const [d, setD] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabaseBrowser().rpc("my_dashboard").then(({ data, error }) => (error ? setError(errorMessage(error)) : setD(data as Dashboard)));
  }, []);

  if (error) return <ErrorBox message={error} />;
  if (!d) return <Spinner />;
  const inProgress = d.recent.filter((r) => r.status === "in_progress" && new Date(r.deadline_at) > new Date());
  const featured = (contests ?? []).filter((c) => c.state === "live" || c.state === "upcoming" || c.state === "open").slice(0, 3);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-black">Hi {profile?.full_name?.split(" ")[0] || profile?.username || "there"} 👋</h1>
        <p className="mt-1 text-muted">Here is how your preparation is going.</p>
      </div>

      {inProgress.map((r) => (
        <Link key={r.id} href={`/attempt/${r.id}`} className="card flex items-center gap-4 border-amber-600/50 p-5 hover:border-accent">
          <Sparkles className="text-accent" />
          <div className="flex-1"><p className="font-semibold">Resume: {r.title}</p><p className="text-xs text-muted">Your timer is still running.</p></div>
          <ArrowRight />
        </Link>
      ))}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">League</p>
          <p className="mt-2 text-3xl font-black" style={{ color: LEAGUE_COLOR[d.league] }}>{d.league}</p>
          <div className="mt-3 h-1.5 rounded bg-panel-2"><div className="h-1.5 rounded" style={{ width: `${d.league_progress}%`, background: LEAGUE_COLOR[d.league] }} /></div>
          <p className="mt-1 text-xs text-muted">{d.xp} XP</p>
        </div>
        <StatCard label="Streak" value={<span className="flex items-center gap-2"><Flame className="text-orange-400" /> {d.streak} day{d.streak === 1 ? "" : "s"}</span>} hint="Answer at least one question a day" />
        <StatCard label="Tests taken" value={d.tests_taken} hint={`${d.questions_attempted} questions attempted`} />
        <StatCard label="Accuracy" value={d.accuracy !== null ? `${d.accuracy}%` : "-"} hint="Across all submitted tests" />
      </div>

      <section className="card p-6">
        <h2 className="mb-4 font-bold">Activity</h2>
        <Heatmap data={d.heatmap} />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="font-bold">Accuracy by subject</h2>
          {d.subjects.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Take a test to see your subject-wise accuracy.</p>
          ) : (
            <div className="mt-4 h-56">
              <ResponsiveContainer>
                <BarChart data={d.subjects}>
                  <XAxis dataKey="subject" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} unit="%" domain={[0, 100]} />
                  <Tooltip contentStyle={{ background: "#0e1528", border: "1px solid #222c47", borderRadius: 8 }} cursor={{ fill: "#141d35" }} />
                  <Bar dataKey="accuracy" name="Accuracy %" radius={[6, 6, 0, 0]}>
                    {d.subjects.map((s) => <Cell key={s.subject} fill={subjectColor(s.subject)} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
        <section className="card p-6">
          <div className="flex items-center gap-2"><Target size={18} className="text-accent" /><h2 className="font-bold">Weakest chapters</h2></div>
          {d.weak_chapters.length === 0 ? (
            <p className="mt-4 text-sm text-muted">Nothing yet. Your weak spots appear after your first test.</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {d.weak_chapters.map((w) => (
                <li key={w.subject + w.chapter} className="flex items-center gap-3 text-sm">
                  <span className="h-2 w-2 rounded-full" style={{ background: subjectColor(w.subject) }} />
                  <span className="flex-1">{w.chapter} <span className="text-muted">· {w.subject}</span></span>
                  <span className="font-mono">{w.accuracy ?? 0}%</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/practice" className="btn btn-ghost mt-5"><BookOpen size={16} /> Practise these</Link>
        </section>
      </div>

      {featured.length > 0 && (
        <section>
          <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">Tests for you</h2><Link href="/contests" className="text-sm text-accent">All tests</Link></div>
          <div className="grid gap-4 md:grid-cols-3">{featured.map((c) => <ContestCard key={c.id} c={c} />)}</div>
        </section>
      )}

      <section className="card p-6">
        <div className="mb-4 flex items-center justify-between"><h2 className="font-bold">Recent attempts</h2><Link href="/history" className="text-sm text-accent">See all</Link></div>
        {d.recent.length === 0 ? <p className="text-sm text-muted">No attempts yet.</p> : (
          <ul className="divide-y divide-line">
            {d.recent.slice(0, 5).map((r) => (
              <li key={r.id}>
                <Link href={r.status === "submitted" ? `/results/${r.id}` : `/attempt/${r.id}`} className="flex items-center gap-3 py-3 text-sm hover:text-accent">
                  <span className="flex-1 font-medium">{r.title}</span>
                  <span className="text-xs text-muted">{formatDate(r.started_at)}</span>
                  <span className="w-24 text-right font-mono">{r.status === "submitted" ? `${r.score} / ${r.max_score}` : "in progress"}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
