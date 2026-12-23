"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { MathText } from "@/components/MathText";
import { supabaseBrowser } from "@/lib/supabase/client";
import { accClass, drillAccuracy, errorText, fmt, shortSubject, subjectClass } from "../../data";

type Q = {
  id: string; n: number; subject: string; chapter: string; topic: string; type: "single" | "multiple" | "integer" | "numerical";
  difficulty: string; text: string; image_url: string | null; source: string; positive: number; negative: number;
  options: { label: string; text: string; image_url: string | null }[];
  selected: string[]; numerical: string | null; time_ms: number;
  outcome: string | null; marks: number | null; rating_delta: number | null; correct_labels: string[] | null;
  answer: string | null; solution: string | null;
};
type Drill = {
  id: string; number: number; title: string; subjects: string[]; chapters: string[]; duration_min: number;
  started_at: string; finished_at: string | null; server_now: string;
  correct: number; incorrect: number; partial: number; skipped: number; marks: number; max_marks: number; questions: Q[];
};

const sb = () => supabaseBrowser();

export default function DrillPage() {
  const { id } = useParams<{ id: string }>();
  const [drill, setDrill] = useState<Drill | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(async () => {
    const { data, error } = await sb().rpc("drill_get", { p_drill: id });
    if (error) setErr(errorText(error)); else setDrill(data as Drill);
  }, [id]);
  useEffect(() => { load(); }, [load]);

  if (err) return <div className="card"><div className="card-body"><div className="err" style={{ margin: 0 }}>{err}</div><Link className="btn-secondary" style={{ display: "inline-flex" }} href="/ultimate/drill">Back to Strike Zone</Link></div></div>;
  if (!drill) return <div className="loading">Loading drill…</div>;
  return drill.finished_at ? <Suspense fallback={null}><Review drill={drill} /></Suspense> : <Runner drill={drill} onDone={setDrill} />;
}

/* ------------------------------------------------------------------ running a drill */

