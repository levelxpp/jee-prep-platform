"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { errorMessage, formatDateTime } from "@/lib/format";

interface Exam { id: string; name: string }
interface Contest {
  id: string; exam_id: string; slug: string; title: string; description: string; instructions: string;
  duration_minutes: number; start_time: string | null; end_time: string | null; is_published: boolean;
}
interface Section { id: string; contest_id: string; name: string; subject: string; section_order: number; instructions: string }

const EMPTY: Omit<Contest, "id"> = {
  exam_id: "", slug: "", title: "", description: "", instructions: "", duration_minutes: 180, start_time: null, end_time: null, is_published: false,
};

// datetime-local <-> ISO, in the browser's time zone
const toLocal = (iso: string | null) => (iso ? new Date(new Date(iso).getTime() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : "");
const fromLocal = (v: string) => (v ? new Date(v).toISOString() : null);

export function ContestsAdmin() {
  const supabase = supabaseBrowser();
  const [exams, setExams] = useState<Exam[]>([]);
  const [contests, setContests] = useState<Contest[]>([]);
  const [editing, setEditing] = useState<(Omit<Contest, "id"> & { id?: string }) | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [newSection, setNewSection] = useState({ name: "", subject: "Physics" });
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const [{ data: e }, { data: c }] = await Promise.all([
      supabase.from("exams").select("id, name").order("created_at"),
      supabase.from("contests").select("*").order("created_at", { ascending: false }),
    ]);
    setExams((e as Exam[]) ?? []);
    setContests((c as Contest[]) ?? []);
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadSections(contestId: string) {
    const { data } = await supabase.from("contest_sections").select("*").eq("contest_id", contestId).order("section_order");
    setSections((data as Section[]) ?? []);
  }

  function edit(c: Contest | null) {
    setError(null);
    setEditing(c ? { ...c } : { ...EMPTY, exam_id: exams[0]?.id ?? "" });
    if (c) loadSections(c.id);
    else setSections([]);
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const { id, ...row } = editing;
    if ((row.start_time === null) !== (row.end_time === null)) return setError("Set both start and end time, or neither (always open).");
    const { data, error } = id
      ? await supabase.from("contests").update(row).eq("id", id).select().single()
      : await supabase.from("contests").insert(row).select().single();
    if (error) return setError(errorMessage(error));
    setEditing(data as Contest);
    setError(null);
    load();
  }

  async function addSection() {
    if (!editing?.id || !newSection.name) return;
    await supabase.from("contest_sections").insert({ contest_id: editing.id, ...newSection, section_order: sections.length + 1 });
    setNewSection({ name: "", subject: newSection.subject });
    loadSections(editing.id);
  }

  async function removeContest() {
    if (!editing?.id) return;
    if (!confirm(`Delete "${editing.title}" with all its questions and every attempt on it? This cannot be undone.`)) return;
    const { error } = await supabase.from("contests").delete().eq("id", editing.id);
    if (error) return setError(errorMessage(error));
    setEditing(null);
    load();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
      <div className="space-y-3">
        <button onClick={() => edit(null)} className="btn btn-primary w-full"><Plus size={16} /> New contest</button>
        <div className="card divide-y divide-line">
          {contests.map((c) => (
            <button key={c.id} onClick={() => edit(c)} className={`block w-full p-4 text-left text-sm hover:bg-panel-2 ${editing?.id === c.id ? "bg-panel-2" : ""}`}>
              <p className="font-semibold">{c.title}</p>
              <p className="mt-1 text-xs text-muted">{c.is_published ? "Published" : "Draft"} · {c.start_time ? formatDateTime(c.start_time) : "always open"}</p>
            </button>
          ))}
        </div>
      </div>

      {editing && (
        <div className="space-y-6">
          <form onSubmit={save} className="card grid gap-4 p-6 md:grid-cols-2">
            <div><label className="label">Exam</label>
              <select className="input" value={editing.exam_id} onChange={(e) => setEditing({ ...editing, exam_id: e.target.value })} required>
                {exams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
              </select></div>
            <div><label className="label">Slug (URL)</label><input className="input" required pattern="[a-z0-9-]{2,60}" value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} /></div>
            <div className="md:col-span-2"><label className="label">Title</label><input className="input" required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} /></div>
            <div><label className="label">Duration (minutes)</label><input type="number" min={1} max={600} className="input" value={editing.duration_minutes} onChange={(e) => setEditing({ ...editing, duration_minutes: Number(e.target.value) })} /></div>
            <div className="flex items-end"><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={editing.is_published} onChange={(e) => setEditing({ ...editing, is_published: e.target.checked })} /> Published (visible to students)</label></div>
            <div><label className="label">Live from (leave both empty for always open)</label><input type="datetime-local" className="input" value={toLocal(editing.start_time)} onChange={(e) => setEditing({ ...editing, start_time: fromLocal(e.target.value) })} /></div>
            <div><label className="label">Live until</label><input type="datetime-local" className="input" value={toLocal(editing.end_time)} onChange={(e) => setEditing({ ...editing, end_time: fromLocal(e.target.value) })} /></div>
            <div className="md:col-span-2"><label className="label">Description</label><textarea className="input" rows={2} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} /></div>
            <div className="md:col-span-2"><label className="label">Instructions (Markdown)</label><textarea className="input font-mono" rows={4} value={editing.instructions} onChange={(e) => setEditing({ ...editing, instructions: e.target.value })} /></div>
            {error && <p className="text-sm text-red-300 md:col-span-2">{error}</p>}
            <div className="flex gap-2 md:col-span-2">
              <button className="btn btn-primary">{editing.id ? "Save changes" : "Create contest"}</button>
              {editing.id && <button type="button" onClick={removeContest} className="btn btn-danger ml-auto">Delete</button>}
            </div>
          </form>

          {editing.id && (
            <div className="card p-6">
              <h3 className="font-bold">Sections</h3>
              <p className="mt-1 text-xs text-muted">Questions are ordered by section, then question number.</p>
              <ul className="mt-3 space-y-1 text-sm">
                {sections.map((s) => <li key={s.id} className="flex gap-2"><span className="text-muted">{s.section_order}.</span> {s.name} <span className="text-muted">({s.subject})</span></li>)}
              </ul>
              <div className="mt-4 flex flex-wrap gap-2">
                <input className="input !w-64" placeholder="Section name" value={newSection.name} onChange={(e) => setNewSection({ ...newSection, name: e.target.value })} />
                <input className="input !w-40" placeholder="Subject" value={newSection.subject} onChange={(e) => setNewSection({ ...newSection, subject: e.target.value })} />
                <button type="button" onClick={addSection} className="btn btn-ghost">Add section</button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
