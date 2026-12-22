"use client";

import { useState } from "react";
import { Check, ChevronDown, Clock, Users, X } from "lucide-react";
import type { ReviewQuestion } from "@/lib/types";
import { MathText } from "@/components/MathText";
import { OptionView } from "@/components/exam/OptionView";
import { formatShortDuration, questionTypeLabel, subjectColor } from "@/lib/format";

const BADGE: Record<string, string> = {
  correct: "!border-green-600 !text-green-300",
  partial: "!border-yellow-600 !text-yellow-300",
  incorrect: "!border-red-600 !text-red-300",
  unattempted: "",
};

function correctAnswerText(q: ReviewQuestion): string {
  if (q.type === "single" || q.type === "multiple") return (q.correct_labels ?? []).join(", ");
  if (q.accepted_values && q.accepted_values.length) return q.accepted_values.join(" or ");
  if (q.answer_min === null) return "";
  return q.answer_max !== null && q.answer_max !== q.answer_min ? `${q.answer_min} to ${q.answer_max}` : String(q.answer_min);
}

export function QuestionReview({ q, outcome, locked }: { q: ReviewQuestion; outcome: string; locked: boolean }) {
  const [open, setOpen] = useState(outcome !== "correct");
  const others = q.others_attempted ? Math.round((100 * q.others_correct) / q.others_attempted) : null;
  const yourAnswer = q.type === "single" || q.type === "multiple" ? q.selected_labels.join(", ") : q.numerical_value ?? "";

  return (
    <article className="card overflow-hidden">
      <button onClick={() => setOpen((o) => !o)} className="flex w-full flex-wrap items-center gap-3 p-4 text-left">
        <span className="font-black">Q{q.index}</span>
        <span className="text-xs font-semibold" style={{ color: subjectColor(q.subject) }}>{q.subject}</span>
        <span className="hidden text-xs text-muted sm:inline">{q.chapter}</span>
        <span className={`chip capitalize ${BADGE[outcome]}`}>{outcome}</span>
        <span className="ml-auto flex items-center gap-3 text-xs text-muted">
          <span className="font-mono text-sm text-slate-900">{q.marks !== null && q.marks > 0 ? "+" : ""}{q.marks ?? 0}</span>
          <span className="flex items-center gap-1"><Clock size={12} /> {formatShortDuration(q.time_spent_seconds)}</span>
          {others !== null && <span className="flex items-center gap-1"><Users size={12} /> {others}% got it</span>}
          <ChevronDown size={16} className={`transition ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      {open && (
        <div className="border-t border-line p-5">
          <div className="mb-3 flex flex-wrap gap-2">
            <span className="chip">{questionTypeLabel(q.type)}</span>
            <span className="chip capitalize">{q.difficulty}</span>
            {q.topic && <span className="chip">{q.topic}</span>}
          </div>
          <MathText text={q.text} />
          {q.image_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={q.image_url} alt={`Figure for question ${q.index}`} className="question-figure mt-3 max-h-80" />
          )}

          {(q.type === "single" || q.type === "multiple") && (
            <div className="mt-5 space-y-2">
              {q.options.map((o) => {
                const chosen = q.selected_labels.includes(o.label);
                const right = !locked && (q.correct_labels ?? []).includes(o.label);
                return (
                  <div key={o.label} className={`flex items-start gap-3 rounded-lg border p-3 ${right ? "border-green-600 bg-green-600/10" : chosen ? "border-red-600 bg-red-600/10" : "border-line"}`}>
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded border border-line text-xs font-bold">{o.label}</span>
                    <OptionView option={o} />
                    <span className="ml-auto flex shrink-0 gap-2 text-xs">
                      {chosen && <span className="text-muted">your choice</span>}
                      {right && <Check size={16} className="text-green-400" />}
                      {chosen && !right && !locked && <X size={16} className="text-red-400" />}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-5 grid gap-3 text-sm sm:grid-cols-2">
            <div className="rounded-lg bg-panel-2 p-3"><p className="text-xs text-muted">Your answer</p><p className="mt-1 font-mono font-bold">{yourAnswer || "Not answered"}</p></div>
            <div className="rounded-lg bg-panel-2 p-3"><p className="text-xs text-muted">Correct answer</p><p className="mt-1 font-mono font-bold text-green-300">{locked ? "Unlocks after the contest" : correctAnswerText(q) || "-"}</p></div>
          </div>

          {!locked && (q.solution_text || q.solution_image_url || q.solution_video_url) && (
            <div className="mt-5 rounded-xl border border-line bg-panel-2 p-4">
              <p className="mb-1 text-xs font-semibold uppercase tracking-wider text-accent">Solution</p>
              {q.solution_text && <MathText text={q.solution_text} />}
              {q.solution_image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={q.solution_image_url} alt="Solution" className="question-figure mt-3 max-h-80" />
              )}
              {q.solution_video_url && /^https:\/\//.test(q.solution_video_url) && (
                <a href={q.solution_video_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm text-accent hover:underline">Watch video solution</a>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}
