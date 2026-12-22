import { NextResponse, type NextRequest } from "next/server";
import { guardAi } from "@/lib/ai/guard";
import { generate } from "@/lib/ai/gemini";
import type { Review } from "@/lib/types";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => null);
  const attemptId = typeof body?.attemptId === "string" ? body.attemptId : "";
  if (!/^[0-9a-f-]{36}$/i.test(attemptId)) return NextResponse.json({ error: "Invalid attempt." }, { status: 400 });

  const guard = await guardAi();
  if (guard.error) return guard.error;

  // Read the review as the signed-in user: the database only returns their own attempt.
  const { data, error } = await guard.supabase.rpc("get_attempt_review", { p_attempt: attemptId });
  if (error || !data) return NextResponse.json({ error: "Attempt not found." }, { status: 404 });
  const review = data as Review;

  const perQuestion = review.questions.map((q) => ({
    q: q.index, subject: q.subject, chapter: q.chapter, difficulty: q.difficulty, type: q.type,
    result: q.is_correct === true ? "correct" : q.is_correct === null ? "skipped" : (q.marks ?? 0) > 0 ? "partial" : "wrong",
    marks: q.marks, seconds: q.time_spent_seconds,
    others_correct_pct: q.others_attempted ? Math.round((100 * q.others_correct) / q.others_attempted) : null,
  }));
  const prompt = `You are an experienced JEE mentor. Analyse this student's test and write a short, specific review in Markdown.
Use exactly these sections: "## What went well", "## Where marks were lost", "## Time management", "## Plan for the next 7 days".
Use bullet points, mention chapters and question numbers, and keep it under 300 words. Be encouraging but honest. Do not invent data.

Test: ${review.attempt.title}
Score: ${review.attempt.score} / ${review.attempt.max_score}; correct ${review.attempt.correct}, partial ${review.attempt.partial}, wrong ${review.attempt.incorrect}, skipped ${review.attempt.unattempted}; time ${Math.round(review.attempt.time_spent_seconds / 60)} min.
Per question (JSON): ${JSON.stringify(perQuestion)}`;

  try {
    const text = await generate(prompt);
    return NextResponse.json({ insights: text.slice(0, 6000) });
  } catch {
    return NextResponse.json({ error: "The AI service is unavailable right now." }, { status: 502 });
  }
}
