"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, CloudOff, Flag, Loader2, Maximize, Minimize, Send, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Paper, PaperQuestion } from "@/lib/types";
import { errorMessage, formatDuration, questionTypeLabel, subjectColor } from "@/lib/format";
import { MathText } from "@/components/MathText";
import { OptionView } from "@/components/exam/OptionView";
import { NumericPad } from "@/components/exam/NumericPad";
import { Spinner, ErrorBox } from "@/components/ui";

interface Answer {
  labels: string[];
  num: string;
  marked: boolean;
  visited: boolean;
}

interface PendingSave {
  labels: string[];
  num: string;
  marked: boolean;
  delta: number;
  newVisit: boolean;
}

type SyncState = "saved" | "saving" | "error";

function statusOf(a: Answer | undefined): "not_visited" | "not_answered" | "answered" | "marked" | "answered_marked" {
  if (!a || !a.visited) return "not_visited";
  const answered = a.labels.length > 0 || a.num.trim() !== "";
  if (answered && a.marked) return "answered_marked";
  if (a.marked) return "marked";
  return answered ? "answered" : "not_answered";
}

const PALETTE_STYLE: Record<ReturnType<typeof statusOf>, string> = {
  not_visited: "bg-panel-2 text-muted border-line",
  not_answered: "bg-red-600/90 text-white border-red-500",
  answered: "bg-green-600 text-white border-green-500",
  marked: "bg-purple-600 text-white border-purple-500 rounded-full",
  answered_marked: "bg-purple-600 text-white border-green-400 rounded-full ring-2 ring-green-400",
};

