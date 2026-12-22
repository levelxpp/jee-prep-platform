"use client";

import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, CloudOff, Flag, Loader2, Maximize, Minimize, Send, X } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Paper, PaperQuestion } from "@/lib/types";
import { errorMessage, formatDuration, questionTypeLabel } from "@/lib/format";
import { MathText } from "@/components/MathText";
import { OptionView } from "@/components/exam/OptionView";
import { NumericPad } from "@/components/exam/NumericPad";
import { Spinner, ErrorBox } from "@/components/ui";
import { useSession } from "@/hooks/useSession";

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


export default function AttemptPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const supabase = supabaseBrowser();
  const { profile } = useSession();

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

  // Section tabs like the NTA interface (falls back to subjects).
  const sectionOf = (x: PaperQuestion) => x.section || x.subject;
  const sectionNames: string[] = [];
  for (const x of questions) if (!sectionNames.includes(sectionOf(x))) sectionNames.push(sectionOf(x));
  const activeSection = sectionOf(q);
  const sectionQuestions = questions.map((x, i) => ({ x, i })).filter(({ x }) => sectionOf(x) === activeSection);
  const posInSection = sectionQuestions.findIndex(({ i }) => i === current);

  const BLUE = "#5B86C5";
  const shield = "polygon(0% 0%, 100% 0%, 100% 75%, 50% 100%, 0% 75%)";
  const BADGE: Record<ReturnType<typeof statusOf>, { bg: string; fg: string; clip?: string; round?: boolean }> = {
    answered: { bg: "#3CB44B", fg: "#fff", clip: shield },
    not_answered: { bg: "#E4572E", fg: "#fff", clip: shield },
    not_visited: { bg: "#F2F2F2", fg: "#4A4A4A" },
    marked: { bg: "#5A2CA0", fg: "#fff", round: true },
    answered_marked: { bg: "#5A2CA0", fg: "#fff", round: true },
  };
  const badge = (st: ReturnType<typeof statusOf>, n: number | string, size: number) => {
    const b = BADGE[st];
    return (
      <span
        className="relative inline-flex items-center justify-center font-bold shrink-0"
        style={{
          width: size, height: size, fontSize: size > 30 ? 15 : 12, backgroundColor: b.bg, color: b.fg,
          clipPath: b.clip, borderRadius: b.round ? "999px" : b.clip ? "4px 4px 0 0" : "4px",
          border: st === "not_visited" ? "1px solid #BDBDBD" : "none",
        }}
      >
        {n}
        {st === "answered_marked" && (
          <span className="absolute -bottom-0.5 -right-0.5 grid place-items-center rounded-full bg-[#00C853] text-white" style={{ width: 14, height: 14, fontSize: 9 }}>✓</span>
        )}
      </span>
    );
  };

  const palette = (
    <div style={{ fontFamily: '"Segoe UI", Arial, Helvetica, sans-serif' }}>
      <div className="p-3 bg-white rounded-lg shadow-sm border border-[#E0E0E0] mb-4 flex items-center gap-3">
        <span className="grid h-12 w-12 place-items-center rounded bg-[#EAF1FB] text-lg font-bold text-[#2F6FB2]">
          {(profile?.full_name || profile?.username || "?").charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-[#333]">{profile?.full_name || profile?.username || "Candidate"}</p>
          <p className="text-[11px] text-[#666]">{paper.attempt.is_ranked ? "Ranked attempt" : "Practice attempt"}</p>
        </div>
      </div>
      <div className="mb-4 grid grid-cols-2 gap-x-3 gap-y-2 text-[11px] font-medium text-[#333]">
        <span className="flex items-center gap-1.5">{badge("answered", counts.answered, 26)} Answered</span>
        <span className="flex items-center gap-1.5">{badge("not_answered", counts.not_answered, 26)} Not Answered</span>
        <span className="flex items-center gap-1.5">{badge("not_visited", counts.not_visited, 26)} Not Visited</span>
        <span className="flex items-center gap-1.5">{badge("marked", counts.marked, 26)} Marked for Review</span>
        <span className="col-span-2 flex items-center gap-1.5">
          {badge("answered_marked", counts.answered_marked, 26)} Answered &amp; Marked for Review (will be evaluated)
        </span>
      </div>
      <div className="mb-2 px-2 py-1.5 text-xs font-bold text-white" style={{ backgroundColor: BLUE }}>{activeSection}</div>
      <p className="mb-2 text-xs font-semibold text-[#333]">Choose a Question</p>
      <div className="grid grid-cols-4 gap-2.5">
        {sectionQuestions.map(({ x, i }, k) => (
          <button
            key={x.id}
            onClick={() => { goTo(i); setPaletteOpen(false); }}
            aria-label={`Question ${i + 1}`}
            className={`justify-self-center rounded-md transition hover:opacity-90 ${i === current ? "ring-2 ring-offset-1 ring-blue-500" : ""}`}
          >
            {badge(statusOf(answers[x.id]), k + 1, 46)}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <div className="nta flex h-screen bg-white font-sans text-black overflow-hidden">
      <div className="flex flex-col flex-1 min-w-0">
        {/* Title strip */}
        <div className="flex items-center justify-between gap-3 px-3 py-1.5 border-b border-gray-300 shrink-0" style={{ backgroundColor: "#2F5FA7" }}>
          <p className="truncate text-sm font-bold text-white">{paper.attempt.title}</p>
          <div className="flex items-center gap-3 text-xs text-white/90">
            <span className="hidden items-center gap-1 sm:flex">
              {sync === "saving" && (<><Loader2 size={13} className="animate-spin" /> Saving</>)}
              {sync === "saved" && (<><Check size={13} /> Saved</>)}
              {sync === "error" && (<><CloudOff size={13} /> Offline, retrying</>)}
            </span>
            <button onClick={toggleFullscreen} className="hidden sm:inline-flex" aria-label="Toggle full screen">
              {fullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
            </button>
          </div>
        </div>

        <div className="bg-white border-b border-gray-300 flex items-center px-3 py-0.5 shrink-0">
          <div className="px-3 py-1 text-xs font-medium text-white" style={{ backgroundColor: BLUE, borderRadius: "4px 4px 0 0" }}>
            Question Paper (Section Wise)
          </div>
        </div>

        {/* Section tabs + timer */}
        <div className="bg-white border-b border-gray-300 flex items-center justify-between px-3 py-1 shrink-0 gap-3">
          <div className="flex items-center overflow-x-auto">
            <span className="text-xs font-medium text-gray-700 mr-2">Section</span>
            {sectionNames.map((name) => {
              const active = name === activeSection;
              const first = questions.findIndex((x) => sectionOf(x) === name);
              return (
                <button
                  key={name}
                  onClick={() => goTo(first)}
                  className="px-3 py-1 font-semibold whitespace-nowrap"
                  style={{
                    fontSize: 10,
                    backgroundColor: active ? BLUE : "#EAF1FB",
                    color: active ? "#fff" : "#2F6FB2",
                    border: active ? `1px solid ${BLUE}` : `1px solid ${BLUE}`,
                  }}
                >
                  {name.toUpperCase()}
                </button>
              );
            })}
          </div>
          <div className="text-xs font-bold shrink-0 text-[#333]" aria-live="polite">
            Time Left:{" "}
            <span className={`font-mono text-sm ${lowTime ? "animate-pulse text-red-600" : ""}`}>{formatDuration(remaining)}</span>
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-1 text-white shrink-0 text-xs" style={{ backgroundColor: BLUE }}>
          <span>
            {questionTypeLabel(q.type, q.partial_marking)} · Marks: <b>+{q.positive_marks}</b>
            {q.negative_marks > 0 && <> / <b>−{q.negative_marks}</b></>}
          </span>
          <button className="lg:hidden underline" onClick={() => setPaletteOpen(true)}>Question palette</button>
          <span className="hidden lg:inline">View in: English</span>
        </div>

        {tabSwitches > 0 && (
          <div className="flex items-center gap-2 bg-amber-100 px-4 py-1.5 text-xs text-amber-900 shrink-0">
            <AlertTriangle size={14} /> You left this tab {tabSwitches} time{tabSwitches > 1 ? "s" : ""}. In the real exam that is not possible.
          </div>
        )}

        {/* Question */}
        <main className="flex-1 overflow-auto p-6 bg-white">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 pb-2">
            <span className="text-sm font-bold text-[#333]">Question {posInSection + 1}:</span>
            <span className="text-xs text-gray-500">Question {current + 1} of {questions.length}</span>
          </div>
          {q.section_instructions && (
            <details className="mb-4 rounded border border-[#C9D8EE] bg-[#F5F9FF] p-3 text-xs text-[#333]">
              <summary className="cursor-pointer select-none font-semibold text-[#2F6FB2]">Marking scheme for this section</summary>
              <MathText text={q.section_instructions} className="mt-2" />
            </details>
          )}
          <div className="text-[15px] leading-relaxed text-black">
            <MathText text={q.text} />
            {q.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={q.image_url} alt={`Figure for question ${current + 1}`} className="question-figure mt-4 max-h-[420px] border border-gray-200" />
            )}
          </div>

          <div className="mt-6">
            {q.type === "single" || q.type === "multiple" ? (
              <div className="space-y-3 max-w-3xl">
                {q.options.map((o) => {
                  const selected = a.labels.includes(o.label);
                  return (
                    <label
                      key={o.label}
                      className={`flex items-start p-4 border-2 rounded-lg cursor-pointer transition-all ${
                        selected ? "border-[#5B86C5] bg-[#EAF1FB]" : "border-gray-300 hover:border-gray-400 bg-white"
                      }`}
                    >
                      <input
                        type={q.type === "single" ? "radio" : "checkbox"}
                        name={`q-${q.id}`}
                        checked={selected}
                        onChange={() => toggleOption(o.label)}
                        className="mt-1.5 mr-3 w-4 h-4 cursor-pointer accent-[#2F5FA7]"
                      />
                      <span className="font-bold mr-2 text-base">({o.label})</span>
                      <OptionView option={o} />
                    </label>
                  );
                })}
              </div>
            ) : (
              <NumericPad value={a.num} onChange={(v) => update({ num: v })} allowDecimal={q.type === "numerical"} />
            )}
          </div>
        </main>

        {/* Bottom bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-white border-t border-gray-200 shrink-0">
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => { update({ marked: true }); if (current < questions.length - 1) goTo(current + 1); }}
              className="px-3 py-2 bg-white rounded hover:bg-blue-50 font-medium text-xs"
              style={{ border: `2px solid ${BLUE}`, color: BLUE }}
            >
              Mark for Review &amp; Next
            </button>
            {a.marked && (
              <button onClick={() => update({ marked: false })} className="px-3 py-2 bg-white rounded font-medium text-xs" style={{ border: "2px solid #5A2CA0", color: "#5A2CA0" }}>
                <Flag size={12} className="inline mr-1" /> Unmark
              </button>
            )}
            <button
              onClick={() => update({ labels: [], num: "" })}
              className="px-3 py-2 bg-white rounded hover:bg-gray-50 font-medium text-xs"
              style={{ border: "2px solid #757575", color: "#757575" }}
            >
              Clear Response
            </button>
          </div>
          <div className="flex gap-2">
            <button onClick={() => goTo(current - 1)} disabled={current === 0} className="px-3 py-2 rounded font-medium text-xs border-2 border-gray-300 text-gray-600 disabled:opacity-40">
              <ChevronLeft size={12} className="inline" /> Back
            </button>
            <button
              onClick={() => (current === questions.length - 1 ? setConfirming(true) : goTo(current + 1))}
              className="px-3 py-2 text-white rounded font-medium text-xs"
              style={{ backgroundColor: "#2F5FA7" }}
            >
              {current === questions.length - 1 ? "Save & Finish" : "Save & Next"} <ChevronRight size={12} className="inline" />
            </button>
            <button onClick={() => setConfirming(true)} className="px-3 py-2 text-white rounded font-medium text-xs" style={{ backgroundColor: "#3CB44B" }}>
              <Send size={12} className="inline mr-1" /> Submit
            </button>
          </div>
        </div>
      </div>

      {/* Palette (desktop) */}
      <aside className="hidden lg:block overflow-y-auto border-l border-[#D0D0D0] p-3" style={{ width: 300, backgroundColor: "#EAF6FA" }}>
        {palette}
      </aside>

      {/* Palette (mobile drawer) */}
      {paletteOpen && (
        <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setPaletteOpen(false)}>
          <div className="absolute right-0 top-0 h-full w-80 overflow-y-auto p-3" style={{ backgroundColor: "#EAF6FA" }} onClick={(e) => e.stopPropagation()}>
            <button className="mb-3 ml-auto block text-gray-600" onClick={() => setPaletteOpen(false)} aria-label="Close"><X /></button>
            {palette}
          </div>
        </div>
      )}

      {/* Submit confirmation */}
      {confirming && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#2F5FA7]">Submit the test?</h3>
            <p className="mt-1 text-sm text-gray-600">You cannot change your answers after submitting. Time left: {formatDuration(remaining)}.</p>
            <table className="mt-4 w-full text-sm border border-gray-200">
              <tbody>
                {[
                  ["Answered", counts.answered + counts.answered_marked, "#3CB44B"],
                  ["Not answered", counts.not_answered, "#E4572E"],
                  ["Marked for review", counts.marked + counts.answered_marked, "#5A2CA0"],
                  ["Not visited", counts.not_visited, "#4A4A4A"],
                ].map(([k, v, c]) => (
                  <tr key={k as string} className="border-b border-gray-200">
                    <td className="px-3 py-2 text-gray-700">{k}</td>
                    <td className="px-3 py-2 text-right font-bold" style={{ color: c as string }}>{v}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {submitError && <p className="mt-4 text-sm text-red-600">{submitError}</p>}
            <div className="mt-6 flex justify-end gap-2">
              <button onClick={() => setConfirming(false)} className="px-4 py-2 rounded text-sm font-medium border-2 border-gray-300 text-gray-700" disabled={submitting}>
                Keep working
              </button>
              <button onClick={submit} className="px-4 py-2 rounded text-sm font-medium text-white" style={{ backgroundColor: "#2F5FA7" }} disabled={submitting}>
                {submitting ? <><Loader2 size={14} className="inline animate-spin" /> Submitting</> : "Submit now"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Auto-submit overlay */}
      {submitting && !confirming && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/70">
          <div className="text-center text-white">
            <Loader2 className="mx-auto animate-spin" size={32} />
            <p className="mt-3 font-semibold">Time is up. Submitting your answers...</p>
            {submitError && <><p className="mt-2 text-sm text-red-300">{submitError}</p><button className="mt-4 rounded bg-white px-4 py-2 text-sm font-semibold text-[#2F5FA7]" onClick={submit}>Retry</button></>}
          </div>
        </div>
      )}
    </div>
  );
}
