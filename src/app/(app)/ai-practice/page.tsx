"use client";

import { useState } from "react";
import { Bot, Check, Loader2, RotateCcw, X } from "lucide-react";
import { MathText } from "@/components/MathText";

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
      <div className="jg-head">
        <div>
          <h1 className="jg-h1">AI tutor</h1>
          <div className="jg-sub">Fresh questions on any topic, with worked explanations. Good for a quick warm-up. These do not count toward your rating.</div>
        </div>
      </div>
      <form onSubmit={generate} className="jg-panel jg-panel-pad" style={{ display: "grid", gap: 14, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", alignItems: "end" }}>
        <div><label className="jg-label" htmlFor="ai-s">Subject</label>
          <select id="ai-s" className="jg-input" value={subject} onChange={(e) => setSubject(e.target.value)}><option>Physics</option><option>Chemistry</option><option>Mathematics</option></select></div>
        <div style={{ gridColumn: "span 2" }}><label className="jg-label" htmlFor="ai-t">Topic</label><input id="ai-t" className="jg-input" required minLength={2} maxLength={80} placeholder="e.g. Rotational dynamics" value={topic} onChange={(e) => setTopic(e.target.value)} /></div>
        <div><label className="jg-label" htmlFor="ai-d">Difficulty</label>
          <select id="ai-d" className="jg-input" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div>
        <div><label className="jg-label" htmlFor="ai-n">Questions</label><input id="ai-n" type="number" min={1} max={10} className="jg-input" value={count} onChange={(e) => setCount(Number(e.target.value))} /></div>
        <button className="jg-btn jg-btn-primary" style={{ height: 40 }} disabled={busy}>{busy ? <Loader2 className="animate-spin" size={16} /> : <Bot size={16} />} {busy ? "Writing questions…" : "Generate"}</button>
      </form>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
        {["Rotational dynamics", "Electrostatics", "Chemical equilibrium", "Definite integration", "Organic reaction mechanisms"].map((t) => (
          <button key={t} type="button" className="jg-src" onClick={() => setTopic(t)}>{t}</button>
        ))}
      </div>
      {error && <div className="jg-error" style={{ marginTop: 16 }}>{error}</div>}
      {questions && (
        <div style={{ marginTop: 22, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 }}>
            <div style={{ fontSize: 14, color: "var(--ink-2)" }}>{answered} of {questions.length} answered, <b style={{ color: "var(--ink)" }}>{score} correct</b></div>
            <button onClick={() => generate()} className="jg-btn jg-btn-ghost" disabled={busy}><RotateCcw size={15} /> New set</button>
          </div>
          {questions.map((q, i) => {
            const choice = picked[i];
            const done = choice !== undefined;
            return (
              <div key={i} className="jg-q">
                <div className="jg-q-n">Question {i + 1}</div>
                <MathText text={q.question} className="mt-2" />
                <div style={{ marginTop: 8 }}>
                  {q.options.map((o, j) => {
                    const right = done && j === q.correct;
                    const wrong = done && j === choice && j !== q.correct;
                    return (
                      <button key={j} disabled={done} onClick={() => setPicked((p) => ({ ...p, [i]: j }))} className={`jg-opt${right ? " right" : wrong ? " wrong" : ""}`}>
                        <span className="jg-opt-l">{"ABCD"[j]}</span>
                        <MathText text={o} className="flex-1" />
                        {right && <Check size={16} color="var(--good)" />}
                        {wrong && <X size={16} color="var(--bad)" />}
                      </button>
                    );
                  })}
                </div>
                {done && <div className="jg-explain"><MathText text={q.explanation} /></div>}
              </div>
            );
          })}
          <p style={{ fontSize: 12, color: "var(--ink-3)" }}>AI-written questions can contain mistakes. Check the explanation if something looks off.</p>
        </div>
      )}
    </>
  );
}
