"use client";

// IIT Strike Zone: adaptive chemistry practice. Every chapter has a Glicko-2 rating per student;
// questions come from just above that rating, and each answer moves both the student's and the
// question's rating (see supabase/migrations/0009_adaptive.sql). All grading is server-side.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Check, Clock, Flame, Play, Target, TrendingDown, TrendingUp, X, Zap } from "lucide-react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabaseBrowser } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";
import { MathText } from "@/components/MathText";
import { ErrorBox, Spinner } from "@/components/ui";

const BLUE = "#1a5fa5";

interface Chapter {
  id: string; name: string; branch: "physical" | "organic" | "inorganic"; weight: number;
  rating: number; rd: number; attempts: number; correct: number; silly: number; questions: number;
}
interface Profile { subject: string; overall: number; chapters: Chapter[] }
interface AnswerRow { chapter_id: string; user_after: number; outcome: string; silly: boolean; created_at: string }
interface NextQuestion {
  done: boolean; rating: number; rd?: number; question_rating?: number; expected_success?: number;
  question?: { id: string; text: string; image_url: string | null; type: "single" | "multiple" | "integer" | "numerical";
               difficulty: string; options: { label: string; text: string }[]; chapter: string; expected_ms: number };
}
interface AnswerResult {
  outcome: string; score: number; silly: boolean; rating_before: number; rating_after: number; delta: number; rd: number;
  question_rating: number; correct_labels: string[]; answer: string | null; solution: string;
}

const BRANCHES: { id: Chapter["branch"]; label: string }[] = [
  { id: "physical", label: "Physical" },
  { id: "inorganic", label: "Inorganic" },
  { id: "organic", label: "Organic" },
];

