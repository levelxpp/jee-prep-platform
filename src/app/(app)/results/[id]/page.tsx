"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { Bot, Clock, Lock, RotateCcw, Target, Trophy } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Review, ReviewQuestion } from "@/lib/types";
import { errorMessage, formatShortDuration, subjectColor } from "@/lib/format";
import { ErrorBox, Spinner, StatCard } from "@/components/ui";
import { QuestionReview } from "@/components/results/QuestionReview";
import { AiInsights } from "@/components/results/AiInsights";

type Outcome = "correct" | "partial" | "incorrect" | "unattempted";
function outcomeOf(q: ReviewQuestion): Outcome {
  if (q.is_correct === true) return "correct";
  if (q.is_correct === null) return "unattempted";
  return (q.marks ?? 0) > 0 ? "partial" : "incorrect";
}
const OUTCOME_COLOR: Record<Outcome, string> = { correct: "#22c55e", partial: "#eab308", incorrect: "#ef4444", unattempted: "#475569" };

function groupBy(questions: ReviewQuestion[], key: (q: ReviewQuestion) => string) {
  const m = new Map<string, { name: string; total: number; attempted: number; correct: number; score: number; max: number; time: number }>();
  for (const q of questions) {
    const k = key(q) || "Other";
    const g = m.get(k) ?? { name: k, total: 0, attempted: 0, correct: 0, score: 0, max: 0, time: 0 };
    g.total++;
    if (q.is_correct !== null) g.attempted++;
    if (q.is_correct) g.correct++;
    g.score += Number(q.marks ?? 0);
    g.max += Number(q.positive_marks);
    g.time += q.time_spent_seconds;
    m.set(k, g);
  }
  return [...m.values()].map((g) => ({ ...g, accuracy: g.attempted ? Math.round((100 * g.correct) / g.attempted) : 0 }));
}

const tooltipStyle = { background: "#0e1528", border: "1px solid #222c47", borderRadius: 8, color: "#e5e7eb" };

