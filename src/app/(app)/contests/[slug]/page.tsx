"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, BarChart3, CalendarClock, Clock, FileText, Play, Trophy } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useContests } from "@/hooks/useContests";
import { MathText } from "@/components/MathText";
import { errorMessage, formatDateTime } from "@/lib/format";
import { CountdownBlocks, StatePill, useNow } from "@/components/jg/TestBits";
import { shortSubject, subjectTone } from "@/components/jg/lib";

export default function ContestPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { contests, error } = useContests();
  const [instructions, setInstructions] = useState<string>("");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const now = useNow();
  const contest = contests?.find((c) => c.slug === slug);

  useEffect(() => {
    if (!contest) return;
    supabaseBrowser().from("contests").select("instructions").eq("id", contest.id).single()
      .then(({ data }) => setInstructions((data as { instructions: string } | null)?.instructions ?? ""));
  }, [contest]);

  if (error) return <div className="jg-error" style={{ marginTop: 18 }}>{error}</div>;
  if (!contests) return <div className="jg-skel" style={{ height: 360, marginTop: 18 }} />;
  if (!contest) {
    return (
      <div className="jg-panel" style={{ marginTop: 18 }}><div className="jg-empty">
        <span className="jg-empty-icon"><Trophy size={22} /></span>
        <h3>Test not found</h3><p>It may not be published yet.</p>
        <Link href="/contests" className="jg-btn jg-btn-primary">See all tests</Link>
      </div></div>
    );
  }

  async function start() {
    setStarting(true);
    setStartError(null);
    const { data, error } = await supabaseBrowser().rpc("start_contest_attempt", { p_contest: contest!.id });
    if (error) { setStartError(errorMessage(error)); setStarting(false); return; }
    router.push(`/attempt/${data}`);
  }

  const startsIn = contest.start_time ? new Date(contest.start_time).getTime() - now : 0;
  const upcoming = contest.state === "upcoming" && startsIn > 0;

  return (
    <>
      <Link href="/contests" className="jg-btn jg-btn-quiet jg-btn-sm" style={{ marginTop: 14 }}><ArrowLeft size={14} /> All tests</Link>
      <div className="jg-feature" style={{ marginTop: 10 }}>
        <div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <StatePill c={contest} />
            <span style={{ color: "rgba(255,255,255,0.6)", fontSize: 13 }}>{contest.exam_icon} {contest.exam_name}</span>
          </div>
          <h2 style={{ fontSize: 36 }}>{contest.title}</h2>
          {contest.description && <p style={{ maxWidth: "62ch" }}>{contest.description}</p>}
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
            {contest.subjects.map((s) => <span key={s} className={`jg-pill ${subjectTone(s).key}`}>{shortSubject(s)}</span>)}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-end" }}>
          {upcoming && contest.start_time ? <CountdownBlocks to={contest.start_time} /> : (
            <button onClick={start} disabled={starting} className="jg-btn jg-btn-primary jg-btn-lg">
              <Play size={17} /> {contest.my_status === "in_progress" ? "Resume test" : starting ? "Starting…" : "Start test"}
            </button>
          )}
          {startError && <div className="jg-error">{startError}</div>}
        </div>
      </div>

      <div className="jg-kpis" style={{ marginTop: 18 }}>
        <div className="jg-kpi"><FileText size={18} color="var(--ink-3)" /><b>{contest.question_count}</b><span>questions</span></div>
        <div className="jg-kpi"><Trophy size={18} color="var(--ink-3)" /><b>{contest.total_marks}</b><span>marks</span></div>
        <div className="jg-kpi"><Clock size={18} color="var(--ink-3)" /><b>{contest.duration_minutes}</b><span>minutes</span></div>
        <div className="jg-kpi"><BarChart3 size={18} color="var(--ink-3)" /><b>{contest.my_best_score ?? "—"}</b><span>your best score</span></div>
      </div>

      <div className="jg-dash-a">
        <section className="jg-panel jg-panel-pad">
          <h2 className="jg-h2" style={{ marginBottom: 12 }}>Instructions</h2>
          {instructions ? <div style={{ fontSize: 14, lineHeight: 1.7, color: "var(--ink-2)" }}><MathText text={instructions} /></div>
            : <p style={{ color: "var(--ink-3)", margin: 0 }}>Standard exam rules apply. The paper opens in the NTA-style interface with a question palette and a timer.</p>}
        </section>
        <aside style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {contest.start_time && (
            <div className="jg-panel jg-panel-pad">
              <div style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 700 }}><CalendarClock size={18} /> Test window</div>
              <div style={{ fontSize: 13, color: "var(--ink-2)", marginTop: 8 }}>{formatDateTime(contest.start_time)} to {formatDateTime(contest.end_time)}</div>
              <div style={{ fontSize: 12.5, color: "var(--ink-3)", marginTop: 8 }}>
                {contest.state === "live" ? "Your first attempt during the window is ranked." : contest.state === "ended" ? "The window has closed. Attempts now are practice and not ranked." : "Ranking opens when the window starts."}
              </div>
            </div>
          )}
          {contest.my_last_attempt && contest.my_status === "submitted" && (
            <Link href={`/results/${contest.my_last_attempt}`} className="jg-test" style={{ minHeight: 0 }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 700 }}><BarChart3 size={18} color="var(--brand)" /> My latest result</div>
              <div style={{ fontSize: 12.5, color: "var(--ink-3)", marginTop: 6 }}>Score, analysis and solutions</div>
            </Link>
          )}
          {contest.start_time && (
            <Link href={`/leaderboard/${contest.slug}`} className="jg-test" style={{ minHeight: 0 }}>
              <div style={{ display: "flex", gap: 10, alignItems: "center", fontWeight: 700 }}><Trophy size={18} color="var(--warn)" /> Leaderboard</div>
              <div style={{ fontSize: 12.5, color: "var(--ink-3)", marginTop: 6 }}>{contest.state === "live" ? "Updates every 15 seconds" : "Final ranks"}</div>
            </Link>
          )}
        </aside>
      </div>
    </>
  );
}
