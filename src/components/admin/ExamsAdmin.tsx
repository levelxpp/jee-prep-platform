"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";

interface Exam { id: string; slug: string; name: string; icon: string; description: string; is_active: boolean }

export function ExamsAdmin() {
  const supabase = supabaseBrowser();
  const [exams, setExams] = useState<Exam[]>([]);
  const [form, setForm] = useState({ slug: "", name: "", icon: "📘", description: "" });
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const { data } = await supabase.from("exams").select("*").order("created_at");
    setExams((data as Exam[]) ?? []);
  }
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.from("exams").insert(form);
    if (error) return setError(errorMessage(error));
    setForm({ slug: "", name: "", icon: "📘", description: "" });
    setError(null);
    load();
  }

  async function toggle(x: Exam) {
    await supabase.from("exams").update({ is_active: !x.is_active }).eq("id", x.id);
    load();
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="card divide-y divide-line">
        {exams.map((x) => (
          <div key={x.id} className="flex items-center gap-3 p-4 text-sm">
            <span className="text-xl">{x.icon}</span>
            <span className="flex-1"><span className="font-semibold">{x.name}</span> <span className="text-muted">/{x.slug}</span></span>
            <button onClick={() => toggle(x)} className={`chip ${x.is_active ? "!text-green-300" : ""}`}>{x.is_active ? "Active" : "Hidden"}</button>
          </div>
        ))}
      </div>
      <form onSubmit={create} className="card space-y-3 p-6">
        <h3 className="font-bold">New exam</h3>
        <input className="input" required placeholder="slug, e.g. neet" pattern="[a-z0-9-]{2,40}" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
        <input className="input" required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <input className="input" placeholder="Icon (emoji)" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} />
        <textarea className="input" placeholder="Description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button className="btn btn-primary">Create exam</button>
      </form>
    </div>
  );
}