// Rating tiers, chess-style: what a number means to a student.
function tier(r: number) {
  if (r >= 1900) return { name: "IIT Ready", color: "#0f7a4a" };
  if (r >= 1700) return { name: "Advanced", color: BLUE };
  if (r >= 1500) return { name: "Mains Ready", color: "#4db8d4" };
  if (r >= 1300) return { name: "Building", color: "#b7770d" };
  return { name: "Foundation", color: "#c0392b" };
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-[14px] border border-[#e8eaed] bg-white ${className}`}>{children}</div>;
}

function Stat({ n, l, tone, locked }: { n: React.ReactNode; l: string; tone?: string; locked?: boolean }) {
  return (
    <div className={`flex min-w-[88px] flex-col items-center justify-center gap-1 rounded-xl border px-4 py-3 text-center ${
      locked ? "border-[#c3d9f0] bg-[#f4f8fd]" : "border-[#e8eaed] bg-white"}`}>
      <div className="text-xl font-bold leading-none" style={{ color: tone ?? "#1a1a2e" }}>{n}</div>
      <div className="text-[9px] font-semibold uppercase tracking-wider text-[#9ca3af]">{l}</div>
    </div>
  );
}

export default function StrikeZonePage() {
  const supabase = supabaseBrowser();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [answers, setAnswers] = useState<AnswerRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<Chapter | null>(null);

  const load = useCallback(async () => {
    setError(null);
    const [p, a] = await Promise.all([
      supabase.rpc("adaptive_profile", { p_subject: "Chemistry" }),
      supabase.from("adaptive_answers").select("chapter_id,user_after,outcome,silly,created_at")
        .order("created_at", { ascending: true }).limit(2000),
    ]);
    if (p.error) return setError(errorMessage(p.error));
    if (a.error) return setError(errorMessage(a.error));
    setProfile(p.data as Profile);
    setAnswers((a.data ?? []) as AnswerRow[]);
  }, [supabase]);

  useEffect(() => { load(); }, [load]);

  if (error) return <div className="p-6"><ErrorBox message={error} onRetry={load} /></div>;
  if (!profile) return <div className="p-6"><Spinner label="Loading your ratings..." /></div>;
  if (active) {
    return <Drill chapter={active} onExit={() => { setActive(null); load(); }} />;
  }
  return <Overview profile={profile} answers={answers} onPick={setActive} />;
}

// ------------------------------------------------------------------ overview

function Overview({ profile, answers, onPick }: { profile: Profile; answers: AnswerRow[]; onPick: (c: Chapter) => void }) {
  const stats = useMemo(() => {
    const correct = answers.filter((a) => a.outcome === "correct").length;
    const silly = answers.filter((a) => a.silly).length;
    const days = new Set(answers.map((a) => a.created_at.slice(0, 10)));
    let streak = 0;
    for (let d = new Date(); days.has(d.toISOString().slice(0, 10)); d.setDate(d.getDate() - 1)) streak++;
    return { total: answers.length, correct, wrong: answers.length - correct, silly, streak,
             accuracy: answers.length ? Math.round((100 * correct) / answers.length) : 0 };
  }, [answers]);

  // Overall rating after every answer: weightage-weighted mean of the latest chapter ratings.
  const history = useMemo(() => {
    const weights = new Map(profile.chapters.map((c) => [c.id, c.weight]));
    const current = new Map(profile.chapters.map((c) => [c.id, 1500]));
    const total = profile.chapters.reduce((s, c) => s + c.weight, 0) || 1;
    const points = [{ i: 0, rating: 1500, label: "start" }];
    answers.forEach((a, i) => {
      current.set(a.chapter_id, a.user_after);
      let sum = 0;
      current.forEach((r, id) => { sum += r * (weights.get(id) ?? 0); });
      points.push({ i: i + 1, rating: Math.round(sum / total), label: new Date(a.created_at).toLocaleDateString() });
    });
    return points;
  }, [answers, profile.chapters]);

  const peak = Math.max(...history.map((h) => h.rating));
  const weekDelta = useMemo(() => {
    const weekAgo = new Date().getTime() - 7 * 864e5;
    const idx = answers.findIndex((a) => new Date(a.created_at).getTime() >= weekAgo);
    const start = idx < 0 ? history[history.length - 1].rating : history[idx].rating;  // rating before the first answer this week
    return profile.overall - start;
  }, [answers, history, profile.overall]);
  const t = tier(profile.overall);
  const played = profile.chapters.filter((c) => c.attempts > 0);
  const weakest = [...played].sort((a, b) => a.rating - b.rating)[0];
  // Suggest: the weakest played chapter, else the heaviest unplayed one.
  const suggestion = weakest ?? [...profile.chapters].sort((a, b) => b.weight - a.weight)[0];

  return (
    <div className="flex flex-col gap-3.5 bg-[#f0f2f5] p-5 text-[#1a1a2e]">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-[32px] font-extrabold leading-none tracking-tight">IIT <span style={{ color: BLUE }}>Strike Zone</span></div>
          <div className="mt-1 text-xs text-[#6b7280]">Chemistry · questions picked just above your level, chapter by chapter.</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Stat n={stats.total} l="Answered" tone={BLUE} />
          <Stat n={stats.streak} l="Day streak" tone="#0f7a4a" />
          <Stat n={stats.correct} l="Correct" tone="#0f7a4a" locked />
          <Stat n={stats.wrong} l="Incorrect" tone="#c0392b" />
          <Stat n={stats.silly} l="Silly mistakes" tone="#b7770d" />
          <Stat n={`${stats.accuracy}%`} l="Accuracy" tone={BLUE} locked />
        </div>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6b7280]">Chemistry rating</div>
          <div className="mb-3 text-xl font-bold">Your level</div>
          <div className="flex items-end gap-3">
            <div className="text-[44px] font-extrabold leading-none" style={{ color: BLUE }}>{profile.overall}</div>
            <span className="mb-1 rounded-full px-3 py-1 text-xs font-semibold text-white" style={{ background: t.color }}>{t.name}</span>
          </div>
          <div className="mt-1 text-xs text-[#6b7280]">Weighted by JEE chapter weightage · unplayed chapters count as 1500</div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <Meta label="This week" value={`${weekDelta >= 0 ? "+" : ""}${weekDelta}`} good={weekDelta >= 0} />
            <Meta label="Peak" value={String(peak)} sub={profile.overall < peak ? `${peak - profile.overall} below peak` : "at peak"} />
            <Meta label="Chapters played" value={`${played.length} / ${profile.chapters.length}`} />
            <Meta label="Weakest chapter" value={weakest ? weakest.name : "–"} small />
          </div>
          <button onClick={() => onPick(suggestion)}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-[10px] py-3 text-sm font-bold text-white transition hover:opacity-90"
                  style={{ background: BLUE }}>
            <Play size={16} /> Strike now: {suggestion.name}
          </button>
          <div className="mt-1.5 text-center text-[10px] text-[#9ca3af]">Suggested: your weakest chapter, or the heaviest one you have not tried</div>
        </Card>

        <Card className="p-5">
          <div className="text-[10px] font-semibold uppercase tracking-wider text-[#6b7280]">Growth</div>
          <div className="mb-3 text-xl font-bold">Rating after every answer</div>
          {history.length > 1 ? (
            <div className="h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history} margin={{ left: -18, right: 8, top: 6 }}>
                  <defs>
                    <linearGradient id="rg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={BLUE} stopOpacity={0.18} />
                      <stop offset="100%" stopColor={BLUE} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="#f0f2f5" vertical={false} />
                  <XAxis dataKey="i" tick={{ fontSize: 10, fill: "#9ca3af" }} tickLine={false} axisLine={false} />
                  <YAxis domain={["dataMin - 30", "dataMax + 30"]} tick={{ fontSize: 10, fill: "#9ca3af" }} tickLine={false} axisLine={false} />
                  <Tooltip formatter={(v) => [String(v), "Rating"]} labelFormatter={(i) => `Answer #${i}`}
                           contentStyle={{ borderRadius: 8, border: "1px solid #e8eaed", fontSize: 12 }} />
                  <Area type="monotone" dataKey="rating" stroke={BLUE} strokeWidth={2} fill="url(#rg)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex h-[230px] items-center justify-center rounded-xl bg-[#f7f8fa] text-sm text-[#6b7280]">
              Answer your first question to start your graph.
            </div>
          )}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5" style={{ background: BLUE }}>
          <div className="flex items-center gap-2 text-[13px] font-bold text-white"><Target size={15} /> Chapter map</div>
          <div className="rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-white">
            {profile.chapters.reduce((s, c) => s + c.questions, 0)} questions
          </div>
        </div>
        <div className="grid gap-4 p-5 lg:grid-cols-3">
          {BRANCHES.map((b) => (
            <div key={b.id}>
              <div className="mb-2 text-[10px] font-bold uppercase tracking-widest" style={{ color: BLUE }}>{b.label}</div>
              <div className="flex flex-col gap-1.5">
                {profile.chapters.filter((c) => c.branch === b.id).map((c) => <ChapterRow key={c.id} c={c} onPick={onPick} />)}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function Meta({ label, value, sub, good, small }: { label: string; value: string; sub?: string; good?: boolean; small?: boolean }) {
  return (
    <div className="rounded-lg bg-[#f7f8fa] px-3 py-2.5">
      <div className="text-[10px] text-[#6b7280]">{label}</div>
      <div className={`${small ? "text-sm" : "text-lg"} truncate font-bold`}
           style={{ color: good === undefined ? "#1a1a2e" : good ? "#0f7a4a" : "#c0392b" }}>{value}</div>
      {sub && <div className="text-[10px] text-[#6b7280]">{sub}</div>}
    </div>
  );
}

function ChapterRow({ c, onPick }: { c: Chapter; onPick: (c: Chapter) => void }) {
  const played = c.attempts > 0;
  const t = tier(c.rating);
  // Bar: 1000..2200 mapped to 0..100%
  const pct = Math.max(4, Math.min(100, ((c.rating - 1000) / 1200) * 100));
  return (
    <button onClick={() => onPick(c)} disabled={c.questions === 0}
            className="group rounded-[10px] border-[1.5px] border-[#e8eaed] bg-[#f7f8fa] px-3 py-2 text-left transition hover:border-[#1a5fa5] hover:bg-white disabled:opacity-50">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-xs font-semibold">{c.name}</span>
        <span className="text-xs font-bold" style={{ color: played ? t.color : "#9ca3af" }}>{played ? c.rating : "new"}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#e8eaed]">
        <div className="h-full rounded-full" style={{ width: `${played ? pct : 0}%`, background: t.color }} />
      </div>
      <div className="mt-1 flex justify-between text-[9px] text-[#9ca3af]">
        <span>weight {c.weight} · {c.questions} Qs</span>
        <span>{played ? `${c.correct}/${c.attempts} correct${c.silly ? ` · ${c.silly} silly` : ""} · ±${c.rd}` : "not tried yet"}</span>
      </div>
    </button>
  );
}

// ------------------------------------------------------------------ drill

function Drill({ chapter, onExit }: { chapter: Chapter; onExit: () => void }) {
  const supabase = supabaseBrowser();
  const [next, setNext] = useState<NextQuestion | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [numeric, setNumeric] = useState("");
  const [result, setResult] = useState<AnswerResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [session, setSession] = useState({ answered: 0, correct: 0, start: chapter.rating });
  const started = useRef(0);

  const fetchNext = useCallback(async () => {
    setError(null); setResult(null); setSelected([]); setNumeric(""); setNext(null);
    const { data, error } = await supabase.rpc("adaptive_next", { p_chapter: chapter.id });
    if (error) return setError(errorMessage(error));
    setNext(data as NextQuestion);
    started.current = Date.now();
    setElapsed(0);
  }, [supabase, chapter.id]);

  useEffect(() => { fetchNext(); }, [fetchNext]);
  useEffect(() => {
    if (result || !next?.question) return;
    const id = setInterval(() => setElapsed(Date.now() - started.current), 500);
    return () => clearInterval(id);
  }, [result, next]);

  async function submit() {
    if (!next?.question) return;
    setBusy(true);
    const q = next.question;
    const { data, error } = await supabase.rpc("adaptive_answer", {
      p_question: q.id,
      p_selected: q.type === "single" || q.type === "multiple" ? selected : [],
      p_numerical: q.type === "integer" || q.type === "numerical" ? numeric : null,
      p_time_ms: Date.now() - started.current,
    });
    setBusy(false);
    if (error) return setError(errorMessage(error));
    const r = data as AnswerResult;
    setResult(r);
    setSession((s) => ({ ...s, answered: s.answered + 1, correct: s.correct + (r.outcome === "correct" ? 1 : 0) }));
  }

  const q = next?.question;
  const canSubmit = q && (q.type === "single" || q.type === "multiple" ? selected.length > 0 : numeric.trim() !== "");
  const overTime = q && elapsed > q.expected_ms;
  const rating = result ? result.rating_after : next?.rating ?? chapter.rating;
  const sessionDelta = rating - session.start;

  return (
    <div className="flex flex-col gap-3.5 bg-[#f0f2f5] p-5 text-[#1a1a2e]">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button onClick={onExit} className="flex items-center gap-1.5 text-xs font-semibold text-[#6b7280] hover:text-[#1a5fa5]">
          <ArrowLeft size={14} /> Back to Strike Zone
        </button>
        <div className="flex flex-wrap gap-2">
          <Stat n={rating} l={`${chapter.name} rating`} tone={BLUE} locked />
          <Stat n={`${sessionDelta >= 0 ? "+" : ""}${sessionDelta}`} l="This session" tone={sessionDelta >= 0 ? "#0f7a4a" : "#c0392b"} />
          <Stat n={`${session.correct}/${session.answered}`} l="Correct" tone="#0f7a4a" />
        </div>
      </div>

      {error && <ErrorBox message={error} onRetry={fetchNext} />}
      {!next && !error && <Spinner label="Picking your next question..." />}

      {next?.done && (
        <Card className="p-8 text-center">
          <Check className="mx-auto mb-2" size={28} color="#0f7a4a" />
          <div className="text-lg font-bold">You have solved every question in {chapter.name}.</div>
          <div className="mt-1 text-sm text-[#6b7280]">New questions are added regularly. Try another chapter meanwhile.</div>
          <button onClick={onExit} className="mt-4 rounded-full px-5 py-2 text-sm font-semibold text-white" style={{ background: BLUE }}>Pick a chapter</button>
        </Card>
      )}

      {q && (
        <div className="grid gap-3.5 lg:grid-cols-[1fr_280px]">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3" style={{ background: BLUE }}>
              <div className="text-[13px] font-bold text-white">{chapter.name}</div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold capitalize text-white">{q.difficulty}</span>
                <span className={`flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-semibold ${overTime ? "bg-[#fde8a8] text-[#b7770d]" : "bg-white/15 text-white"}`}>
                  <Clock size={11} /> {Math.floor(elapsed / 60000)}:{String(Math.floor(elapsed / 1000) % 60).padStart(2, "0")}
                  <span className="opacity-70">/ {Math.round(q.expected_ms / 60000 * 10) / 10} min</span>
                </span>
              </div>
            </div>
            <div className="p-5">
              <MathText text={q.text} className="text-[15px] leading-relaxed" />
              {q.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={q.image_url} alt="" className="mt-3 max-h-72 rounded-lg border border-[#e8eaed]" />
              )}

              {(q.type === "single" || q.type === "multiple") && (
                // Image questions (PYQ screenshots) carry their option text in the picture: show letters only.
                <div className={`mt-4 ${q.options.every((o) => o.text === `Option ${o.label}`) ? "grid grid-cols-4 gap-2" : "flex flex-col gap-2"}`}>
                  {q.options.map((o) => {
                    const chosen = selected.includes(o.label);
                    const isKey = result?.correct_labels.includes(o.label);
                    const border = result ? (isKey ? "#0f7a4a" : chosen ? "#c0392b" : "#e8eaed") : chosen ? BLUE : "#e8eaed";
                    const bg = result ? (isKey ? "#e6f9f0" : chosen ? "#fdecea" : "#fff") : chosen ? "#e6f0fb" : "#fff";
                    return (
                      <button key={o.label} disabled={!!result}
                              onClick={() => setSelected(q.type === "single" ? [o.label] : chosen ? selected.filter((x) => x !== o.label) : [...selected, o.label])}
                              className="flex items-start gap-3 rounded-[10px] border-[1.5px] px-3.5 py-2.5 text-left transition"
                              style={{ borderColor: border, background: bg }}>
                        <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                              style={{ background: chosen || isKey ? border : "#f0f2f5", color: chosen || isKey ? "#fff" : "#374151" }}>{o.label}</span>
                        <MathText text={o.text} className="text-sm" />
                      </button>
                    );
                  })}
                </div>
              )}
              {(q.type === "integer" || q.type === "numerical") && (
                <input value={numeric} disabled={!!result} onChange={(e) => setNumeric(e.target.value)}
                       onKeyDown={(e) => { if (e.key === "Enter" && canSubmit && !result) submit(); }}
                       inputMode="decimal" placeholder="Type your answer"
                       className="mt-4 w-full max-w-xs rounded-[10px] border-[1.5px] border-[#e8eaed] px-3.5 py-2.5 text-lg font-bold outline-none focus:border-[#1a5fa5]" />
              )}

              {!result ? (
                <button onClick={submit} disabled={!canSubmit || busy}
                        className="mt-5 flex w-full items-center justify-center gap-2 rounded-[10px] py-3 text-sm font-bold text-white transition hover:opacity-90 disabled:opacity-40"
                        style={{ background: BLUE }}>
                  <Zap size={16} /> {busy ? "Checking..." : "Lock answer"}
                </button>
              ) : (
                <Outcome r={result} onNext={fetchNext} />
              )}
            </div>
          </Card>

          <div className="flex flex-col gap-3.5">
            <Card className="p-4">
              <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: BLUE }}>Difficulty match</div>
              <div className="mt-3 flex items-baseline justify-between">
                <div><div className="text-[10px] text-[#6b7280]">You</div><div className="text-xl font-bold">{next.rating}</div></div>
                <div className="text-[#9ca3af]">vs</div>
                <div className="text-right"><div className="text-[10px] text-[#6b7280]">Question</div><div className="text-xl font-bold">{next.question_rating}</div></div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-[#f0f2f5]">
                <div className="h-full rounded-full" style={{ width: `${next.expected_success}%`, background: BLUE }} />
              </div>
              <div className="mt-1.5 text-xs text-[#6b7280]">Expected success: <b className="text-[#1a1a2e]">{next.expected_success}%</b></div>
              <div className="mt-3 rounded-lg bg-[#f7f8fa] p-2.5 text-[11px] leading-relaxed text-[#6b7280]">
                Picked slightly above your level. Correct within {Math.round(q.expected_ms / 60000 * 10) / 10} min earns full credit;
                slower answers earn a little less. A fast slip on an easy question counts as a silly mistake and costs less.
              </div>
            </Card>
            <Card className="p-4 text-[11px] text-[#6b7280]">
              <div className="mb-1 flex items-center gap-1.5 text-xs font-bold text-[#1a1a2e]"><Flame size={13} color="#b7770d" /> How ratings work</div>
              Every answer is a match between you and the question (Glicko-2). Beat a harder question and you gain more;
              miss an easier one and you lose more. Your ± shrinks as the system gets more sure about you.
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

function Outcome({ r, onNext }: { r: AnswerResult; onNext: () => void }) {
  const good = r.outcome === "correct";
  const label = good ? (r.score < 1 ? "Correct, but slow" : "Correct") : r.outcome === "partial" ? "Partly correct" : r.silly ? "Silly mistake" : "Incorrect";
  const color = good ? "#0f7a4a" : r.silly ? "#b7770d" : "#c0392b";
  return (
    <div className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] border-[1.5px] px-4 py-3" style={{ borderColor: color, background: `${color}10` }}>
        <div className="flex items-center gap-2 text-sm font-bold" style={{ color }}>
          {good ? <Check size={18} /> : <X size={18} />} {label}
          {!good && r.answer && <span className="font-medium text-[#374151]">· answer: {r.answer}</span>}
        </div>
        <div className="flex items-center gap-1.5 text-sm font-bold" style={{ color: r.delta >= 0 ? "#0f7a4a" : "#c0392b" }}>
          {r.delta >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}
          {r.rating_before} → {r.rating_after} ({r.delta >= 0 ? "+" : ""}{r.delta})
        </div>
      </div>
      {r.solution && (
        <div className="mt-3 rounded-[10px] bg-[#f7f8fa] p-4">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-widest" style={{ color: BLUE }}>Solution</div>
          <MathText text={r.solution} className="text-sm" />
        </div>
      )}
      <button onClick={onNext} className="mt-4 flex w-full items-center justify-center gap-2 rounded-[10px] py-3 text-sm font-bold text-white hover:opacity-90" style={{ background: BLUE }}>
        <Play size={16} /> Next question
      </button>
    </div>
  );
}