export default function AttemptPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const supabase = supabaseBrowser();

  const [paper, setPaper] = useState<Paper | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [current, setCurrent] = useState(0);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [sync, setSync] = useState<SyncState>("saved");
  const [confirming, setConfirming] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const offsetRef = useRef(0); // server clock - client clock
  const pendingRef = useRef<Map<string, PendingSave>>(new Map());
  const flushingRef = useRef(false);
  const enteredAtRef = useRef(0); // set when the paper loads
  const submittedRef = useRef(false);

  // ---------------------------------------------------------------- load
  useEffect(() => {
    supabase.rpc("get_attempt_paper", { p_attempt: id }).then(({ data, error }) => {
      if (error) return setLoadError(errorMessage(error));
      const p = data as Paper;
      if (p.attempt.status === "submitted") return router.replace(`/results/${id}`);
      offsetRef.current = new Date(p.attempt.server_now).getTime() - Date.now();
      const init: Record<string, Answer> = {};
      for (const q of p.questions) {
        const r = q.response;
        init[q.id] = {
          labels: r?.selected_labels ?? [],
          num: r?.numerical_value ?? "",
          marked: r?.status === "marked" || r?.status === "answered_marked",
          visited: Boolean(r),
        };
      }
      setAnswers(init);
      setPaper(p);
      enteredAtRef.current = Date.now();
    });
  }, [id, router, supabase]);

  const questions = useMemo(() => paper?.questions ?? [], [paper]);
  const q: PaperQuestion | undefined = questions[current];
  const subjects = useMemo(() => [...new Set(questions.map((x) => x.subject))], [questions]);

  // ---------------------------------------------------------------- saving
  const flush = useCallback(async () => {
    if (flushingRef.current) return;
    flushingRef.current = true;
    try {
      while (pendingRef.current.size > 0) {
        const [qid, save] = pendingRef.current.entries().next().value as [string, PendingSave];
        pendingRef.current.delete(qid);
        setSync("saving");
        const { error } = await supabase.rpc("save_response", {
          p_attempt: id,
          p_question: qid,
          p_selected_labels: save.labels,
          p_numerical_value: save.num,
          p_marked: save.marked,
          p_time_delta_seconds: Math.round(save.delta),
          p_new_visit: save.newVisit,
        });
        if (error) {
          // Put it back (merged with anything newer) and retry later.
          const newer = pendingRef.current.get(qid);
          pendingRef.current.set(qid, newer ? { ...newer, delta: newer.delta + save.delta, newVisit: newer.newVisit || save.newVisit } : save);
          setSync("error");
          if (/time is over|already submitted/.test(error.message)) pendingRef.current.clear();
          return;
        }
      }
      setSync("saved");
    } finally {
      flushingRef.current = false;
    }
  }, [id, supabase]);

  const queueSave = useCallback(
    (qid: string, answer: Answer, extra: { delta?: number; newVisit?: boolean } = {}) => {
      const prev = pendingRef.current.get(qid);
      pendingRef.current.set(qid, {
        labels: answer.labels,
        num: answer.num,
        marked: answer.marked,
        delta: (prev?.delta ?? 0) + (extra.delta ?? 0),
        newVisit: (prev?.newVisit ?? false) || Boolean(extra.newVisit),
      });
      flush();
    },
    [flush],
  );

  // Seconds spent on the current question since we last counted.
  const takeElapsed = useCallback(() => {
    const now = Date.now();
    const secs = (now - enteredAtRef.current) / 1000;
    enteredAtRef.current = now;
    return Math.min(secs, 900);
  }, []);

  // Retry failed saves every 5 s; also bank time on the current question every 30 s.
  useEffect(() => {
    const retry = setInterval(() => pendingRef.current.size && flush(), 5000);
    const bank = setInterval(() => {
      if (q && answers[q.id]) queueSave(q.id, answers[q.id], { delta: takeElapsed() });
    }, 30000);
    return () => {
      clearInterval(retry);
      clearInterval(bank);
    };
  }, [flush, queueSave, takeElapsed, q, answers]);

  // ---------------------------------------------------------------- navigation
  const goTo = useCallback(
    (index: number) => {
      if (!q || index === current || index < 0 || index >= questions.length) return;
      const leaving = answers[q.id];
      queueSave(q.id, leaving, { delta: takeElapsed() });
      const target = questions[index];
      const updated = { ...answers[target.id], visited: true };
      setAnswers((a) => ({ ...a, [target.id]: updated }));
      queueSave(target.id, updated, { newVisit: true });
      setPaletteOpen(false);
      setCurrent(index);
    },
    [answers, current, q, questions, queueSave, takeElapsed],
  );

  // First question counts as visited once the paper loads.
  useEffect(() => {
    if (!paper || !questions[0]) return;
    const first = questions[0];
    setAnswers((a) => {
      if (a[first.id]?.visited) return a;
      const updated = { ...a[first.id], visited: true };
      queueSave(first.id, updated, { newVisit: true });
      return { ...a, [first.id]: updated };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paper]);

  function update(changes: Partial<Answer>) {
    if (!q) return;
    const next = { ...answers[q.id], ...changes, visited: true };
    setAnswers((a) => ({ ...a, [q.id]: next }));
    queueSave(q.id, next, { delta: takeElapsed() });
  }

  function toggleOption(label: string) {
    if (!q) return;
    const cur = answers[q.id].labels;
    if (q.type === "single") update({ labels: cur[0] === label ? [] : [label] });
    else update({ labels: cur.includes(label) ? cur.filter((l) => l !== label) : [...cur, label].sort() });
  }

  // ---------------------------------------------------------------- submit
  const submit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    setSubmitError(null);
    if (q && answers[q.id]) queueSave(q.id, answers[q.id], { delta: takeElapsed() });
    // Give pending saves a moment to reach the server.
    for (let i = 0; i < 20 && (pendingRef.current.size > 0 || flushingRef.current); i++) {
      await new Promise((r) => setTimeout(r, 250));
    }
    const { error } = await supabase.rpc("submit_attempt", { p_attempt: id });
    if (error) {
      submittedRef.current = false;
      setSubmitting(false);
      setSubmitError(errorMessage(error));
      return;
    }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    router.replace(`/results/${id}`);
  }, [answers, id, q, queueSave, router, supabase, takeElapsed]);

  // ---------------------------------------------------------------- timer
  useEffect(() => {
    if (!paper) return;
    const deadline = new Date(paper.attempt.deadline_at).getTime();
    const tick = () => {
      const left = Math.floor((deadline - (Date.now() + offsetRef.current)) / 1000);
      setRemaining(left);
      if (left <= 0) submit();
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [paper, submit]);

  // ---------------------------------------------------------------- proctoring niceties
  useEffect(() => {
    const onVis = () => document.visibilityState === "hidden" && setTabSwitches((n) => n + 1);
    const onFs = () => setFullscreen(Boolean(document.fullscreenElement));
    const beforeUnload = (e: BeforeUnloadEvent) => {
      if (pendingRef.current.size > 0) e.preventDefault();
    };
    document.addEventListener("visibilitychange", onVis);
    document.addEventListener("fullscreenchange", onFs);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVis);
      document.removeEventListener("fullscreenchange", onFs);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, []);

  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  }

  // ---------------------------------------------------------------- render
  if (loadError) return <div className="mx-auto max-w-xl p-8"><ErrorBox message={loadError} /></div>;
  if (!paper || !q || remaining === null) return <Spinner label="Loading your paper..." />;

  const counts = { answered: 0, not_answered: 0, marked: 0, answered_marked: 0, not_visited: 0 };
  for (const x of questions) counts[statusOf(answers[x.id])]++;
  const a = answers[q.id];
  const lowTime = remaining <= 300;

  const palette = (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2 text-[11px] text-muted">
        <span className="flex items-center gap-2"><i className="h-4 w-4 rounded bg-green-600" /> Answered ({counts.answered})</span>
        <span className="flex items-center gap-2"><i className="h-4 w-4 rounded bg-red-600" /> Not answered ({counts.not_answered})</span>
        <span className="flex items-center gap-2"><i className="h-4 w-4 rounded bg-panel-2 border border-line" /> Not visited ({counts.not_visited})</span>
        <span className="flex items-center gap-2"><i className="h-4 w-4 rounded-full bg-purple-600" /> Marked ({counts.marked})</span>
        <span className="col-span-2 flex items-center gap-2"><i className="h-4 w-4 rounded-full bg-purple-600 ring-2 ring-green-400" /> Answered and marked ({counts.answered_marked}), will be evaluated</span>
      </div>
      {subjects.map((s) => (
        <div key={s}>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider" style={{ color: subjectColor(s) }}>{s}</p>
          <div className="grid grid-cols-6 gap-2">
            {questions.map((x, i) =>
              x.subject !== s ? null : (
                <button
                  key={x.id}
                  onClick={() => goTo(i)}
                  className={`h-9 rounded-md border text-xs font-bold transition ${PALETTE_STYLE[statusOf(answers[x.id])]} ${i === current ? "outline outline-2 outline-offset-2 outline-accent" : ""}`}
                  aria-label={`Question ${i + 1}`}
                >
                  {i + 1}
                </button>
              ),
            )}
          </div>
        </div>
      ))}
    </div>
  );

  return (
    <div className="flex h-screen flex-col">
      {/* Top bar */}
      <header className="flex items-center gap-4 border-b border-line bg-panel px-4 py-3">
        <div className="min-w-0 flex-1">
          <p className="truncate font-bold">{paper.attempt.title}</p>
          <p className="text-xs text-muted">{paper.attempt.is_ranked ? "Ranked attempt" : "Practice attempt"}</p>
        </div>
        <span className="hidden items-center gap-1 text-xs text-muted sm:flex">
          {sync === "saving" && (<><Loader2 size={14} className="animate-spin" /> Saving</>)}
          {sync === "saved" && (<><Check size={14} className="text-good" /> Saved</>)}
          {sync === "error" && (<><CloudOff size={14} className="text-bad" /> Offline, retrying</>)}
        </span>
        <div className={`rounded-lg px-3 py-1.5 font-mono text-lg font-bold ${lowTime ? "animate-pulse bg-red-600 text-white" : "bg-panel-2"}`} aria-live="polite">
          {formatDuration(remaining)}
        </div>
        <button onClick={toggleFullscreen} className="btn btn-ghost hidden !px-2.5 sm:inline-flex" aria-label="Toggle full screen">
          {fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
        </button>
        <button onClick={() => setConfirming(true)} className="btn btn-primary"><Send size={16} /> Submit</button>
      </header>

      {/* Subject tabs */}
      <div className="flex gap-1 overflow-x-auto border-b border-line px-4">
        {subjects.map((s) => {
          const first = questions.findIndex((x) => x.subject === s);
          const active = q.subject === s;
          return (
            <button key={s} onClick={() => goTo(first)}
              className={`whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-semibold ${active ? "border-accent text-white" : "border-transparent text-muted hover:text-white"}`}>
              {s}
            </button>
          );
        })}
        <button className="ml-auto px-3 text-sm text-muted lg:hidden" onClick={() => setPaletteOpen(true)}>Palette</button>
      </div>

      {tabSwitches > 0 && (
        <div className="flex items-center gap-2 bg-amber-500/10 px-4 py-2 text-xs text-amber-200">
          <AlertTriangle size={14} /> You left this tab {tabSwitches} time{tabSwitches > 1 ? "s" : ""}. In the real exam that is not possible, so stay on this screen.
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        {/* Question */}
        <main className="min-w-0 flex-1 overflow-y-auto p-5 md:p-8">
          <div className="mx-auto max-w-3xl">
            {q.section && <p className="text-xs font-semibold uppercase tracking-wider text-muted">{q.section}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-black">Question {current + 1}</h2>
              <span className="chip">{questionTypeLabel(q.type, q.partial_marking)}</span>
              <span className="chip !text-green-300">+{q.positive_marks}</span>
              {q.negative_marks > 0 && <span className="chip !text-red-300">−{q.negative_marks}</span>}
            </div>
            {q.section_instructions && (
              <details className="mt-3 rounded-lg border border-line bg-panel-2 p-3 text-xs text-muted">
                <summary className="cursor-pointer select-none">Marking scheme for this section</summary>
                <MathText text={q.section_instructions} className="mt-2" />
              </details>
            )}

            <div className="mt-6 text-[15px]">
              <MathText text={q.text} />
              {q.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={q.image_url} alt={`Figure for question ${current + 1}`} className="question-figure mt-4 max-h-[420px]" />
              )}
            </div>

            <div className="mt-8">
              {(q.type === "single" || q.type === "multiple") ? (
                <div className="space-y-3">
                  {q.options.map((o) => {
                    const selected = a.labels.includes(o.label);
                    return (
                      <button key={o.label} onClick={() => toggleOption(o.label)}
                        className={`flex w-full items-start gap-4 rounded-xl border p-4 text-left transition ${selected ? "border-accent bg-amber-500/10" : "border-line hover:border-slate-500"}`}>
                        <span className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center border text-sm font-bold ${q.type === "single" ? "rounded-full" : "rounded-md"} ${selected ? "border-accent bg-accent text-ink" : "border-line"}`}>
                          {o.label}
                        </span>
                        <OptionView option={o} />
                      </button>
                    );
                  })}
                </div>
              ) : (
                <NumericPad value={a.num} onChange={(v) => update({ num: v })} allowDecimal={q.type === "numerical"} />
              )}
            </div>
          </div>
        </main>

        {/* Palette (desktop) */}
        <aside className="hidden w-80 shrink-0 overflow-y-auto border-l border-line p-5 lg:block">{palette}</aside>
      </div>

      {/* Bottom bar */}
      <footer className="flex flex-wrap items-center gap-2 border-t border-line bg-panel px-4 py-3">
        <button onClick={() => update({ marked: !a.marked })} className="btn btn-ghost">
          <Flag size={16} className={a.marked ? "text-purple-400" : ""} /> {a.marked ? "Unmark" : "Mark for review"}
        </button>
        <button onClick={() => update({ labels: [], num: "" })} className="btn btn-ghost">Clear response</button>
        <div className="ml-auto flex gap-2">
          <button onClick={() => goTo(current - 1)} disabled={current === 0} className="btn btn-ghost"><ChevronLeft size={16} /> Back</button>
          <button onClick={() => (current === questions.length - 1 ? setConfirming(true) : goTo(current + 1))} className="btn btn-primary">
            {current === questions.length - 1 ? "Finish" : "Save & next"} <ChevronRight size={16} />
          </button>
        </div>
      </footer>

      {/* Palette (mobile drawer) */}
      {paletteOpen && (
        <div className="fixed inset-0 z-40 bg-black/60 lg:hidden" onClick={() => setPaletteOpen(false)}>
          <div className="absolute right-0 top-0 h-full w-80 overflow-y-auto bg-panel p-5" onClick={(e) => e.stopPropagation()}>
            <button className="mb-4 ml-auto block" onClick={() => setPaletteOpen(false)} aria-label="Close"><X /></button>
            {palette}
          </div>
        </div>
      )}

      {/* Submit confirmation */}
      {confirming && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-4">
          <div className="card w-full max-w-md p-6">
            <h3 className="text-xl font-black">Submit the test?</h3>
            <p className="mt-1 text-sm text-muted">You cannot change your answers after submitting. Time left: {formatDuration(remaining)}.</p>
            <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-lg bg-panel-2 p-3"><p className="text-2xl font-black text-good">{counts.answered + counts.answered_marked}</p>answered</div>
              <div className="rounded-lg bg-panel-2 p-3"><p className="text-2xl font-black text-bad">{counts.not_answered + counts.not_visited}</p>not answered</div>
              <div className="rounded-lg bg-panel-2 p-3"><p className="text-2xl font-black text-purple-400">{counts.marked + counts.answered_marked}</p>marked for review</div>
              <div className="rounded-lg bg-panel-2 p-3"><p className="text-2xl font-black">{counts.not_visited}</p>not visited</div>
            </div>
            {submitError && <p className="mt-4 text-sm text-red-300">{submitError}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setConfirming(false)} className="btn btn-ghost" disabled={submitting}>Keep working</button>
              <button onClick={submit} className="btn btn-primary" disabled={submitting}>
                {submitting ? <><Loader2 size={16} className="animate-spin" /> Submitting</> : "Submit now"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-submit overlay */}
      {submitting && !confirming && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/80">
          <div className="text-center">
            <Loader2 className="mx-auto animate-spin" size={32} />
            <p className="mt-3 font-semibold">Time is up. Submitting your answers...</p>
            {submitError && <><p className="mt-2 text-sm text-red-300">{submitError}</p><button className="btn btn-primary mt-4" onClick={submit}>Retry</button></>}
          </div>
        </div>
      )}
    </div>
  );
}
