"use client";

import { useEffect, useState } from "react";
import { ImagePlus, Plus, Trash2 } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { errorMessage, questionTypeLabel } from "@/lib/format";
import type { QuestionType } from "@/lib/types";
import { MathText } from "@/components/MathText";

interface ContestRow { id: string; title: string }
interface SectionRow { id: string; name: string; subject: string }
interface Draft {
  id?: string;
  contest_id: string;
  section_id: string;
  question_number: string;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
  question_type: QuestionType;
  text: string;
  image_url: string;
  positive_marks: number;
  negative_marks: number;
  partial_marking: boolean;
  visibility: "public" | "contest" | "draft";
  options: { label: string; text: string; image_url: string }[];
  correct_labels: string[];
  answer_min: string;
  answer_max: string;
  accepted_values: string;
  solution_text: string;
  source: string;
}
interface ListRow { id: string; question_number: number | null; subject: string; question_type: QuestionType; text: string }

const blank = (contestId: string): Draft => ({
  contest_id: contestId, section_id: "", question_number: "", subject: "Physics", chapter: "", topic: "", difficulty: "medium",
  question_type: "single", text: "", image_url: "", positive_marks: 4, negative_marks: 1, partial_marking: false,
  visibility: contestId ? "contest" : "public",
  options: ["A", "B", "C", "D"].map((label) => ({ label, text: "", image_url: "" })),
  correct_labels: [], answer_min: "", answer_max: "", accepted_values: "", solution_text: "", source: "",
});

