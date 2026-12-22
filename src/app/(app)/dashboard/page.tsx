"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight, BarChart3, BookOpen, Brain, CalendarDays, CheckCircle, ChevronDown, ChevronRight, ChevronUp, Clock,
  FileText, Flame, History, LayoutGrid, Search, Sparkles, Target, Trophy,
} from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useSession } from "@/hooks/useSession";
import { useContests } from "@/hooks/useContests";
import type { ContestSummary, Dashboard } from "@/lib/types";
import { errorMessage, formatDate, formatDateTime } from "@/lib/format";
import { ErrorBox, Spinner } from "@/components/ui";
import { Heatmap } from "@/components/Heatmap";

const THEME_PRIMARY = "#F59E0B";
const LEAGUE_ICON: Record<string, string> = { Bronze: "🥉", Silver: "🥈", Gold: "🥇", Platinum: "💠", Diamond: "💎" };
const panel = "glass-panel rounded-3xl border border-white/10";
const label = "text-[10px] font-black uppercase tracking-widest text-slate-500 flex items-center gap-2";

function ArenaCard({ c }: { c: ContestSummary }) {
  const live = c.state === "live";
  const done = c.my_status === "submitted";
  const resuming = c.my_status === "in_progress";
  return (
    <div className="glass-panel p-5 rounded-3xl border border-white/5 hover:border-amber-500/30 transition-all group relative overflow-hidden">
      {live && <div className="absolute top-0 right-0 h-1 w-full animate-pulse bg-red-500" />}
      <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
        <div className="space-y-2 flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {c.contest_number && <span className="text-[10px] font-black px-2 py-0.5 rounded-md bg-slate-800 text-slate-400">#{c.contest_number}</span>}
            <h3 className="font-bold text-lg" style={{ color: THEME_PRIMARY }}>{c.title}</h3>
            {live ? (
              <span className="bg-red-500/10 text-red-500 text-[10px] font-bold px-2 py-0.5 rounded-full border border-red-500/20 flex items-center gap-1">
                <span className="w-1 h-1 bg-red-500 rounded-full animate-ping" /> LIVE
              </span>
            ) : c.state === "upcoming" ? (
              <span className="bg-blue-500/10 text-blue-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-blue-500/20">STARTS {formatDateTime(c.start_time).toUpperCase()}</span>
            ) : (
              <span className="bg-emerald-500/10 text-emerald-400 text-[10px] font-bold px-2 py-0.5 rounded-full border border-emerald-500/20">OPEN ANYTIME</span>
            )}
          </div>
          {c.description && <p className="text-xs text-slate-400 leading-relaxed line-clamp-2">{c.description}</p>}
          <div className="flex items-center gap-4 text-[10px] font-bold flex-wrap text-white">
            <span className="flex items-center gap-1"><FileText size={12} /> {c.question_count} Questions</span>
            <span>{c.total_marks} Marks</span>
            <span className="flex items-center gap-1"><Clock size={12} /> {c.duration_minutes} Min</span>
            {c.my_best_score !== null && <span className="text-amber-500">Best {c.my_best_score}</span>}
            {(live || c.state === "ended") && (
              <Link href={`/leaderboard/${c.slug}`} className="flex items-center gap-1 text-amber-500 text-[9px] font-black bg-amber-500/10 px-2 py-0.5 rounded-md hover:bg-amber-500/20">
                <Trophy size={10} /> VIEW RANKINGS
              </Link>
            )}
          </div>
        </div>
        <div className="flex sm:flex-col gap-2 shrink-0">
          {done && c.my_last_attempt ? (
            <Link
              href={`/results/${c.my_last_attempt}`}
              className="px-5 py-2.5 rounded-2xl font-black text-xs uppercase tracking-widest flex items-center gap-1 bg-slate-800 text-slate-300 hover:text-white"
            >
              <CheckCircle size={14} /> Analysis
            </Link>
          ) : null}
          {c.state !== "upcoming" && (
            <Link
              href={resuming && c.my_last_attempt ? `/attempt/${c.my_last_attempt}` : `/contests/${c.slug}`}
              className="px-6 py-2.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg text-[#050818] hover:brightness-110 active:scale-95 text-center"
              style={{ backgroundColor: THEME_PRIMARY }}
            >
              {resuming ? "Resume" : done ? "Reattempt" : "Enter Arena"}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { profile } = useSession();
  const { contests } = useContests();
  const [d, setD] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showPrevious, setShowPrevious] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    supabaseBrowser().rpc("my_dashboard").then(({ data, error }) => (error ? setError(errorMessage(error)) : setD(data as Dashboard)));
  }, []);

  const active = useMemo(() => (contests ?? []).filter((c) => c.state !== "ended"), [contests]);
  const previous = useMemo(() => (contests ?? []).filter((c) => c.state === "ended"), [contests]);
  const filteredPrevious = previous.filter((c) =>
    `${c.title} ${c.contest_number ?? ""} ${c.description}`.toLowerCase().includes(query.toLowerCase()),
  );

  if (error) return <ErrorBox message={error} />;
  if (!d) return <Spinner />;

  const inProgress = d.recent.filter((r) => r.status === "in_progress" && new Date(r.deadline_at) > new Date());
  const firstName = profile?.full_name?.split(" ")[0] || profile?.username || "Aspirant";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 px-1">
        <div>
          <p className="text-[10px] font-black uppercase tracking-widest text-amber-500">Command Center</p>
          <h1 className="text-3xl font-black text-white">Welcome back, {firstName}</h1>
        </div>
        <Link href="/contests" className="text-[10px] font-black uppercase tracking-widest text-amber-500 hover:underline">All tests →</Link>
      </div>

      {inProgress.map((r) => (
        <Link key={r.id} href={`/attempt/${r.id}`} className={`${panel} flex items-center gap-4 p-5 !border-amber-500/40 hover:!border-amber-500`}>
          <Sparkles className="text-amber-500" />
          <div className="flex-1"><p className="font-bold text-white">Resume: {r.title}</p><p className="text-xs text-slate-500">Your timer is still running.</p></div>
          <ArrowRight className="text-amber-500" />
        </Link>
      ))}

      <div className="grid grid-cols-12 gap-6">
        {/* Left: progression */}
        <div className="col-span-12 lg:col-span-3 space-y-6">
          <div className={`${panel} p-6 shadow-2xl relative overflow-hidden group`}>
            <div className={`${label} mb-2`} style={{ color: THEME_PRIMARY }}><Target size={12} /> Current Status</div>
            <div className="flex items-center gap-4 mb-4">
              <div className="w-16 h-16 rounded-2xl flex items-center justify-center text-3xl border border-amber-500/20 bg-amber-500/5">
                {LEAGUE_ICON[d.league] ?? "🏅"}
              </div>
              <div>
                <h2 className="text-2xl font-black text-white leading-none">{d.league} League</h2>
                <p className="text-xs text-slate-500 font-medium mt-1">{d.xp} XP earned</p>
              </div>
            </div>
            <div className="h-3 bg-slate-900/50 rounded-full overflow-hidden mb-3 p-0.5 border border-white/5">
              <div className="h-full rounded-full transition-all duration-1000" style={{ width: `${d.league_progress}%`, backgroundColor: THEME_PRIMARY }} />
            </div>
            <div className="flex justify-between text-[10px] font-bold text-slate-500">
              <span>PROMOTION AT 100%</span>
              <span style={{ color: THEME_PRIMARY }}>{d.league_progress}%</span>
            </div>
          </div>

          <div className={`${panel} p-6 relative overflow-hidden group`}>
            <div className="absolute -right-4 -bottom-4 opacity-10 group-hover:opacity-20 transition-opacity">
              <Flame size={100} fill={THEME_PRIMARY} color={THEME_PRIMARY} />
            </div>
            <div className="relative z-10">
              <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">Current Streak</p>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-black text-white">{d.streak}</span>
                <span className="text-sm font-bold text-amber-500">DAYS</span>
              </div>
              <div className="mt-4 h-1.5 bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-amber-600 to-amber-400" style={{ width: `${(d.streak % 7) * 14.28}%` }} />
              </div>
              <p className="text-[9px] text-slate-500 mt-2 font-medium uppercase tracking-tighter">{7 - (d.streak % 7)} days until next milestone</p>
              <div className="mt-4 pt-4 border-t border-white/10">
                <Link
                  href="/ai-practice"
                  className="w-full inline-flex items-center gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-orange-500/20 to-blue-500/20 border border-white/20 text-sm font-bold text-white group/ai"
                >
                  <span className="w-8 h-8 bg-white/10 rounded-xl flex items-center justify-center group-hover/ai:bg-orange-500 group-hover/ai:text-black transition-all">
                    <Brain className="w-4 h-4" />
                  </span>
                  AI Training
                  <ArrowRight className="w-4 h-4 ml-auto group-hover/ai:translate-x-1 transition-transform" />
                </Link>
              </div>
            </div>
          </div>

          <div className={`${panel} p-6`}>
            <div className={`${label} mb-4`}><CalendarDays size={12} /> Activity Heatmap</div>
            <Heatmap data={d.heatmap} />
          </div>
        </div>

        {/* Center: arena */}
        <div className="col-span-12 lg:col-span-6 space-y-6">
          <section>
            <div className="flex items-center justify-between mb-4 px-2">
              <h2 className="text-lg font-black flex items-center gap-2 uppercase tracking-tighter" style={{ color: THEME_PRIMARY }}>
                <LayoutGrid size={18} /> LIVE ARENA
              </h2>
            </div>
            <div className="space-y-4">
              {!contests ? (
                <div className="glass-panel p-5 rounded-3xl border border-white/5 flex items-center gap-3">
                  <div className="w-5 h-5 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
                  <p className="text-slate-500 text-sm">Loading contests...</p>
                </div>
              ) : active.length === 0 ? (
                <div className="glass-panel p-8 rounded-3xl border border-white/5 text-center">
                  <LayoutGrid size={48} className="mx-auto mb-4 text-slate-700" />
                  <p className="text-slate-500 text-sm mb-2">No active contests at the moment</p>
                  <p className="text-slate-600 text-xs">Check back later for live competitions</p>
                </div>
              ) : (
                active.map((c) => <ArenaCard key={c.id} c={c} />)
              )}
            </div>
          </section>

          {contests && (
            <section>
              <button
                onClick={() => setShowPrevious((s) => !s)}
                disabled={previous.length === 0}
                className="w-full flex items-center justify-between mb-4 px-2 group"
              >
                <h2 className={`text-lg font-black flex items-center gap-2 uppercase tracking-tighter ${previous.length === 0 ? "text-slate-600" : "text-slate-400 group-hover:text-slate-300"}`}>
                  <CheckCircle size={18} /> PREVIOUS CONTESTS ({previous.length})
                </h2>
                {previous.length > 0 && (showPrevious ? <ChevronUp size={20} className="text-slate-400" /> : <ChevronDown size={20} className="text-slate-400" />)}
              </button>
              {showPrevious && previous.length > 0 && (
                <>
                  <div className="mb-4 relative">
                    <Search size={16} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      placeholder="Search by name, number, or description..."
                      className="w-full glass-panel border border-white/5 rounded-2xl pl-12 pr-4 py-3 text-sm text-slate-200 placeholder-slate-500 focus:outline-none focus:border-amber-500/50"
                    />
                  </div>
                  <div className="space-y-3 max-h-[400px] overflow-y-auto scrollbar-thin pr-2">
                    {filteredPrevious.length === 0 ? (
                      <div className="glass-panel p-6 rounded-2xl border border-white/5 text-center text-slate-500 text-sm">No contests match your search</div>
                    ) : (
                      filteredPrevious.map((c) => (
                        <div key={c.id} className="glass-panel p-4 rounded-2xl border border-white/5 hover:border-slate-700 transition-all">
                          <div className="flex justify-between items-start gap-4">
                            <div className="space-y-1 flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                {c.contest_number && <span className="text-[10px] font-black px-2 py-0.5 rounded bg-slate-800 text-slate-500">#{c.contest_number}</span>}
                                <h3 className="font-bold text-sm text-slate-300">{c.title}</h3>
                                <Link href={`/leaderboard/${c.slug}`} className="text-[9px] font-bold text-slate-500 hover:text-amber-500 flex items-center gap-1 ml-2">
                                  <Trophy size={10} /> View Ranking
                                </Link>
                              </div>
                              <div className="flex items-center gap-3 text-[10px] font-bold text-slate-600 flex-wrap">
                                {c.end_time && <span>Ended {formatDate(c.end_time)}</span>}
                                <span>{c.question_count} Qs</span>
                                <span>{c.total_marks} Marks</span>
                              </div>
                            </div>
                            <div className="flex gap-2 shrink-0">
                              {c.my_last_attempt && c.my_status === "submitted" && (
                                <Link
                                  href={`/results/${c.my_last_attempt}`}
                                  className="px-4 py-2 rounded-lg font-black text-[9px] uppercase tracking-widest flex items-center gap-1 hover:brightness-110"
                                  style={{ backgroundColor: THEME_PRIMARY, color: "#0E172A" }}
                                >
                                  <Brain size={12} /> Analysis
                                </Link>
                              )}
                              <Link
                                href={`/contests/${c.slug}`}
                                className="px-4 py-2 rounded-lg font-black text-[9px] uppercase tracking-widest flex items-center gap-1 bg-slate-800 text-slate-300 hover:text-white"
                              >
                                <FileText size={12} /> Practise
                              </Link>
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </>
              )}
            </section>
          )}

          <section className="relative group">
            <div className="absolute inset-0 blur-[60px] rounded-full opacity-0 group-hover:opacity-10 transition-all" style={{ backgroundColor: THEME_PRIMARY }} />
            <div className="glass-panel rounded-[40px] p-8 border border-white/10 relative overflow-hidden bg-gradient-to-br from-amber-950/20 to-slate-900/40">
              <Brain className="absolute -right-10 -bottom-10 w-64 h-64 opacity-5 rotate-12" style={{ color: THEME_PRIMARY }} />
              <div className="relative z-10">
                <h2 className="text-3xl font-black mb-2 text-white">Hyper-Personalized Training</h2>
                <p className="text-slate-400 text-sm mb-6 max-w-md font-medium leading-relaxed">
                  Your weakest chapters, picked from every answer you have submitted. Start targeted practice to improve faster.
                </p>
                {d.weak_chapters.length > 0 && (
                  <div className="mb-8 grid grid-cols-1 md:grid-cols-2 gap-3">
                    {d.weak_chapters.slice(0, 4).map((w) => (
                      <Link
                        key={w.subject + w.chapter}
                        href="/practice"
                        className="flex items-center gap-3 p-3 bg-white/5 border border-white/5 rounded-2xl hover:bg-white/10 transition-all"
                      >
                        <div className="p-2 rounded-xl bg-slate-900"><BookOpen size={16} style={{ color: THEME_PRIMARY }} /></div>
                        <div className="min-w-0">
                          <div className="text-[10px] font-black uppercase text-slate-500">{w.subject} · {w.accuracy ?? 0}%</div>
                          <div className="text-xs font-bold text-white truncate">{w.chapter}</div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
                <Link
                  href="/practice"
                  className="inline-flex px-8 py-3.5 rounded-2xl font-black text-xs uppercase tracking-widest shadow-xl hover:scale-105 active:scale-95 transition-all items-center gap-2 text-[#050818]"
                  style={{ backgroundColor: THEME_PRIMARY }}
                >
                  Start Fix Drill <ChevronRight size={16} />
                </Link>
              </div>
            </div>
          </section>
        </div>

        {/* Right */}
        <div className="col-span-12 lg:col-span-3 space-y-6">
          <div className={`${panel} p-6 bg-slate-900/40 shadow-xl`}>
            <div className={`${label} mb-6`}><BarChart3 size={14} /> Subject Proficiency</div>
            <div className="space-y-6">
              {d.subjects.length > 0 ? (
                d.subjects.map((s) => (
                  <div key={s.subject} className="space-y-2">
                    <div className="flex justify-between items-end">
                      <span className="text-xs font-bold text-slate-200">{s.subject}</span>
                      <span className="text-xs font-black text-amber-500">{s.accuracy ?? 0}%</span>
                    </div>
                    <div className="h-1.5 bg-slate-900 rounded-full p-0.5 overflow-hidden border border-white/5">
                      <div className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-400" style={{ width: `${s.accuracy ?? 0}%` }} />
                    </div>
                    <p className="text-[9px] text-slate-600 font-bold uppercase">{s.correct}/{s.attempted} correct</p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-600 text-center py-4">Take a test to see your proficiency</p>
              )}
            </div>
          </div>

          <div className={`${panel} p-6`}>
            <div className={`${label} mb-4`}><Target size={14} /> Overall</div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ["Tests", d.tests_taken],
                ["Questions", d.questions_attempted],
                ["Accuracy", d.accuracy !== null ? `${d.accuracy}%` : "–"],
                ["XP", d.xp],
              ].map(([k, v]) => (
                <div key={k} className="rounded-2xl bg-white/5 border border-white/5 p-3">
                  <p className="text-[9px] font-black uppercase tracking-widest text-slate-500">{k}</p>
                  <p className="text-xl font-black text-white mt-1">{v}</p>
                </div>
              ))}
            </div>
          </div>

          <div className={`${panel} p-6`}>
            <div className="flex items-center justify-between mb-4">
              <div className={label}><History size={14} /> Recent Attempts</div>
              <Link href="/history" className="text-[9px] font-black uppercase tracking-widest text-amber-500">See all</Link>
            </div>
            {d.recent.length === 0 ? (
              <p className="text-xs text-slate-600 text-center py-4">No attempts yet</p>
            ) : (
              <ul className="space-y-2">
                {d.recent.slice(0, 5).map((r) => (
                  <li key={r.id}>
                    <Link
                      href={r.status === "submitted" ? `/results/${r.id}` : `/attempt/${r.id}`}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl hover:bg-white/5 transition-all"
                    >
                      <span className="min-w-0">
                        <span className="block text-xs font-bold text-slate-200 truncate">{r.title}</span>
                        <span className="block text-[9px] text-slate-500">{formatDate(r.started_at)}</span>
                      </span>
                      <span className="text-[10px] font-black text-amber-500 shrink-0">
                        {r.status === "submitted" ? `${r.score}/${r.max_score}` : "LIVE"}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
