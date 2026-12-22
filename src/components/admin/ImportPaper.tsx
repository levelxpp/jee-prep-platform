"use client";

import { useState } from "react";
import { Upload } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { errorMessage } from "@/lib/format";

export function ImportPaper() {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function importJson(paper: unknown) {
    setBusy(true);
    setMsg(null);
    const { error } = await supabaseBrowser().rpc("admin_import_paper", { p: paper });
    setBusy(false);
    if (error) setMsg({ ok: false, text: errorMessage(error) });
    else setMsg({ ok: true, text: "Imported. The paper is now listed under Tests." });
  }

  async function importBundled() {
    const paper = (await import("@/data/papers/jee-advanced-2023-paper-1.json")).default;
    await importJson(paper);
  }

  async function importFile(file: File) {
    try {
      await importJson(JSON.parse(await file.text()));
    } catch {
      setMsg({ ok: false, text: "That file is not valid JSON." });
    }
  }

  return (
    <div className="space-y-6">
      <div className="card p-6">
        <h2 className="font-bold">JEE Advanced 2023 · Paper 1</h2>
        <p className="mt-1 text-sm text-muted">51 questions (Maths, Physics, Chemistry) with figures, the final answer key and solution notes. Imports as an always-open paper.</p>
        <button onClick={importBundled} disabled={busy} className="btn btn-primary mt-4">{busy ? "Importing..." : "Import this paper"}</button>
      </div>
      <div className="card p-6">
        <h2 className="font-bold">Import from a JSON file</h2>
        <p className="mt-1 text-sm text-muted">
          Same format as <code>src/data/papers/jee-advanced-2023-paper-1.json</code>: <code>exam</code>, <code>contest</code>, <code>sections</code> and <code>questions</code>.
          Set <code>start_time</code>/<code>end_time</code> on the contest for a scheduled, ranked test.
        </p>
        <label className="btn btn-ghost mt-4 cursor-pointer"><Upload size={16} /> Choose file
          <input type="file" accept="application/json,.json" className="hidden" onChange={(e) => e.target.files?.[0] && importFile(e.target.files[0])} />
        </label>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-green-300" : "text-red-300"}`}>{msg.text}</p>}
    </div>
  );
}
