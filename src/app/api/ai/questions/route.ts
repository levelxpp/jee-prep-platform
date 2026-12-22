import { NextResponse, type NextRequest } from "next/server";
import { guardAi } from "@/lib/ai/guard";
import { generate } from "@/lib/ai/gemini";

export interface AiQuestion {
  question: string;
  options: string[];
  correct: number;
  explanation: string;
}

const SUBJECTS = ["Physics", "Chemistry", "Mathematics"];
const LEVELS = ["easy", "medium", "hard"];

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const subject = SUBJECTS.includes(body?.subject) ? body.subject : null;
  const level = LEVELS.includes(body?.difficulty) ? body.difficulty : "medium";
  const topic = typeof body?.topic === "string" ? body.topic.replace(/[^\p{L}\p{N} ,.'()&+-]/gu, "").trim().slice(0, 80) : "";
  const count = Math.min(Math.max(Number(body?.count) || 5, 1), 10);
  if (!subject || topic.length < 2) return NextResponse.json({ error: "Choose a subject and enter a topic." }, { status: 400 });

  const guard = await guardAi();
  if (guard.error) return guard.error;

  const prompt = `Create ${count} original JEE ${level === "hard" ? "Advanced" : "Main"}-level multiple choice questions on the topic "${topic}" in ${subject}, difficulty: ${level}.
Each question has exactly 4 options and exactly one correct option. Use LaTeX between $...$ for all mathematics.
Return only JSON: an array of objects {"question": string, "options": [4 strings], "correct": index 0-3, "explanation": string (2-4 sentences, with the key step)}.
Double-check every answer before returning.`;

  try {
    const raw = await generate(prompt, true);
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) throw new Error("bad shape");
    const questions: AiQuestion[] = parsed
      .filter((q): q is AiQuestion =>
        q && typeof q.question === "string" && Array.isArray(q.options) && q.options.length === 4 &&
        q.options.every((o: unknown) => typeof o === "string") && Number.isInteger(q.correct) && q.correct >= 0 && q.correct < 4)
      .slice(0, count)
      .map((q) => ({ question: q.question.slice(0, 2000), options: q.options.map((o) => o.slice(0, 500)), correct: q.correct, explanation: String(q.explanation ?? "").slice(0, 2000) }));
    if (!questions.length) throw new Error("empty");
    return NextResponse.json({ questions });
  } catch {
    return NextResponse.json({ error: "Could not generate questions. Please try again." }, { status: 502 });
  }
}
