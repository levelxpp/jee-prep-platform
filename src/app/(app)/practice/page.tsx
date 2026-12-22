"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Play, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { errorMessage, formatDate, questionTypeLabel, subjectColor } from "@/lib/format";
import { ErrorBox, PageTitle, Spinner } from "@/components/ui";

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

  if (!opts && !error) return <Spinner />;

  return (
    <>
      <PageTitle title="Custom practice" subtitle={`Build a timed test from ${opts?.total ?? 0} questions by subject, chapter, difficulty and type.`} />
      {error && <div className="mb-6"><ErrorBox message={error} /></div>}
      {opts && (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <div className="card space-y-7 p-6">
            <div>
              <p className="label">Subjects</p>
              <div className="flex flex-wrap gap-2">
                {opts.subjects.map((s) => (
                  <button key={s.subject} onClick={() => { setSubjects(toggle(subjects, s.subject)); setChapters([]); }}
                    className={`chip !px-3 !py-1.5 ${subjects.includes(s.subject) ? "!border-accent !text-slate-900" : ""}`}>
                    <span className="h-2 w-2 rounded-full" style={{ background: subjectColor(s.subject) }} /> {s.subject} ({s.count})
                  </button>
                ))}
              </div>
            </div>
            <div>
              <p className="label">Chapters {chapters.length ? `(${chapters.length} selected)` : "(all)"}</p>
              <div className="flex max-h-56 flex-wrap gap-2 overflow-y-auto">
                {visibleChapters.map((c) => (
                  <button key={c.subject + c.chapter} onClick={() => setChapters(toggle(chapters, c.chapter))}
                    className={`chip ${chapters.includes(c.chapter) ? "!border-accent !text-slate-900" : ""}`}>{c.chapter} ({c.count})</button>
                ))}
              </div>
            </div>
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <p className="label">Difficulty</p>
                <div className="flex flex-wrap gap-2">
                  {opts.difficulties.map((d) => (
                    <button key={d.difficulty} onClick={() => setDifficulties(toggle(difficulties, d.difficulty))}
                      className={`chip capitalize ${difficulties.includes(d.difficulty) ? "!border-accent !text-slate-900" : ""}`}>{d.difficulty} ({d.count})</button>
                  ))}
                </div>
              </div>
              <div>
                <p className="label">Question type</p>
                <div className="flex flex-wrap gap-2">
                  {opts.types.map((t) => (
                    <button key={t.type} onClick={() => setTypes(toggle(types, t.type))}
                      className={`chip ${types.includes(t.type) ? "!border-accent !text-slate-900" : ""}`}>{questionTypeLabel(t.type)} ({t.count})</button>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <div className="card h-fit space-y-4 p-6">
            <div><label className="label">Name (optional)</label><input className="input" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Conics revision" /></div>
            <div><label className="label">Questions: {count}</label><input type="range" min={1} max={90} value={count} onChange={(e) => setCount(Number(e.target.value))} className="w-full accent-blue-500" /></div>
            <div><label className="label">Time: {minutes} minutes</label><input type="range" min={5} max={180} step={5} value={minutes} onChange={(e) => setMinutes(Number(e.target.value))} className="w-full accent-blue-500" /></div>
            <button onClick={create} disabled={busy} className="btn btn-primary w-full !py-3"><Play size={16} /> {busy ? "Building..." : "Start practice"}</button>
            <p className="text-xs text-muted">Questions are picked at random from those that match. Live contest questions are never included.</p>
          </div>
        </div>
      )}
      {tests.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 font-bold">My practice tests</h2>
          <div className="card divide-y divide-line">
            {tests.map((t) => (
              <div key={t.id} className="flex items-center gap-3 p-4 text-sm">
                <span className="flex-1 font-medium">{t.name}</span>
                <span className="text-muted">{t.question_ids.length} Q · {t.duration_minutes} min · {formatDate(t.created_at)}</span>
                <button onClick={() => startExisting(t.id)} className="btn btn-ghost !px-3 !py-1.5"><Play size={14} /> Start</button>
                <button onClick={() => remove(t.id)} className="text-muted hover:text-red-400" aria-label="Delete"><Trash2 size={16} /></button>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">Results of practice tests are in <Link href="/history" className="text-accent">My results</Link>.</p>
        </section>
      )}
    </>
  );
}