function Runner({ drill, onDone }: { drill: Drill; onDone: (d: Drill) => void }) {
  const [answers, setAnswers] = useState(() => Object.fromEntries(drill.questions.map((q) => [q.id, { selected: q.selected ?? [], numerical: q.numerical ?? "", time: q.time_ms ?? 0 }])));
  const [cur, setCur] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const shownAt = useRef(0);
  const answersRef = useRef(answers);
  const dirty = useRef<Set<string>>(new Set());

  // deadline from the server clock, so a wrong phone clock cannot add time
  const [skew] = useState(() => new Date(drill.server_now).getTime() - Date.now());
  const deadline = drill.duration_min ? new Date(drill.started_at).getTime() + drill.duration_min * 60000 : null;
  const [now, setNow] = useState(() => Date.now() + skew);
  useEffect(() => { const t = setInterval(() => setNow(Date.now() + skew), 500); return () => clearInterval(t); }, [skew]);
  const left = deadline ? Math.max(0, deadline - now) : null;
  const elapsed = Math.max(0, now - new Date(drill.started_at).getTime());

  useEffect(() => { shownAt.current = Date.now(); }, [cur]);

  const q = drill.questions[cur];

  const flush = useCallback(async (qid: string) => {
    const a = answersRef.current[qid];
    const { error } = await sb().rpc("drill_save", {
      p_drill: drill.id, p_question: qid, p_selected: a.selected, p_numerical: a.numerical || null, p_time_ms: Math.round(a.time),
    });
    if (error) setSaveErr(errorText(error)); else { setSaveErr(""); dirty.current.delete(qid); }
  }, [drill.id]);

  // time spent on the question being left is added before saving it
  const leave = useCallback(() => {
    const spent = Date.now() - shownAt.current;
    shownAt.current = Date.now();
    const qid = drill.questions[cur].id;
    setAnswers((s) => {
      const next = { ...s, [qid]: { ...s[qid], time: s[qid].time + spent } };
      answersRef.current = next;
      return next;
    });
    dirty.current.add(qid);
    return flush(qid);
  }, [cur, drill.questions, flush]);

  function go(i: number) {
    if (i === cur || i < 0 || i >= drill.questions.length) return;
    leave();
    setCur(i);
  }

  function setAnswer(patch: Partial<{ selected: string[]; numerical: string }>) {
    setAnswers((s) => {
      const next = { ...s, [q.id]: { ...s[q.id], ...patch } };
      answersRef.current = next;
      return next;
    });
    dirty.current.add(q.id);
  }
  // save shortly after a change
  useEffect(() => {
    if (!dirty.current.has(q.id)) return;
    const t = setTimeout(() => flush(q.id), 600);
    return () => clearTimeout(t);
  }, [answers, q.id, flush]);

  const submit = useCallback(async () => {
    if (submitting) return;
    setSubmitting(true);
    await leave();
    for (const qid of Array.from(dirty.current)) await flush(qid);
    const { data, error } = await sb().rpc("drill_finish", { p_drill: drill.id });
    if (error) { setSaveErr(errorText(error)); setSubmitting(false); return; }
    window.scrollTo(0, 0);
    onDone(data as Drill);
  }, [submitting, leave, flush, drill.id, onDone]);

  useEffect(() => { if (left === 0 && !submitting) submit(); }, [left, submitting, submit]);

  const a = answers[q.id];
  const isAnswered = (qid: string) => answers[qid].selected.length > 0 || answers[qid].numerical.trim() !== "";
  const done = drill.questions.filter((x) => isAnswered(x.id)).length;
  const mm = (ms: number) => { const s = Math.floor(ms / 1000); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const ss = s % 60; return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(ss).padStart(2, "0")}`; };

  return (
    <>
      <div className="run-top">
        <div>
          <div className="page-label" style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", color: "#6b7280", textTransform: "uppercase" }}>Test #{drill.number}</div>
          <div className="page-title" style={{ fontSize: 26 }}>{drill.title}</div>
          <div className="page-sub">{done} of {drill.questions.length} answered · answers are saved as you go</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div className={`timer${left != null && left < 60000 ? " low" : ""}`}>
            <i className="ti ti-clock" />{left != null ? mm(left) : mm(elapsed)}
          </div>
          <button className="go-btn go-btn-blue" onClick={() => setConfirm(true)} disabled={submitting}>{submitting ? "Submitting…" : "Submit"}</button>
        </div>
      </div>

      {saveErr && <div className="err">{saveErr}</div>}

      <div className="run-grid">
        <div className="card"><div className="card-body">
          <QuestionHead q={q} />
          <QuestionBody q={q} />

          {(q.type === "single" || q.type === "multiple") ? (
            <Options q={q} selected={a.selected} onPick={(l) => setAnswer({ selected: q.type === "single" ? (a.selected[0] === l ? [] : [l]) : (a.selected.includes(l) ? a.selected.filter((x) => x !== l) : [...a.selected, l].sort()) })} />
          ) : (
            <div>
              <input className="num-in" inputMode="decimal" placeholder={q.type === "integer" ? "Enter an integer" : "Enter a number"}
                     value={a.numerical} onChange={(e) => setAnswer({ numerical: e.target.value.replace(/[^0-9.\-]/g, "") })} />
            </div>
          )}
          {q.type === "multiple" && <div style={{ fontSize: 11, color: "#6b7280", marginTop: 8 }}>One or more options can be correct.</div>}

          <div className="run-nav">
            <button className="btn-secondary" onClick={() => go(cur - 1)} disabled={cur === 0}><i className="ti ti-arrow-left" /> Previous</button>
            <div style={{ display: "flex", gap: 6 }}>
              {isAnswered(q.id) && <button className="btn-secondary" onClick={() => setAnswer({ selected: [], numerical: "" })}>Clear</button>}
              {cur < drill.questions.length - 1
                ? <button className="btn-primary" onClick={() => go(cur + 1)}>Save &amp; Next <i className="ti ti-arrow-right" /></button>
                : <button className="btn-primary" onClick={() => setConfirm(true)}>Finish <i className="ti ti-flag" /></button>}
            </div>
          </div>
        </div></div>

        <div className="card"><div className="card-body">
          <div className="filter-label" style={{ marginBottom: 10 }}><i className="ti ti-layout-grid" /> Questions</div>
          <div className="palette">
            {drill.questions.map((x, i) => (
              <button key={x.id} className={`pal${isAnswered(x.id) ? " done" : ""}${i === cur ? " cur" : ""}`} onClick={() => go(i)}>{i + 1}</button>
            ))}
          </div>
          <div style={{ fontSize: 11, color: "#6b7280", marginTop: 12, lineHeight: 1.6 }}>
            Marking: +{fmt(q.positive)}{q.negative ? ` / −${fmt(q.negative)}` : ""} for this question.<br />
            {drill.duration_min ? "The drill submits itself when time runs out." : "Untimed drill: submit whenever you are done."}
          </div>
        </div></div>
      </div>

      {confirm && (
        <div className="overlay" onClick={(e) => { if (e.target === e.currentTarget) setConfirm(false); }}>
          <div className="overlay-box" style={{ width: 400 }}>
            <div className="overlay-title">Submit drill?</div>
            <div className="ov-stat"><span className="ov-lbl">Answered</span><span className="ov-val">{done}</span></div>
            <div className="ov-stat"><span className="ov-lbl">Not answered (counted as skipped)</span><span className="ov-val">{drill.questions.length - done}</span></div>
            <div style={{ display: "flex", gap: 8, marginTop: 16 }}>
              <button className="btn-secondary" style={{ flex: 1, justifyContent: "center", padding: 10 }} onClick={() => setConfirm(false)}>Keep going</button>
              <button className="launch" style={{ flex: 1, padding: 10 }} onClick={() => { setConfirm(false); submit(); }}>Submit</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// Image questions (PYQs) carry only a placeholder caption as text, so the image is enough.
function QuestionBody({ q }: { q: Q }) {
  const placeholder = Boolean(q.image_url) && /^\*\*JEE Main PYQ\*\* · /.test(q.text);
  return (
    <>
      {!placeholder && <MathText text={q.text} className="q-text" />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {q.image_url && <img className="q-img" src={q.image_url} alt={`Question ${q.n}`} />}
    </>
  );
}

function QuestionHead({ q }: { q: Q }) {
  return (
    <div className="q-meta">
      <span className="act-chip" style={{ background: "#1a5fa5", color: "#fff" }}>Q{q.n}</span>
      <span className={`act-chip ${subjectClass(q.subject)}`}>{shortSubject(q.subject)}</span>
      <span className="act-chip">{q.chapter}</span>
      <span className="act-chip src">{q.source.replace(/,\s*Q\d+$/, "")}</span>
      <span className="act-chip">{q.type === "single" ? "Single correct" : q.type === "multiple" ? "Multi correct" : q.type === "integer" ? "Integer" : "Numerical"}</span>
    </div>
  );
}

function Options({ q, selected, onPick, review }: { q: Q; selected: string[]; onPick?: (l: string) => void; review?: boolean }) {
  const lettersOnly = q.options.every((o) => o.text === `Option ${o.label}` && !o.image_url);
  return (
    <div className={`opts${lettersOnly ? " grid4" : ""}`}>
      {q.options.map((o) => {
        const sel = selected.includes(o.label);
        const right = review && (q.correct_labels ?? []).includes(o.label);
        const cls = review ? (right ? " right" : sel ? " wrong" : "") : sel ? " sel" : "";
        return (
          <button key={o.label} className={`opt${cls}`} onClick={() => onPick?.(o.label)} disabled={review} style={review ? { cursor: "default" } : undefined}>
            <span className="opt-l">{o.label}</span>
            {lettersOnly ? <span style={{ fontWeight: 600 }}>Option {o.label}</span> : (
              <span style={{ flex: 1, minWidth: 0 }}>
                <MathText text={o.text} />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {o.image_url && <img src={o.image_url} alt={`Option ${o.label}`} style={{ maxWidth: "100%", marginTop: 6 }} />}
              </span>
            )}
            {review && right && <i className="ti ti-check" style={{ color: "#0f7a4a", marginLeft: "auto" }} />}
            {review && sel && !right && <i className="ti ti-x" style={{ color: "#c0392b", marginLeft: "auto" }} />}
          </button>
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ analysis and solutions */

function Review({ drill }: { drill: Drill }) {
  const params = useSearchParams();
  const [cur, setCur] = useState(0);
  const solRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (params.get("view") === "solutions") solRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [params]);

  const qs = drill.questions;
  const pct = drillAccuracy(drill);
  const delta = qs.reduce((a, q) => a + (q.rating_delta ?? 0), 0);
  const rated = qs.some((q) => q.rating_delta != null);
  const time = qs.reduce((a, q) => a + (q.time_ms || 0), 0);
  const mins = (ms: number) => (ms < 60000 ? `${Math.round(ms / 1000)}s` : `${Math.floor(ms / 60000)}m ${Math.round((ms % 60000) / 1000)}s`);
  const tried = qs.filter((q) => q.outcome && q.outcome !== "unattempted");
  const avg = tried.length ? tried.reduce((a, q) => a + q.time_ms, 0) / tried.length : 0;

  const byChapter = useMemo(() => {
    const m = new Map<string, { subject: string; chapter: string; c: number; w: number; s: number; delta: number; rated: boolean }>();
    for (const q of qs) {
      const k = `${q.subject}|${q.chapter}`;
      const r = m.get(k) ?? { subject: q.subject, chapter: q.chapter, c: 0, w: 0, s: 0, delta: 0, rated: false };
      if (q.outcome === "correct") r.c++; else if (q.outcome === "unattempted") r.s++; else r.w++;
      if (q.rating_delta != null) { r.delta += q.rating_delta; r.rated = true; }
      m.set(k, r);
    }
    return Array.from(m.values()).sort((a, b) => (a.c / Math.max(1, a.c + a.w)) - (b.c / Math.max(1, b.c + b.w)));
  }, [qs]);

  const q = qs[cur];
  const verdictText: Record<string, string> = { correct: "Correct", incorrect: "Incorrect", partial: "Partially correct", unattempted: "Skipped" };

  return (
    <>
      <div className="page-header">
        <div>
          <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.08em", color: "#6b7280", textTransform: "uppercase", marginBottom: 3 }}>Test #{drill.number} · Analysis</div>
          <div className="page-title">{drill.title}</div>
          <div className="page-sub">Submitted {new Date(drill.finished_at!).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</div>
        </div>
        <div className="stat-strip">
          <div className="sc sc-locked"><div className="sc-n b">{fmt(drill.marks)}<span style={{ fontSize: 12, color: "#9ca3af" }}> / {fmt(drill.max_marks)}</span></div><div className="sc-l">Score</div></div>
          <div className="sc"><div className={`sc-n ${accClass(pct)}`}>{pct}%</div><div className="sc-l">Accuracy</div></div>
          <div className="sc"><div className="sc-n g">{drill.correct}</div><div className="sc-l">Correct</div></div>
          <div className="sc"><div className="sc-n r">{drill.incorrect + drill.partial}</div><div className="sc-l">Incorrect</div></div>
          <div className="sc"><div className="sc-n a">{drill.skipped}</div><div className="sc-l">Skipped</div></div>
          {rated && <div className="sc sc-locked"><div className={`sc-n ${delta >= 0 ? "g" : "r"}`}>{delta >= 0 ? `+${delta}` : delta}</div><div className="sc-l">Rating change</div></div>}
        </div>
      </div>

      <div className="stats-rating-row">
        <div className="gcard">
          <div className="card-section-label">Breakdown</div>
          <div className="card-title">By chapter</div>
          {byChapter.map((r) => {
            const p = r.c + r.w ? Math.round((100 * r.c) / (r.c + r.w)) : 0;
            return (
              <div key={r.subject + r.chapter} className="stat-line">
                <span className="lbl">{r.chapter} <span style={{ color: "#9ca3af", fontSize: 11 }}>· {shortSubject(r.subject)}</span></span>
                <span className="val">
                  <span className="green">{r.c}</span> / <span className="red">{r.w}</span> / <span className="amber">{r.s}</span>
                  <span className={accClass(p)} style={{ marginLeft: 8 }}>{r.c + r.w ? `${p}%` : "—"}</span>
                  {r.rated && <span className={r.delta >= 0 ? "g" : "r"} style={{ marginLeft: 8, fontSize: 11 }}>{r.delta >= 0 ? `+${r.delta}` : r.delta}</span>}
                </span>
              </div>
            );
          })}
          <div style={{ fontSize: 10, color: "#9ca3af", marginTop: 8 }}>correct / wrong / skipped · accuracy · rating change. Weakest chapters first.</div>
        </div>
        <div className="gcard">
          <div className="card-section-label">Time</div>
          <div className="card-title">How you spent it</div>
          <div className="stat-line"><span className="lbl">Total time on questions</span><span className="val">{mins(time)}</span></div>
          <div className="stat-line"><span className="lbl">Average per attempted question</span><span className="val">{tried.length ? mins(avg) : "—"}</span></div>
          <div className="stat-line"><span className="lbl">Fastest correct</span><span className="val green">{(() => { const c = qs.filter((x) => x.outcome === "correct"); return c.length ? mins(Math.min(...c.map((x) => x.time_ms))) : "—"; })()}</span></div>
          <div className="stat-line"><span className="lbl">Slowest question</span><span className="val amber">{tried.length ? `Q${tried.reduce((m, x) => (x.time_ms > m.time_ms ? x : m)).n} · ${mins(Math.max(...tried.map((x) => x.time_ms)))}` : "—"}</span></div>
          <div className="stat-line"><span className="lbl">Time limit</span><span className="val">{drill.duration_min ? `${drill.duration_min} min` : "Untimed"}</span></div>
          <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
            <Link href="/ultimate/drill" className="launch" style={{ textDecoration: "none", padding: 10, fontSize: 13 }}><i className="ti ti-player-play" /> New drill</Link>
            <Link href="/ultimate" className="detail-btn" style={{ marginTop: 0, textDecoration: "none" }}>Growth dashboard</Link>
          </div>
        </div>
      </div>

      <div ref={solRef} className="run-grid">
        <div className="card"><div className="card-body">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginBottom: 10 }}>
            <span className={`verdict ${q.outcome}`}>{verdictText[q.outcome ?? "unattempted"]}{q.marks ? ` · ${q.marks > 0 ? "+" : ""}${fmt(q.marks)}` : ""}</span>
            <span style={{ fontSize: 11, color: "#6b7280" }}>
              {q.time_ms ? `${mins(q.time_ms)} spent` : ""}{q.rating_delta != null ? ` · rating ${q.rating_delta >= 0 ? "+" : ""}${q.rating_delta}` : ""}
            </span>
          </div>
          <QuestionHead q={q} />
          <QuestionBody q={q} />
          {(q.type === "single" || q.type === "multiple") ? <Options q={q} selected={q.selected ?? []} review /> : (
            <div style={{ marginTop: 14, fontSize: 14 }}>
              <div>Your answer: <b>{q.numerical ?? "—"}</b></div>
              <div style={{ color: "#0f7a4a" }}>Correct answer: <b>{q.answer ?? "—"}</b></div>
            </div>
          )}
          {q.solution && <div className="sol-box"><div className="filter-label" style={{ marginBottom: 6 }}><i className="ti ti-bulb" /> Solution</div><MathText text={q.solution} /></div>}
          <div className="run-nav">
            <button className="btn-secondary" onClick={() => setCur(cur - 1)} disabled={cur === 0}><i className="ti ti-arrow-left" /> Previous</button>
            <button className="btn-primary" onClick={() => setCur(cur + 1)} disabled={cur === qs.length - 1}>Next <i className="ti ti-arrow-right" /></button>
          </div>
        </div></div>
        <div className="card"><div className="card-body">
          <div className="filter-label" style={{ marginBottom: 10 }}><i className="ti ti-file-text" /> Solutions</div>
          <div className="palette">
            {qs.map((x, i) => (
              <button key={x.id} className={`pal ${x.outcome === "correct" ? "ok" : x.outcome === "partial" ? "part" : x.outcome === "incorrect" ? "bad" : ""}${i === cur ? " cur" : ""}`} onClick={() => setCur(i)}>{i + 1}</button>
            ))}
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", fontSize: 10, color: "#6b7280", marginTop: 12 }}>
            <span><span className="hm-sw" style={{ display: "inline-block", background: "#0f7a4a" }} /> Correct</span>
            <span><span className="hm-sw" style={{ display: "inline-block", background: "#c0392b" }} /> Wrong</span>
            <span><span className="hm-sw" style={{ display: "inline-block", background: "#b7770d" }} /> Partial</span>
            <span><span className="hm-sw" style={{ display: "inline-block", background: "#e8eaed" }} /> Skipped</span>
          </div>
        </div></div>
      </div>
    </>
  );
}