export default function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Outcome | "all" | "marked">("all");
  const [subject, setSubject] = useState<string>("all");

  useEffect(() => {
    supabaseBrowser().rpc("get_attempt_review", { p_attempt: id }).then(({ data, error }) => {
      if (error) setError(errorMessage(error));
      else setReview(data as Review);
    });
  }, [id]);

  const qs = useMemo(() => review?.questions ?? [], [review]);
  const bySubject = useMemo(() => groupBy(qs, (q) => q.subject), [qs]);
  const byDifficulty = useMemo(() => groupBy(qs, (q) => q.difficulty).sort((a, b) => ["easy", "medium", "hard"].indexOf(a.name) - ["easy", "medium", "hard"].indexOf(b.name)), [qs]);
  const byChapter = useMemo(() => groupBy(qs, (q) => `${q.subject} · ${q.chapter}`).sort((a, b) => a.accuracy - b.accuracy || b.total - a.total), [qs]);
  const timeData = useMemo(() => qs.map((q) => ({ name: q.index, seconds: q.time_spent_seconds, outcome: outcomeOf(q) })), [qs]);

  if (error) return <ErrorBox message={error} />;
  if (!review) return <Spinner label="Scoring your answers..." />;
  const a = review.attempt;
  const attempted = a.correct + a.partial + a.incorrect;
  const accuracy = attempted ? Math.round((100 * a.correct) / attempted) : 0;
  const shown = qs.filter((q) => (subject === "all" || q.subject === subject) &&
    (filter === "all" || (filter === "marked" ? q.marked : outcomeOf(q) === filter)));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted">{a.is_ranked ? "Ranked attempt" : a.practice_test_id ? "Practice test" : "Practice attempt"}</p>
          <h1 className="text-3xl font-black">{a.title}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {a.contest_id && (
            <Link href="/contests" className="btn btn-ghost"><RotateCcw size={16} /> Take another test</Link>
          )}
          {a.is_ranked && <Link href="/contests" className="btn btn-ghost"><Trophy size={16} /> Leaderboards</Link>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Score" value={<>{a.score}<span className="text-lg text-muted"> / {a.max_score}</span></>} accent="#f59e0b"
          hint={`${a.correct} correct · ${a.partial} partial · ${a.incorrect} wrong · ${a.unattempted} skipped`} />
        <StatCard label="Accuracy" value={`${accuracy}%`} hint={`${attempted} of ${qs.length} attempted`} />
        <StatCard label="Time taken" value={formatShortDuration(a.time_spent_seconds)} hint={`${formatShortDuration(a.time_spent_seconds / Math.max(qs.length, 1))} per question`} />
        {a.is_ranked ? (
          <StatCard label="Rank" value={`#${a.rank}`} hint={`of ${a.ranked_participants} · percentile ${a.percentile ?? "-"}`} />
        ) : (
          <StatCard label="Mode" value="Practice" hint="Not counted on the leaderboard" />
        )}
      </div>

      {a.solutions_locked && (
        <div className="card flex items-center gap-3 border-amber-600/40 p-4 text-sm text-amber-100">
          <Lock size={18} /> The contest is still live, so answer keys and solutions unlock when it ends. Your score is final.
        </div>
      )}

      <AiInsights attemptId={a.id} />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <h2 className="font-bold">Subject-wise</h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase text-muted">
                <tr><th className="py-2">Subject</th><th>Score</th><th>Correct</th><th>Accuracy</th><th>Time</th></tr>
              </thead>
              <tbody>
                {bySubject.map((g) => (
                  <tr key={g.name} className="border-t border-line/60">
                    <td className="py-2.5 font-semibold" style={{ color: subjectColor(g.name) }}>{g.name}</td>
                    <td className="font-mono">{g.score} / {g.max}</td>
                    <td>{g.correct} / {g.total}</td>
                    <td>{g.accuracy}%</td>
                    <td className="text-muted">{formatShortDuration(g.time)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-6 h-56">
            <ResponsiveContainer>
              <BarChart data={bySubject}>
                <CartesianGrid stroke="#222c47" vertical={false} />
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#141d35" }} />
                <Bar dataKey="score" name="Score" radius={[6, 6, 0, 0]}>
                  {bySubject.map((g) => <Cell key={g.name} fill={subjectColor(g.name)} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="card p-6">
          <h2 className="font-bold">{bySubject.length >= 3 ? "Accuracy radar" : "Difficulty-wise"}</h2>
          <div className="mt-4 h-64">
            <ResponsiveContainer>
              {bySubject.length >= 3 ? (
                <RadarChart data={bySubject}>
                  <PolarGrid stroke="#222c47" />
                  <PolarAngleAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <Radar dataKey="accuracy" name="Accuracy %" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.35} />
                  <Tooltip contentStyle={tooltipStyle} />
                </RadarChart>
              ) : (
                <BarChart data={byDifficulty}>
                  <XAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                  <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="accuracy" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center text-sm">
            {byDifficulty.map((g) => (
              <div key={g.name} className="rounded-lg bg-panel-2 p-3">
                <p className="text-xs uppercase text-muted">{g.name}</p>
                <p className="mt-1 font-bold">{g.correct}/{g.total}</p>
                <p className="text-xs text-muted">{g.accuracy}% accuracy</p>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="card p-6">
        <div className="flex items-center gap-2"><Clock size={18} className="text-accent" /><h2 className="font-bold">Time per question</h2></div>
        <p className="mt-1 text-xs text-muted">Bars show seconds spent; colour shows the result.</p>
        <div className="mt-4 h-56">
          <ResponsiveContainer>
            <BarChart data={timeData}>
              <CartesianGrid stroke="#222c47" vertical={false} />
              <XAxis dataKey="name" stroke="#94a3b8" fontSize={10} interval={0} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}s`, "Time"]} labelFormatter={(l) => `Question ${l}`} />
              <Bar dataKey="seconds" radius={[3, 3, 0, 0]}>
                {timeData.map((d) => <Cell key={d.name} fill={OUTCOME_COLOR[d.outcome]} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card p-6">
        <div className="flex items-center gap-2"><Target size={18} className="text-accent" /><h2 className="font-bold">Chapter-wise (weakest first)</h2></div>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-muted">
              <tr><th className="py-2">Chapter</th><th>Questions</th><th>Correct</th><th>Marks</th><th>Accuracy</th></tr>
            </thead>
            <tbody>
              {byChapter.map((g) => (
                <tr key={g.name} className="border-t border-line/60">
                  <td className="py-2">{g.name}</td>
                  <td>{g.total}</td>
                  <td>{g.correct}</td>
                  <td className="font-mono">{g.score} / {g.max}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 rounded bg-panel-2"><div className="h-1.5 rounded bg-accent" style={{ width: `${g.accuracy}%` }} /></div>
                      {g.attempted ? `${g.accuracy}%` : "-"}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <h2 className="mr-auto text-xl font-black">Question review</h2>
          <select className="input !w-auto" value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option value="all">All subjects</option>
            {bySubject.map((g) => <option key={g.name}>{g.name}</option>)}
          </select>
          {(["all", "correct", "partial", "incorrect", "unattempted", "marked"] as const).map((f) => (
            <button key={f} onClick={() => setFilter(f)} className={`chip capitalize ${filter === f ? "!border-accent !text-accent" : ""}`}>{f}</button>
          ))}
        </div>
        <div className="space-y-4">
          {shown.map((q) => <QuestionReview key={q.id} q={q} outcome={outcomeOf(q)} locked={a.solutions_locked} />)}
          {shown.length === 0 && <p className="text-sm text-muted">No questions match this filter.</p>}
        </div>
      </section>

      <p className="flex items-center gap-2 text-xs text-muted"><Bot size={14} /> Tip: retake weak chapters from the Practice page.</p>
    </div>
  );
}
