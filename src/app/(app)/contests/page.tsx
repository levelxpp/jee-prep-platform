"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Clock, FileText, Search, Trophy } from "lucide-react";
import { useContests } from "@/hooks/useContests";
import type { ContestSummary } from "@/lib/types";
import { CountdownBlocks, StatePill } from "@/components/jg/TestBits";
import { subjectTone, shortSubject } from "@/components/jg/lib";

const TABS = [
  { id: "all", label: "All" },
  { id: "live", label: "Live" },
  { id: "upcoming", label: "Upcoming" },
  { id: "open", label: "Papers" },
  { id: "ended", label: "Past contests" },
] as const;

export default function ContestsPage() {
  const { contests, error, reload } = useContests();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("all");
  const [q, setQ] = useState("");

  const feature = contests?.find((c) => c.state === "live") ?? contests?.find((c) => c.state === "upcoming");
  const list = useMemo(() => (contests ?? []).filter((c) =>
    (tab === "all" || c.state === tab) && (!q.trim() || `${c.title} ${c.exam_name} ${c.subjects.join(" ")}`.toLowerCase().includes(q.trim().toLowerCase()))), [contests, tab, q]);

  return (
    <>
      <div className="jg-head">
        <div>
          <h1 className="jg-h1">Mock tests</h1>
          <div className="jg-sub">Live contests with an all-India leaderboard, and full past papers you can sit anytime in the real exam interface.</div>
        </div>
      </div>

      {error && <div className="jg-error">{error} <button className="jg-btn jg-btn-ghost jg-btn-sm" onClick={reload}>Try again</button></div>}

      {feature && (
        <div className="jg-feature" style={{ marginBottom: 18 }}>
          <div>
            <StatePill c={feature} />
            <h2>{feature.title}</h2>
            <p>{feature.question_count} questions, {feature.total_marks} marks, {feature.duration_minutes} minutes. {feature.state === "live" ? "Your first attempt in the live window is ranked." : "Set a reminder and come back on time."}</p>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "flex-end" }}>
            {feature.state === "upcoming" && feature.start_time && <CountdownBlocks to={feature.start_time} />}
            <Link href={`/contests/${feature.slug}`} className="jg-btn jg-btn-primary jg-btn-lg">{feature.state === "live" ? "Enter the test" : "View details"}</Link>
          </div>
        </div>
      )}

      <div className="jg-panel-head" style={{ alignItems: "center", flexWrap: "wrap" }}>
        <div className="jg-seg">
          {TABS.map((t) => {
            const n = t.id === "all" ? contests?.length ?? 0 : (contests ?? []).filter((c) => c.state === t.id).length;
            return <button key={t.id} className={tab === t.id ? "on" : ""} onClick={() => setTab(t.id)}>{t.label} <span style={{ color: "var(--ink-3)", fontWeight: 500 }}>{n}</span></button>;
          })}
        </div>
        <div className="jg-list-search" style={{ width: 280 }}><Search size={15} /><input className="jg-input" placeholder="Search tests" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </div>

      {!contests ? (
        <div className="jg-tests">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="jg-skel" style={{ height: 178 }} />)}</div>
      ) : list.length === 0 ? (
        <div className="jg-panel"><div className="jg-empty">
          <span className="jg-empty-icon"><Trophy size={22} /></span>
          <h3>No tests here</h3>
          <p>{contests.length ? "Try another tab or search." : "Tests appear here as soon as they are published."}</p>
        </div></div>
      ) : (
        <div className="jg-tests">{list.map((c) => <TestCard key={c.id} c={c} />)}</div>
      )}
    </>
  );
}

function TestCard({ c }: { c: ContestSummary }) {
  return (
    <Link href={`/contests/${c.slug}`} className="jg-test jg-tilt">
      <div className="jg-test-top">
        <span className="jg-test-exam">{c.exam_icon} {c.exam_name}</span>
        <StatePill c={c} />
      </div>
      <div className="jg-test-title">{c.title}</div>
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 12 }}>
        {c.subjects.map((s) => <span key={s} className={`jg-pill ${subjectTone(s).key}`}>{shortSubject(s)}</span>)}
      </div>
      <div className="jg-test-foot">
        <span><FileText size={14} /> {c.question_count} Q, {c.total_marks} marks</span>
        <span><Clock size={14} /> {c.duration_minutes} min</span>
        {c.my_best_score !== null ? <span className="jg-test-best"><Trophy size={14} /> Best {c.my_best_score}</span>
          : c.my_status === "in_progress" ? <span className="jg-test-best" style={{ color: "var(--warn)" }}>In progress</span> : null}
      </div>
    </Link>
  );
}