export function QuestionsAdmin() {
  const supabase = supabaseBrowser();
  const [contests, setContests] = useState<ContestRow[]>([]);
  const [contestId, setContestId] = useState<string>("");
  const [sections, setSections] = useState<SectionRow[]>([]);
  const [list, setList] = useState<ListRow[]>([]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    supabase.from("contests").select("id, title").order("created_at", { ascending: false }).then(({ data }) => {
      const rows = (data as ContestRow[]) ?? [];
      setContests(rows);
      if (rows[0]) setContestId(rows[0].id);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadList(cid = contestId) {
    let query = supabase.from("questions").select("id, question_number, subject, question_type, text").order("question_number");
    query = cid ? query.eq("contest_id", cid) : query.is("contest_id", null);
    const [{ data }, { data: secs }] = await Promise.all([
      query,
      cid ? supabase.from("contest_sections").select("id, name, subject").eq("contest_id", cid).order("section_order") : Promise.resolve({ data: [] }),
    ]);
    setList((data as ListRow[]) ?? []);
    setSections((secs as SectionRow[]) ?? []);
  }
  useEffect(() => {
    loadList();
    setDraft(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contestId]);

  async function open(id: string) {
    setMsg(null);
    const { data, error } = await supabase
      .from("questions")
      .select("*, question_options(label, text, image_url), question_keys(*), question_solutions(*)")
      .eq("id", id)
      .single();
    if (error || !data) return setMsg({ ok: false, text: errorMessage(error) });
    const k = (Array.isArray(data.question_keys) ? data.question_keys[0] : data.question_keys) ?? {};
    const s = (Array.isArray(data.question_solutions) ? data.question_solutions[0] : data.question_solutions) ?? {};
    setDraft({
      id: data.id, contest_id: data.contest_id ?? "", section_id: data.section_id ?? "", question_number: data.question_number?.toString() ?? "",
      subject: data.subject, chapter: data.chapter, topic: data.topic, difficulty: data.difficulty, question_type: data.question_type,
      text: data.text, image_url: data.image_url ?? "", positive_marks: Number(data.positive_marks), negative_marks: Number(data.negative_marks),
      partial_marking: data.partial_marking, visibility: data.visibility, source: data.source,
      options: (data.question_options as Draft["options"]).map((o) => ({ ...o, image_url: o.image_url ?? "" })).sort((a, b) => a.label.localeCompare(b.label)),
      correct_labels: k.correct_labels ?? [], answer_min: k.answer_min?.toString() ?? "", answer_max: k.answer_max?.toString() ?? "",
      accepted_values: (k.accepted_values ?? []).join(", "), solution_text: s.solution_text ?? "",
    });
  }

  async function save() {
    if (!draft) return;
    setMsg(null);
    const choice = draft.question_type === "single" || draft.question_type === "multiple";
    if (!draft.text.trim()) return setMsg({ ok: false, text: "The question text is empty." });
    if (choice && draft.correct_labels.length === 0) return setMsg({ ok: false, text: "Mark at least one correct option." });
    if (draft.question_type === "single" && draft.correct_labels.length > 1) return setMsg({ ok: false, text: "Single correct questions need exactly one correct option." });
    if (!choice && draft.answer_min === "" && draft.accepted_values.trim() === "") return setMsg({ ok: false, text: "Enter the answer (or accepted values)." });
    const payload = {
      ...draft,
      options: choice ? draft.options : [],
      correct_labels: choice ? draft.correct_labels : [],
      answer_max: draft.answer_max || draft.answer_min,
      accepted_values: draft.accepted_values.split(",").map((v) => v.trim()).filter(Boolean),
      tags: [],
    };
    const { data, error } = await supabase.rpc("admin_save_question", { p: payload });
    if (error) return setMsg({ ok: false, text: errorMessage(error) });
    setDraft({ ...draft, id: data as string });
    setMsg({ ok: true, text: "Saved." });
    loadList();
  }

  async function remove() {
    if (!draft?.id || !confirm("Delete this question? Students' answers to it are deleted too.")) return;
    const { error } = await supabase.from("questions").delete().eq("id", draft.id);
    if (error) return setMsg({ ok: false, text: errorMessage(error) });
    setDraft(null);
    loadList();
  }

  async function upload(file: File, apply: (url: string) => void) {
    if (!file.type.startsWith("image/") || file.size > 2_000_000) return setMsg({ ok: false, text: "Use an image under 2 MB." });
    setUploading(true);
    const path = `${crypto.randomUUID()}.${(file.name.split(".").pop() ?? "png").replace(/[^a-z0-9]/gi, "").slice(0, 5)}`;
    const { error } = await supabase.storage.from("question-images").upload(path, file, { contentType: file.type });
    setUploading(false);
    if (error) return setMsg({ ok: false, text: errorMessage(error) });
    apply(supabase.storage.from("question-images").getPublicUrl(path).data.publicUrl);
  }

  const set = (changes: Partial<Draft>) => draft && setDraft({ ...draft, ...changes });
  const choice = draft && (draft.question_type === "single" || draft.question_type === "multiple");

  return (
    <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
      <div className="space-y-3">
        <select className="input" value={contestId} onChange={(e) => setContestId(e.target.value)}>
          {contests.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
          <option value="">Question bank (no contest)</option>
        </select>
        <button onClick={() => { setMsg(null); setDraft(blank(contestId)); }} className="btn btn-primary w-full"><Plus size={16} /> New question</button>
        <div className="card max-h-[70vh] divide-y divide-line overflow-y-auto">
          {list.map((q) => (
            <button key={q.id} onClick={() => open(q.id)} className={`block w-full p-3 text-left text-xs hover:bg-panel-2 ${draft?.id === q.id ? "bg-panel-2" : ""}`}>
              <p className="font-semibold">{q.subject} · Q{q.question_number ?? "-"} <span className="font-normal text-muted">· {questionTypeLabel(q.question_type)}</span></p>
              <p className="mt-1 line-clamp-2 text-muted">{q.text.replace(/[$\\{}]/g, "")}</p>
            </button>
          ))}
          {list.length === 0 && <p className="p-4 text-sm text-muted">No questions here yet.</p>}
        </div>
      </div>

      {draft && (
        <div className="grid gap-6 2xl:grid-cols-2">
          <div className="card space-y-4 p-6">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <div><label className="label">Subject</label><input className="input" value={draft.subject} onChange={(e) => set({ subject: e.target.value })} /></div>
              <div><label className="label">Number</label><input className="input" type="number" value={draft.question_number} onChange={(e) => set({ question_number: e.target.value })} /></div>
              <div><label className="label">Type</label>
                <select className="input" value={draft.question_type} onChange={(e) => set({ question_type: e.target.value as QuestionType, partial_marking: e.target.value === "multiple" })}>
                  <option value="single">Single correct</option><option value="multiple">Multiple correct</option>
                  <option value="integer">Integer</option><option value="numerical">Numerical</option>
                </select></div>
              <div><label className="label">Difficulty</label>
                <select className="input" value={draft.difficulty} onChange={(e) => set({ difficulty: e.target.value as Draft["difficulty"] })}>
                  <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
                </select></div>
              <div><label className="label">Chapter</label><input className="input" value={draft.chapter} onChange={(e) => set({ chapter: e.target.value })} /></div>
              <div><label className="label">Topic</label><input className="input" value={draft.topic} onChange={(e) => set({ topic: e.target.value })} /></div>
              <div><label className="label">+ marks</label><input className="input" type="number" step="0.5" value={draft.positive_marks} onChange={(e) => set({ positive_marks: Number(e.target.value) })} /></div>
              <div><label className="label">− marks</label><input className="input" type="number" step="0.5" min={0} value={draft.negative_marks} onChange={(e) => set({ negative_marks: Number(e.target.value) })} /></div>
              {sections.length > 0 && (
                <div className="col-span-2"><label className="label">Section</label>
                  <select className="input" value={draft.section_id} onChange={(e) => set({ section_id: e.target.value })}>
                    <option value="">None</option>
                    {sections.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select></div>
              )}
              <div className="col-span-2"><label className="label">Visibility</label>
                <select className="input" value={draft.visibility} onChange={(e) => set({ visibility: e.target.value as Draft["visibility"] })}>
                  <option value="contest">Contest only (practice pool after it ends)</option>
                  <option value="public">Public (practice pool now)</option>
                  <option value="draft">Draft (never in practice)</option>
                </select></div>
            </div>
            {draft.question_type === "multiple" && (
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.partial_marking} onChange={(e) => set({ partial_marking: e.target.checked })} /> JEE Advanced partial marking</label>
            )}
            <div>
              <label className="label">Question (Markdown, LaTeX between $...$)</label>
              <textarea className="input font-mono" rows={6} value={draft.text} onChange={(e) => set({ text: e.target.value })} />
              <div className="mt-2 flex items-center gap-3">
                <label className="btn btn-ghost cursor-pointer !py-1.5 text-xs"><ImagePlus size={14} /> {uploading ? "Uploading..." : "Figure"}
                  <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], (url) => set({ image_url: url }))} />
                </label>
                {draft.image_url && <button className="text-xs text-red-300" onClick={() => set({ image_url: "" })}>Remove figure</button>}
              </div>
            </div>

            {choice ? (
              <div className="space-y-2">
                <p className="label">Options (tick the correct ones)</p>
                {draft.options.map((o, i) => (
                  <div key={o.label} className="flex items-start gap-2">
                    <input type={draft.question_type === "single" ? "radio" : "checkbox"} name="correct" className="mt-3"
                      checked={draft.correct_labels.includes(o.label)}
                      onChange={() => set({ correct_labels: draft.question_type === "single" ? [o.label] : draft.correct_labels.includes(o.label) ? draft.correct_labels.filter((l) => l !== o.label) : [...draft.correct_labels, o.label].sort() })} />
                    <span className="mt-2.5 w-5 font-bold">{o.label}</span>
                    <textarea className="input font-mono" rows={1} value={o.text} onChange={(e) => {
                      const options = [...draft.options];
                      options[i] = { ...o, text: e.target.value };
                      set({ options });
                    }} />
                    <label className="btn btn-ghost cursor-pointer !px-2.5" title="Option image"><ImagePlus size={14} />
                      <input type="file" accept="image/*" className="hidden" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0], (url) => {
                        const options = [...draft.options];
                        options[i] = { ...o, image_url: url };
                        set({ options });
                      })} />
                    </label>
                  </div>
                ))}
                {draft.options.length < 8 && (
                  <button className="text-xs text-accent" onClick={() => set({ options: [...draft.options, { label: "ABCDEFGH"[draft.options.length], text: "", image_url: "" }] })}>+ Add option</button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                <div><label className="label">Answer (min)</label><input className="input" value={draft.answer_min} onChange={(e) => set({ answer_min: e.target.value })} /></div>
                <div><label className="label">Answer (max)</label><input className="input" placeholder="same as min" value={draft.answer_max} onChange={(e) => set({ answer_max: e.target.value })} /></div>
                <div><label className="label">Or accepted values</label><input className="input" placeholder="80, 150, 220" value={draft.accepted_values} onChange={(e) => set({ accepted_values: e.target.value })} /></div>
              </div>
            )}

            <div><label className="label">Solution (Markdown + LaTeX)</label><textarea className="input font-mono" rows={4} value={draft.solution_text} onChange={(e) => set({ solution_text: e.target.value })} /></div>
            <div><label className="label">Source</label><input className="input" value={draft.source} onChange={(e) => set({ source: e.target.value })} /></div>
            {msg && <p className={`text-sm ${msg.ok ? "text-green-300" : "text-red-300"}`}>{msg.text}</p>}
            <div className="flex gap-2">
              <button onClick={save} className="btn btn-primary">Save question</button>
              {draft.id && <button onClick={remove} className="btn btn-danger ml-auto"><Trash2 size={16} /> Delete</button>}
            </div>
          </div>

          <div className="card h-fit p-6">
            <p className="label">Live preview</p>
            <MathText text={draft.text || "_Question text..._"} />
            {draft.image_url && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={draft.image_url} alt="" className="question-figure mt-3 max-h-72" />
            )}
            {choice && (
              <div className="mt-4 space-y-2">
                {draft.options.map((o) => (
                  <div key={o.label} className={`flex gap-3 rounded-lg border p-3 ${draft.correct_labels.includes(o.label) ? "border-green-600" : "border-line"}`}>
                    <span className="font-bold">{o.label}</span>
                    <div className="flex-1">
                      <MathText text={o.text} />
                      {o.image_url && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={o.image_url} alt="" className="question-figure mt-1 max-h-32" />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {draft.solution_text && <div className="mt-4 rounded-lg bg-panel-2 p-3 text-sm"><MathText text={draft.solution_text} /></div>}
          </div>
        </div>
      )}
    </div>
  );
}
