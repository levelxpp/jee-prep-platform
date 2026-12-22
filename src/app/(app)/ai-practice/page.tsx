"use client";

import { useState } from "react";
import { Bot, Check, Loader2, RotateCcw, X } from "lucide-react";
import { MathText } from "@/components/MathText";
import { PageTitle } from "@/components/ui";

interface Q { question: string; options: string[]; correct: number; explanation: string }

export default function AiPracticePage() {
  const [subject, setSubject] = useState("Physics");
  const [topic, setTopic] = useState("");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState(5);
  const [questions, setQuestions] = useState<Q[] | null>(null);
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function generate(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/questions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ subject, topic, difficulty, count }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Failed");
      setQuestions(body.questions);
      setPicked({});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setBusy(false);
    }
  }

  const answered = Object.keys(picked).length;
  const score = questions ? questions.filter((q, i) => picked[i] === q.correct).length : 0;

  return (
    <>
      <PageTitle title="AI practice" subtitle="Generate fresh questions on any topic. Great for a quick drill; not counted in your stats." />
      <form onSubmit={generate} className="card grid gap-4 p-6 md:grid-cols-[160px_1fr_150px_110px_auto] md:items-end">
        <div><label className="label">Subject</label>
          <select className="input" value={subject} onChange={(e) => setSubject(e.target.value)}>
            <option>Physics</option><option>Chemistry</option><option>Mathematics</option>
          </select></div>
        <div><label className="label">Topic</label><input className="input" required minLength={2} maxLength={80} placeholder="e.g. Rotational dynamics" value={topic} onChange={(e) => setTopic(e.target.value)} /></div>
        <div><label className="label">Difficulty</label>
          <select className="input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </select></div>
        <div><label className="label">Questions</label><input type="number" min={1} max={10} className="input" value={count} onChange={(e) => setCount(Number(e.target.value))} /></div>
        <button className="btn btn-primary !py-2.5" disabled={busy}>{busy ? <Loader2 className="animate-spin" size={16} /> : <Bot size={16} />} Generate</button>
      </form>
      {error && <p className="mt-4 text-sm text-red-300">{error}</p>}
      {questions && (
        <div className="mt-8 space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-muted">{answered} / {questions.length} answered · score <span className="font-bold text-slate-900">{score}</span></p>
            <button onClick={() => generate()} className="btn btn-ghost" disabled={busy}><RotateCcw size={16} /> New set</button>
          </div>
          {questions.map((q, i) => {
            const choice = picked[i];
            const done = choice !== undefined;
            return (
              <div key={i} className="card p-6">
                <p className="text-xs font-semibold text-muted">Question {i + 1}</p>
                <MathText text={q.question} className="mt-2" />
                <div className="mt-4 space-y-2">
                  {q.options.map((o, j) => {
                    const right = done && j === q.correct;
                    const wrong = done && j === choice && j !== q.correct;
                    return (
                      <button key={j} disabled={done} onClick={() => setPicked((p) => ({ ...p, [i]: j }))}
                        className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left ${right ? "border-green-600 bg-green-600/10" : wrong ? "border-red-600 bg-red-600/10" : "border-line hover:border-slate-500"}`}>
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded border border-line text-xs font-bold">{"ABCD"[j]}</span>
                        <MathText text={o} className="flex-1" />
                        {right && <Check size={16} className="text-green-400" />}
                        {wrong && <X size={16} className="text-red-400" />}
                      </button>
                    );
                  })}
                </div>
                {done && <div className="mt-4 rounded-lg bg-panel-2 p-4 text-sm"><MathText text={q.explanation} /></div>}
              </div>
            );
          })}
          <p className="text-xs text-muted">AI-generated questions can occasionally contain mistakes. Check the explanation if something looks off.</p>
        </div>
      )}
    </>
  );
}
