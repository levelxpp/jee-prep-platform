"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  Bar, BarChart, CartesianGrid, Cell, PolarAngleAxis, PolarGrid, Radar, RadarChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from "recharts";
import { ArrowLeft, BarChart3, CheckCircle, Clock, Gauge, Layers, Lightbulb, Lock, MinusCircle, PieChart, RotateCcw, Sparkles, Star, Target, TrendingDown, TrendingUp, Trophy, XCircle, Zap } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Review, ReviewQuestion } from "@/lib/types";
import { errorMessage, formatShortDuration, subjectColor } from "@/lib/format";
import { ErrorBox, Spinner } from "@/components/ui";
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

const tooltipStyle = { backgroundColor: "#1e293b", border: "1px solid #334155", borderRadius: 8, color: "#fff" };
const card = "glass-panel rounded-3xl border border-white/10 p-6";
const h2 = "text-lg font-black uppercase tracking-tighter text-white";

function badgeFor(acc: number) {
  if (acc >= 80) return { text: "Outstanding", cls: "bg-green-500/10 text-green-400" };
  if (acc >= 60) return { text: "Strong", cls: "bg-blue-500/10 text-blue-400" };
  if (acc >= 40) return { text: "Improving", cls: "bg-amber-500/10 text-amber-400" };
  return { text: "Keep pushing", cls: "bg-red-500/10 text-red-400" };
}

