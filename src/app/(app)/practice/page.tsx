"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { BookOpen, Check, Play, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { errorMessage, formatDate, questionTypeLabel, subjectColor } from "@/lib/format";

interface Options {
  total: number;
  subjects: { subject: string; count: number }[];
  chapters: { subject: string; chapter: string; count: number }[];
  difficulties: { difficulty: string; count: number }[];
  types: { type: string; count: number }[];
}
interface PracticeTest { id: string; name: string; question_ids: string[]; duration_minutes: number; created_at: string }

function toggle<T>(list: T[], v: T) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export default function PracticePage() {
  const router = useRouter();
  const supabase = supabaseBrowser();
  const [opts, setOpts] = useState<Options | null>(null);
  const [tests, setTests] = useState<PracticeTest[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [chapters, setChapters] = useState<string[]>([]);
  const [difficulties, setDifficulties] = useState<string[]>([]);
  const [types, setTypes] = useState<string[]>([]);
  const [count, setCount] = useState(15);
  const [minutes, setMinutes] = useState(30);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function loadTests() {
    const { data } = await supabase.from("practice_tests").select("id, name, question_ids, duration_minutes, created_at").order("created_at", { ascending: false }).limit(20);
    setTests((data as PracticeTest[]) ?? []);
  }

  useEffect(() => {
    supabase.rpc("practice_filter_options").then(({ data, error }) => (error ? setError(errorMessage(error)) : setOpts(data as Options)));
    loadTests();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const visibleChapters = useMemo(() => (opts?.chapters ?? []).filter((c) => subjects.length === 0 || subjects.includes(c.subject)), [opts, subjects]);

  async function create() {
    setBusy(true);
    setError(null);
    const { data: testId, error } = await supabase.rpc("create_practice_test", {
      p_name: name || `${subjects.length ? subjects.join(" + ") : "Mixed"} practice`,
      p_subjects: subjects, p_chapters: chapters, p_difficulties: difficulties, p_types: types,
      p_count: count, p_duration_minutes: minutes,
    });
    if (error) {
      setBusy(false);
      return setError(errorMessage(error));
    }
    const { data: attemptId, error: e2 } = await supabase.rpc("start_practice_attempt", { p_practice_test: testId });
    if (e2) {
      setBusy(false);
      return setError(errorMessage(e2));
    }
    router.push(`/attempt/${attemptId}`);
  }

  async function startExisting(id: string) {
    const { data, error } = await supabase.rpc("start_practice_attempt", { p_practice_test: id });
    if (error) return setError(errorMessage(error));
    router.push(`/attempt/${data}`);
  }

  async function remove(id: string) {
    await supabase.from("practice_tests").delete().eq("id", id);
    loadTests();
  }

  if (!opts && !error) return <div className="jg-skel" style={{ height: 420, marginTop: 18 }} />;

  return (
    <>
      <div className="jg-head">
        <div>
          <h1 className="jg-h1">Paper builder</h1>
          <div className="jg-sub">Make a timed paper from {opts?.total ?? 0} questions by subject, chapter, difficulty and type. It opens in the exam interface and lands in Insights.</div>
        </div>
      </div>
      {error && <div className="jg-error" style={{ marginBottom: 16 }}>{error}</div>}
      {opts && (
        <div className="jg-sz" style={{ marginTop: 0 }}>
          <div className="jg-panel">
            <div className="jg-step">
              <div className="jg-step-head"><span className={`jg-step-n${subjects.length ? " done" : ""}`}>1</span><div><div className="jg-step-t">Subjects</div><div className="jg-step-s">{subjects.length ? `${subjects.length} picked` : "All subjects if you pick none"}</div></div></div>
              <div className="jg-src-chips">
                {opts.subjects.map((s) => (
                  <button key={s.subject} onClick={() => { setSubjects(toggle(subjects, s.subject)); setChapters([]); }} className={`jg-src${subjects.includes(s.subject) ? " on" : ""}`}>
                    <span className="jg-dot" style={{ background: subjectColor(s.subject) }} /> {s.subject} <small>{s.count}</small>
                  </button>
                ))}
              </div>
            </div>
            <div className="jg-step">
              <div className="jg-step-head"><span className={`jg-step-n${chapters.length ? " done" : ""}`}>2</span><div><div className="jg-step-t">Chapters</div><div className="jg-step-s">{chapters.length ? `${chapters.length} picked` : "All chapters if you pick none"}</div></div>
                {chapters.length > 0 && <div className="jg-step-act"><button className="jg-btn jg-btn-quiet jg-btn-sm" onClick={() => setChapters([])}>Clear</button></div>}</div>
              <div className="jg-pick-list">
                {visibleChapters.map((c) => {
                  const on = chapters.includes(c.chapter);
                  return (
                    <button key={c.subject + c.chapter} onClick={() => setChapters(toggle(chapters, c.chapter))} className={`jg-pick${on ? " on" : ""}`}>
                      <span className="jg-check">{on && <Check size={12} strokeWidth={3} />}</span>
                      <span className="jg-pick-name">{c.chapter}</span><span className="jg-pick-count">{c.count}</span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="jg-step">
              <div className="jg-step-head"><span className="jg-step-n done">3</span><div><div className="jg-step-t">Difficulty and type</div><div className="jg-step-s">Optional filters</div></div></div>
              <div className="jg-rules">
                <div><span className="jg-label">Difficulty</span><div className="jg-src-chips">
                  {opts.difficulties.map((d) => (
                    <button key={d.difficulty} onClick={() => setDifficulties(toggle(difficulties, d.difficulty))} className={`jg-src${difficulties.includes(d.difficulty) ? " on" : ""}`} style={{ textTransform: "capitalize" }}>{d.difficulty} <small>{d.count}</small></button>
                  ))}</div></div>
                <div><span className="jg-label">Question type</span><div className="jg-src-chips">
                  {opts.types.map((t) => (
                    <button key={t.type} onClick={() => setTypes(toggle(types, t.type))} className={`jg-src${types.includes(t.type) ? " on" : ""}`}>{questionTypeLabel(t.type)} <small>{t.count}</small></button>
                  ))}</div></div>
              </div>
            </div>
          </div>

          <aside className="jg-ticket">
            <div className="jg-ticket-card">
              <div className="jg-ticket-top">
                <small>Your paper</small>
                <div className="jg-ticket-n num">{count}<em>questions</em></div>
              </div>
              <div className="jg-ticket-tear" />
              <div className="jg-ticket-body">
                <label className="jg-label" htmlFor="pp-name">Name (optional)</label>
                <input id="pp-name" className="jg-input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Conics revision" />
                <label className="jg-label" style={{ marginTop: 14 }}>Questions: {count}</label>
                <input type="range" min={1} max={90} value={count} onChange={(e) => setCount(Number(e.target.value))} className="jg-range" aria-label="Questions" />
                <label className="jg-label" style={{ marginTop: 10 }}>Time: {minutes} minutes</label>
                <input type="range" min={5} max={180} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="jg-range" aria-label="Minutes" />
                <button onClick={create} disabled={busy} className="jg-btn jg-btn-primary jg-btn-lg jg-btn-block" style={{ marginTop: 16 }}><Play size={16} /> {busy ? "Building…" : "Start paper"}</button>
                <div className="jg-ticket-note">Questions are picked at random from those that match. Live contest questions are never included.</div>
              </div>
            </div>
          </aside>
        </div>
      )}
      {tests.length > 0 && (
        <section className="jg-panel jg-panel-pad jg-section">
          <div className="jg-panel-head"><div><h2 className="jg-h2">My papers</h2><div className="jg-h2-sub">Results are in <Link href="/history" style={{ color: "var(--brand)", fontWeight: 600 }}>Insights</Link>.</div></div></div>
          <div className="jg-rows">
            {tests.map((t) => (
              <div key={t.id} className="jg-row" style={{ gridTemplateColumns: "46px minmax(0,1fr) auto" }}>
                <span className="jg-row-no"><BookOpen size={18} /></span>
                <div style={{ minWidth: 0 }}><div className="jg-row-title">{t.name}</div><div className="jg-row-meta"><span>{t.question_ids.length} questions</span><span>{t.duration_minutes} min</span><span>{formatDate(t.created_at)}</span></div></div>
                <div className="jg-row-acts">
                  <button onClick={() => startExisting(t.id)} className="jg-btn jg-btn-ghost jg-btn-sm"><Play size={13} /> Start</button>
                  <button onClick={() => remove(t.id)} className="jg-btn jg-btn-quiet jg-btn-sm" aria-label={`Delete ${t.name}`}><Trash2 size={14} /></button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
