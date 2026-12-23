export type DrillSummary = {
  id: string; number: number; title: string; subjects: string[] | null; chapters: string[] | null;
  sources: string[] | null; count: number; duration_min: number; started_at: string; finished_at: string | null;
  practice_test_id: string; attempt_id: string | null; status: "not_started" | "in_progress" | "submitted";
  correct: number; incorrect: number; partial: number; skipped: number; marks: number; max_marks: number;
  rating_delta: number | null;
};

// Drills run in the NTA exam screen as practice tests; analysis and solutions are the usual result pages.
export const examHref = (d: Pick<DrillSummary, "practice_test_id">) => `/exam/${d.practice_test_id}?type=practice`;

export type SubjectStat = { subject: string; correct: number; wrong: number; skipped: number; accuracy: number | null; rating: number | null };

export type Overview = {
  tests: number; streak: number; correct: number; incorrect: number; skipped: number; total: number;
  accuracy: number | null; rating: number; rating_month_delta: number; peak: number; rank: number; players: number;
  percentile: number; history: { date: string; rating: number }[]; subjects: SubjectStat[];
  weak: string | null; strong: string | null; best_accuracy: number | null;
  heatmap: Record<string, number>; year: number; recent: DrillSummary[]; last_drill: DrillSummary | null;
  questions_available: number;
};

export const fmt = (n: number | null | undefined) => (n == null ? "—" : Number(n).toLocaleString("en-IN"));

export function subjectClass(s: string) {
  if (s === "Physics") return "phy";
  if (s === "Chemistry") return "chem";
  if (s === "Mathematics" || s === "Maths") return "math";
  return "";
}

export const shortSubject = (s: string) => (s === "Mathematics" ? "Maths" : s);

export function drillAccuracy(d: Pick<DrillSummary, "correct" | "incorrect" | "partial">) {
  const tried = d.correct + d.incorrect + d.partial;
  return tried ? Math.round((100 * d.correct) / tried) : 0;
}

export const accClass = (pct: number) => (pct >= 70 ? "g" : pct >= 50 ? "a" : "r");

export function errorText(e: unknown) {
  if (e && typeof e === "object" && "message" in e) {
    const m = String((e as { message: string }).message);
    if (m.includes("Could not find the function") || m.includes("does not exist")) {
      return "Personalized training is not set up on the database yet.";
    }
    return m;
  }
  return "Something went wrong.";
}