export default function ResultsPage() {
  const { id } = useParams<{ id: string }>();
  const [review, setReview] = useState<Review | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Outcome | "all" | "marked">("all");
  const [subject, setSubject] = useState<string>("all");
  const [tab, setTab] = useState<"performance" | "solutions">("performance");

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
  const bySection = useMemo(() => groupBy(qs, (q) => q.section ?? q.subject), [qs]);
  const timeData = useMemo(() => qs.map((q) => ({ name: q.index, seconds: q.time_spent_seconds, outcome: outcomeOf(q) })), [qs]);

  if (error) return <ErrorBox message={error} />;
  if (!review) return <Spinner label="Scoring your answers..." />;
  const a = review.attempt;
  const attempted = a.correct + a.partial + a.incorrect;
  const accuracy = attempted ? Math.round((100 * a.correct) / attempted) : 0;
  const shown = qs.filter((q) => (subject === "all" || q.subject === subject) &&
    (filter === "all" || (filter === "marked" ? q.marked : outcomeOf(q) === filter)));
  const badge = badgeFor(accuracy);
  const ratio = a.max_score ? a.score / a.max_score : 0;
  const strong = byChapter.filter((g) => g.attempted && g.accuracy >= 60).sort((x, y) => y.accuracy - x.accuracy);
  const weak = byChapter.filter((g) => !g.attempted || g.accuracy < 60);
  const markedCorrect = qs.filter((q) => q.marked && q.is_correct).length;
  const markedWrong = qs.filter((q) => q.marked && q.is_correct === false).length;

  const STATS = [
    { label: "Answered & Correct", value: a.correct, icon: CheckCircle, color: "text-green-500", border: "border-green-500/20", sub: `Marked for review: ${markedCorrect}` },
    { label: "Answered & Incorrect", value: a.incorrect, icon: XCircle, color: "text-red-500", border: "border-red-500/20", sub: `Marked for review: ${markedWrong}` },
    { label: "Partially Correct", value: a.partial, icon: PieChart, color: "text-yellow-400", border: "border-yellow-500/20", sub: "JEE Advanced partial marking" },
    { label: "Not Attempted", value: a.unattempted, icon: MinusCircle, color: "text-slate-300", border: "border-white/10", sub: `${qs.length} questions in total` },
  ];

  return (
    <div className="-mx-6 -my-8">
      {/* Header */}
      <div className="glass-panel border-b border-white/5 px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link href="/history" className="flex items-center gap-2 px-5 py-3 rounded-xl glass-panel border border-white/10 hover:border-amber-500/50 transition-all group">
            <ArrowLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
            <span className="text-xs font-bold uppercase tracking-widest">Back</span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl flex items-center justify-center rotate-3 shadow-xl border border-amber-500/20 bg-amber-500">
              <Zap size={24} className="text-white fill-white -rotate-3" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-white uppercase">ULTIMATE ANALYSIS</h1>
              <p className="text-xs text-slate-400 font-medium">{a.title}</p>
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-4 py-2 rounded-lg glass-panel border border-white/5">
            <Clock size={16} className="text-amber-500" />
            <span className="text-sm font-bold text-white">{formatShortDuration(a.time_spent_seconds)}</span>
            <span className="text-xs text-slate-400">Total Time</span>
          </div>
          {a.is_ranked && (
            <div className="flex items-center gap-2 px-4 py-2 rounded-lg glass-panel border border-white/5">
              <Trophy size={16} className="text-amber-500" />
              <span className="text-sm font-bold text-white">{a.ranked_participants ?? "-"}</span>
              <span className="text-xs text-slate-400">Players</span>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-white/5 glass-panel px-6 py-3 flex gap-2">
        {([["performance", "Performance", BarChart3], ["solutions", "Solutions", Lightbulb]] as const).map(([k, label, Icon]) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`px-6 py-3 rounded-xl font-bold text-sm uppercase tracking-widest transition-all flex items-center gap-2 ${
              tab === k ? "bg-amber-500 text-[#050818] shadow-lg" : "text-slate-400 hover:text-white hover:bg-white/5"
            }`}
          >
            <Icon size={18} /> {label}
          </button>
        ))}
      </div>

      <div className="max-w-[1600px] mx-auto space-y-6 p-6 pb-20">
        {a.solutions_locked && (
          <div className="glass-panel rounded-2xl border border-amber-500/30 flex items-center gap-3 p-4 text-sm text-amber-100">
            <Lock size={18} /> The contest is still live, so answer keys and solutions unlock when it ends. Your score is final.
          </div>
        )}

        {tab === "performance" ? (
          <>
            {/* Score card */}
            <div className="glass-panel rounded-3xl p-8 border-2 border-amber-500/30 relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-64 h-64 bg-amber-500/5 blur-3xl rounded-full -mr-32 -mt-32 group-hover:bg-amber-500/10 transition-all" />
              <div className="absolute bottom-0 left-0 w-48 h-48 bg-blue-500/5 blur-3xl rounded-full -ml-24 -mb-24" />
              <div className="relative z-10">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-3">
                    <Sparkles size={24} className="text-amber-500" />
                    <h3 className="text-sm font-black uppercase tracking-widest text-amber-400">YOUR PERFORMANCE</h3>
                  </div>
                  <span className={`px-4 py-2 rounded-full border border-white/10 text-xs font-bold ${badge.cls}`}>{badge.text}</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                  <div className="text-center">
                    <div className="text-6xl mb-2">{ratio >= 0.8 ? "🔥" : ratio >= 0.6 ? "👍" : ratio >= 0.4 ? "📈" : "💪"}</div>
                    <p className="text-5xl font-black text-white mb-1">{a.score}</p>
                    <p className="text-sm text-slate-400">Your Score</p>
                    <p className="text-xs text-slate-500 mt-1">out of {a.max_score}</p>
                  </div>
                  <div className="text-center">
                    {a.is_ranked && a.rank ? (
                      <>
                        <div className="text-6xl mb-2">{a.rank === 1 ? "🏆" : a.rank === 2 ? "🥈" : a.rank === 3 ? "🥉" : "⭐"}</div>
                        <p className="text-5xl font-black text-white mb-1">#{a.rank}</p>
                        <p className="text-sm text-slate-400">Your Rank</p>
                        <p className="text-xs text-slate-500 mt-1">of {a.ranked_participants}</p>
                      </>
                    ) : (
                      <>
                        <div className="w-16 h-16 rounded-2xl bg-slate-500/10 border border-slate-500/20 flex items-center justify-center mx-auto mb-3"><Trophy size={32} className="text-slate-400" /></div>
                        <p className="text-3xl font-black text-white mb-1">N/A</p>
                        <p className="text-sm text-slate-400">Rank</p>
                        <p className="text-xs text-slate-500 mt-1">Practice attempt</p>
                      </>
                    )}
                  </div>
                  <div className="text-center">
                    <div className="w-16 h-16 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mx-auto mb-3"><Target size={32} className="text-blue-400" /></div>
                    <p className="text-3xl font-black text-white mb-1">{accuracy}%</p>
                    <p className="text-sm text-slate-400">Accuracy</p>
                    <p className="text-xs text-slate-500 mt-1">{a.correct}/{attempted} attempted</p>
                  </div>
                  <div className="text-center">
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-3 border ${a.percentile !== null ? "bg-purple-500/10 border-purple-500/20" : "bg-slate-500/10 border-slate-500/20"}`}>
                      {a.percentile !== null ? <TrendingUp size={32} className="text-purple-400" /> : <Star size={32} className="text-slate-400" />}
                    </div>
                    <p className="text-3xl font-black text-white mb-1">{a.percentile !== null ? `${a.percentile}%` : "N/A"}</p>
                    <p className="text-sm text-slate-400">Percentile</p>
                    <p className="text-xs text-slate-500 mt-1">{a.percentile !== null ? "Among ranked attempts" : "Practice attempt"}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Stats grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {STATS.map(({ label, value, icon: Icon, color, border, sub }) => (
                <div key={label} className={`glass-panel rounded-3xl p-6 border ${border} transition-all group`}>
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center group-hover:scale-110 transition-transform`}>
                      <Icon size={24} className={color} />
                    </div>
                    <div>
                      <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">{label}</p>
                      <p className={`text-3xl font-black ${color}`}>{value}</p>
                    </div>
                  </div>
                  <p className="text-xs text-slate-400 font-medium">{sub}</p>
                </div>
              ))}
            </div>

            <AiInsights attemptId={a.id} />

            {/* Difficulty analysis */}
            <section className={card}>
              <div className="flex items-center gap-2 mb-6"><Gauge size={20} className="text-amber-500" /><h2 className={h2}>DIFFICULTY ANALYSIS</h2></div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {byDifficulty.map((g) => {
                  const c = g.name === "easy" ? "#22c55e" : g.name === "medium" ? "#f59e0b" : "#ef4444";
                  return (
                    <div key={g.name} className="rounded-2xl bg-white/5 border border-white/5 p-5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-widest" style={{ color: c }}>{g.name}</span>
                        <span className="text-xs text-slate-400">{g.total} questions</span>
                      </div>
                      <p className="mt-3 text-3xl font-black text-white">{g.correct}<span className="text-lg text-slate-500">/{g.total}</span></p>
                      <div className="mt-3 h-2 rounded-full bg-slate-900 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${g.accuracy}%`, background: c }} /></div>
                      <p className="mt-2 text-[11px] text-slate-400">{g.accuracy}% accuracy · {g.score}/{g.max} marks · {formatShortDuration(g.time)}</p>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Subject-wise summary */}
            <section className={card}>
              <div className="flex items-center gap-2 mb-6"><Layers size={20} className="text-amber-500" /><h2 className={h2}>SUBJECT-WISE SUMMARY</h2></div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {bySubject.map((g) => (
                  <div key={g.name} className="rounded-2xl bg-white/5 border border-white/5 p-5" style={{ borderTop: `3px solid ${subjectColor(g.name)}` }}>
                    <p className="text-sm font-black uppercase tracking-wider" style={{ color: subjectColor(g.name) }}>{g.name}</p>
                    <p className="mt-2 text-3xl font-black text-white">{g.score}<span className="text-lg text-slate-500"> / {g.max}</span></p>
                    <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px] text-slate-400">
                      <div className="rounded-lg bg-slate-900/60 p-2"><p className="text-base font-bold text-green-400">{g.correct}</p>correct</div>
                      <div className="rounded-lg bg-slate-900/60 p-2"><p className="text-base font-bold text-white">{g.accuracy}%</p>accuracy</div>
                      <div className="rounded-lg bg-slate-900/60 p-2"><p className="text-base font-bold text-white">{formatShortDuration(g.time)}</p>time</div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-6 h-56">
                <ResponsiveContainer>
                  <BarChart data={bySubject}>
                    <CartesianGrid stroke="#ffffff" opacity={0.05} vertical={false} />
                    <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                    <YAxis stroke="#64748b" fontSize={12} />
                    <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "#ffffff08" }} />
                    <Bar dataKey="score" name="Score" radius={[6, 6, 0, 0]}>
                      {bySubject.map((g) => <Cell key={g.name} fill={subjectColor(g.name)} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>

            {/* Section performance */}
            <section className={card}>
              <div className="flex items-center gap-2 mb-4"><BarChart3 size={20} className="text-amber-500" /><h2 className={h2}>Section Performance</h2></div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-[10px] font-black uppercase tracking-widest text-slate-500">
                    <tr><th className="py-2">Section</th><th>Marks</th><th>Correct</th><th>Attempted</th><th>Accuracy</th><th>Time</th></tr>
                  </thead>
                  <tbody>
                    {bySection.map((g) => (
                      <tr key={g.name} className="border-t border-white/5">
                        <td className="py-2.5 font-semibold text-slate-200">{g.name}</td>
                        <td className="font-mono text-amber-400">{g.score} / {g.max}</td>
                        <td>{g.correct} / {g.total}</td>
                        <td>{g.attempted}</td>
                        <td>{g.attempted ? `${g.accuracy}%` : "-"}</td>
                        <td className="text-slate-400">{formatShortDuration(g.time)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Time + radar */}
            <div className="grid gap-6 lg:grid-cols-2">
              <section className={card}>
                <div className="flex items-center gap-2 mb-1"><Clock size={20} className="text-amber-500" /><h2 className={h2}>TIME ANALYSIS</h2></div>
                <p className="text-xs text-slate-500">Seconds spent on each question; colour shows the result.</p>
                <div className="mt-4 h-64">
                  <ResponsiveContainer>
                    <BarChart data={timeData}>
                      <CartesianGrid stroke="#ffffff" opacity={0.05} vertical={false} />
                      <XAxis dataKey="name" stroke="#64748b" fontSize={10} interval={2} />
                      <YAxis stroke="#64748b" fontSize={12} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}s`, "Time"]} labelFormatter={(l) => `Question ${l}`} cursor={{ fill: "#ffffff08" }} />
                      <Bar dataKey="seconds" radius={[3, 3, 0, 0]}>
                        {timeData.map((d) => <Cell key={d.name} fill={OUTCOME_COLOR[d.outcome]} />)}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
              <section className={card}>
                <div className="flex items-center gap-2 mb-1"><Target size={20} className="text-amber-500" /><h2 className={h2}>SUBJECT RADAR</h2></div>
                <p className="text-xs text-slate-500">Accuracy in each subject.</p>
                <div className="mt-4 h-64">
                  <ResponsiveContainer>
                    {bySubject.length >= 3 ? (
                      <RadarChart data={bySubject}>
                        <PolarGrid stroke="#334155" />
                        <PolarAngleAxis dataKey="name" stroke="#94a3b8" fontSize={12} />
                        <Radar dataKey="accuracy" name="Accuracy %" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.35} />
                        <Tooltip contentStyle={tooltipStyle} />
                      </RadarChart>
                    ) : (
                      <BarChart data={bySubject}>
                        <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
                        <YAxis stroke="#64748b" fontSize={12} unit="%" />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Bar dataKey="accuracy" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    )}
                  </ResponsiveContainer>
                </div>
              </section>
            </div>

            {/* Chapter-wise */}
            <section className={card}>
              <div className="flex items-center gap-2 mb-6"><Layers size={20} className="text-amber-500" /><h2 className={h2}>CHAPTER-WISE ANALYSIS</h2></div>
              <div className="grid gap-6 md:grid-cols-2">
                {([["Strong chapters", strong, "text-green-400", TrendingUp, "#22c55e"], ["Needs work", weak, "text-red-400", TrendingDown, "#ef4444"]] as const).map(([title, list, cls, Icon, bar]) => (
                  <div key={title} className="max-h-[420px] overflow-y-auto scrollbar-thin pr-2">
                    <h3 className={`text-sm font-black mb-4 uppercase tracking-wider flex items-center gap-2 sticky top-0 bg-[#0F172B] pb-2 z-10 ${cls}`}>
                      <Icon size={16} /> {title} ({list.length})
                    </h3>
                    {list.length === 0 ? (
                      <p className="text-xs text-slate-500">Nothing here yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {list.map((g) => (
                          <div key={g.name} className="rounded-xl bg-white/5 border border-white/5 p-3">
                            <div className="flex justify-between gap-3 text-xs">
                              <span className="font-bold text-slate-200">{g.name}</span>
                              <span className="font-mono text-slate-400">{g.score}/{g.max}</span>
                            </div>
                            <div className="mt-2 h-1.5 rounded-full bg-slate-900 overflow-hidden"><div className="h-full rounded-full" style={{ width: `${g.accuracy}%`, background: bar }} /></div>
                            <p className="mt-1 text-[10px] text-slate-500">{g.correct}/{g.total} correct · {g.attempted ? `${g.accuracy}%` : "not attempted"}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Question analysis grid */}
            <section className={card}>
              <div className="flex items-center gap-2 mb-2"><BarChart3 size={20} className="text-amber-500" /><h2 className={h2}>QUESTION ANALYSIS</h2></div>
              <div className="mb-4 flex flex-wrap gap-4 text-[11px] text-slate-400">
                {(["correct", "partial", "incorrect", "unattempted"] as const).map((o) => (
                  <span key={o} className="flex items-center gap-1.5 capitalize"><i className="h-3 w-3 rounded" style={{ background: OUTCOME_COLOR[o] }} /> {o}</span>
                ))}
              </div>
              <div className="grid grid-cols-6 sm:grid-cols-10 lg:grid-cols-[repeat(17,minmax(0,1fr))] gap-2">
                {qs.map((q) => (
                  <button
                    key={q.id}
                    onClick={() => { setSubject("all"); setFilter("all"); setTab("solutions"); setTimeout(() => document.getElementById(`q-${q.id}`)?.scrollIntoView({ behavior: "smooth" }), 50); }}
                    title={`Q${q.index} · ${q.subject} · ${q.marks ?? 0} marks · ${q.time_spent_seconds}s`}
                    className="aspect-square rounded-lg text-xs font-bold text-white hover:scale-110 transition-transform"
                    style={{ background: OUTCOME_COLOR[outcomeOf(q)] }}
                  >
                    {q.index}
                  </button>
                ))}
              </div>
            </section>

            {/* Rankings */}
            <section className={`${card} flex flex-wrap items-center justify-between gap-4`}>
              <div className="flex items-center gap-3">
                <Trophy size={24} className="text-amber-500" />
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tighter text-white">RANKINGS</h2>
                  <p className="text-xs text-slate-400">{a.is_ranked ? "See how everyone did on this paper." : "Practice attempts are not ranked. Try a live contest to get a rank."}</p>
                </div>
              </div>
              <div className="flex gap-2">
                {a.contest_id && <Link href="/contests" className="px-5 py-3 rounded-xl font-bold text-xs uppercase tracking-widest bg-amber-500 text-[#050818] flex items-center gap-2"><Trophy size={14} /> Leaderboards</Link>}
                <Link href="/contests" className="px-5 py-3 rounded-xl font-bold text-xs uppercase tracking-widest glass-panel border border-white/10 text-slate-200 flex items-center gap-2"><RotateCcw size={14} /> Take another test</Link>
              </div>
            </section>
          </>
        ) : (
          <section>
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <h2 className="mr-auto text-xl font-black uppercase tracking-tighter">Solutions</h2>
              <select className="input !w-auto" value={subject} onChange={(e) => setSubject(e.target.value)}>
                <option value="all">All subjects</option>
                {bySubject.map((g) => <option key={g.name}>{g.name}</option>)}
              </select>
              {(["all", "correct", "partial", "incorrect", "unattempted", "marked"] as const).map((f) => (
                <button key={f} onClick={() => setFilter(f)} className={`chip capitalize ${filter === f ? "!border-amber-500 !text-amber-500" : ""}`}>{f}</button>
              ))}
            </div>
            <div className="space-y-4">
              {shown.map((q) => <div key={q.id} id={`q-${q.id}`}><QuestionReview q={q} outcome={outcomeOf(q)} locked={a.solutions_locked} /></div>)}
              {shown.length === 0 && <p className="text-sm text-muted">No questions match this filter.</p>}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
