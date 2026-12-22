"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { BarChart3, Clock, FileText, Play, Trophy } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useContests } from "@/hooks/useContests";
import { ErrorBox, Spinner } from "@/components/ui";
import { MathText } from "@/components/MathText";
import { StateBadge } from "@/components/StateBadge";
import { errorMessage, formatDateTime, subjectColor } from "@/lib/format";

export default function ContestPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { contests, error } = useContests();
  const [instructions, setInstructions] = useState<string>("");
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const contest = contests?.find((c) => c.slug === slug);

  useEffect(() => {
    if (!contest) return;
    supabaseBrowser().from("contests").select("instructions").eq("id", contest.id).single()
      .then(({ data }) => setInstructions((data as { instructions: string } | null)?.instructions ?? ""));
  }, [contest]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (error) return <ErrorBox message={error} />;
  if (!contests) return <Spinner />;
  if (!contest) return <ErrorBox message="This test does not exist or is not published." />;

  async function start() {
    setStarting(true);
    setStartError(null);
    const { data: auth } = await supabaseBrowser().auth.getUser();
    if (!auth.user) return router.push(`/login?next=${encodeURIComponent(`/contests/${slug}`)}`);
    const { data, error } = await supabaseBrowser().rpc("start_contest_attempt", { p_contest: contest!.id });
    if (error) {
      setStartError(errorMessage(error));
      setStarting(false);
      return;
    }
    router.push(`/attempt/${data}`);
  }

  const startsIn = contest.start_time ? new Date(contest.start_time).getTime() - now : 0;
  const upcoming = contest.state === "upcoming" && startsIn > 0;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="card p-8">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted">{contest.exam_icon} {contest.exam_name}</span>
          <StateBadge contest={contest} />
        </div>
        <h1 className="mt-3 text-3xl font-black">{contest.title}</h1>
        <p className="mt-2 text-muted">{contest.description}</p>
        <div className="mt-6 flex flex-wrap gap-2">
          {contest.subjects.map((s) => (
            <span key={s} className="chip" style={{ borderColor: subjectColor(s) + "80", color: subjectColor(s) }}>{s}</span>
          ))}
        </div>
        {instructions && (
          <div className="mt-8 rounded-xl border border-line bg-panel-2 p-5 text-sm">
            <h2 className="mb-2 font-semibold">Instructions</h2>
            <MathText text={instructions} />
          </div>
        )}
      </div>
      <aside className="space-y-4">
        <div className="card space-y-3 p-6 text-sm">
          <p className="flex items-center gap-2"><FileText size={16} className="text-muted" /> {contest.question_count} questions · {contest.total_marks} marks</p>
          <p className="flex items-center gap-2"><Clock size={16} className="text-muted" /> {contest.duration_minutes} minutes</p>
          {contest.start_time && <p className="text-muted">Window: {formatDateTime(contest.start_time)} to {formatDateTime(contest.end_time)}</p>}
          {contest.state === "live" && <p className="text-xs text-muted">Your first attempt during the live window is ranked.</p>}
          {contest.state === "ended" && <p className="text-xs text-muted">The contest has ended: attempts now are for practice and are not ranked.</p>}
          {upcoming ? (
            <div className="rounded-xl bg-panel-2 p-4 text-center">
              <p className="text-xs uppercase tracking-wider text-muted">Starts in</p>
              <p className="mt-1 font-mono text-2xl font-bold">{Math.floor(startsIn / 3600000)}h {Math.floor((startsIn % 3600000) / 60000)}m {Math.floor((startsIn % 60000) / 1000)}s</p>
            </div>
          ) : (
            <button onClick={start} disabled={starting} className="btn btn-primary w-full !py-3">
              <Play size={16} />
              {contest.my_status === "in_progress" ? "Resume test" : starting ? "Starting..." : "Start test"}
            </button>
          )}
          {startError && <p className="text-sm text-red-300">{startError}</p>}
        </div>
        {contest.my_last_attempt && contest.my_status === "submitted" && (
          <Link href={`/results/${contest.my_last_attempt}`} className="card flex items-center gap-3 p-5 text-sm hover:border-accent/60">
            <BarChart3 size={18} className="text-accent" /> View my latest result
          </Link>
        )}
        {contest.start_time && (
          <Link href={`/leaderboard/${contest.slug}`} className="card flex items-center gap-3 p-5 text-sm hover:border-accent/60">
            <Trophy size={18} className="text-accent" /> Leaderboard
          </Link>
        )}
      </aside>
    </div>
  );
}
