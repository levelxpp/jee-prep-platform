"use client";

import { useState } from "react";
import { Bot, Loader2 } from "lucide-react";
import { MathText } from "@/components/MathText";

export function AiInsights({ attemptId }: { attemptId: string }) {
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/insights", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ attemptId }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Failed");
      setText(body.insights);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-center gap-3">
        <Bot className="text-accent" size={20} />
        <h2 className="font-bold">AI mentor review</h2>
        {!text && (
          <button onClick={run} disabled={busy} className="btn btn-ghost ml-auto">
            {busy ? <><Loader2 size={16} className="animate-spin" /> Analysing...</> : "Get my personal review"}
          </button>
        )}
      </div>
      {error && <p className="mt-3 text-sm text-red-300">{error}</p>}
      {text && <MathText text={text} className="mt-4 text-sm" />}
      {!text && !error && <p className="mt-2 text-sm text-muted">An AI mentor reads your per-question results and timing and suggests what to fix next.</p>}
    </section>
  );
}
