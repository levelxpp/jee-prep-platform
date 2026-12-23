"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabaseBrowser } from "@/lib/supabase/client";
import { errorText, fmt, type Overview } from "./data";

type Contest = {
  id: string; slug: string; title: string; contest_number: number | null; description: string | null;
  duration_minutes: number; state: string; question_count: number; total_marks: number; subjects: string[];
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default function GrowthDashboard() {
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const [ov, setOv] = useState<Overview | null>(null);
  const [err, setErr] = useState("");
  const [contest, setContest] = useState<(Contest & { joined: number }) | null>(null);
  const [detail, setDetail] = useState(false);

  useEffect(() => {
    let off = false;
    supabaseBrowser().rpc("ultimate_overview", { p_year: year }).then(({ data, error }) => {
      if (off) return;
      if (error) setErr(errorText(error));
      else setOv(data as Overview);
    });
    return () => { off = true; };
  }, [year]);

  useEffect(() => {
    const sb = supabaseBrowser();
    Promise.all([sb.rpc("list_contests"), sb.rpc("contest_participants")]).then(([c, p]) => {
      const list = (c.data ?? []) as Contest[];
      const pick = list.find((x) => x.state === "live") ?? list.find((x) => x.state === "open") ?? list.find((x) => x.state === "upcoming");
      if (!pick) return;
      const joined = ((p.data ?? []) as { contest_id: string; participants: number }[]).find((r) => r.contest_id === pick.id)?.participants ?? 0;
      setContest({ ...pick, joined: Number(joined) });
    });
  }, []);

  if (err) return <div className="gcard"><div className="err" style={{ margin: 0 }}>{err}</div></div>;
  if (!ov) return <div className="loading">Loading your growth dashboard…</div>;

  const delta = ov.rating_month_delta;
  const belowPeak = ov.peak - ov.rating;
  const last = ov.last_drill?.finished_at ? ov.last_drill : ov.recent.find((d) => d.finished_at) ?? null;

  return (
    <>
      <div className="stats-rating-row">
        <div className="gcard">
          <div className="card-section-label">Performance</div>
          <div className="card-title">Your Stats</div>
          <div className="big-number">{fmt(ov.total)}</div>
          <div className="big-label">Total questions in your drills</div>
          <div>
            <span className="badge badge-blue">Rank #{fmt(ov.rank)}</span>
            <span className="badge badge-green">Rating {fmt(ov.rating)}</span>
          </div>
          <div className="stat-line"><span className="lbl">Correct</span><span className="val green">{fmt(ov.correct)}</span></div>
          <div className="stat-line"><span className="lbl">Incorrect</span><span className="val red">{fmt(ov.incorrect)}</span></div>
          <div className="stat-line"><span className="lbl">Skipped</span><span className="val amber">{fmt(ov.skipped)}</span></div>
          <div className="stat-line"><span className="lbl">Accuracy</span><span className="val">{ov.accuracy == null ? "—" : `${ov.accuracy}%`}</span></div>
          <div className="stat-line"><span className="lbl">Last drill score</span><span className="val">{last ? `${fmt(last.marks)} / ${fmt(last.max_marks)}` : "—"}</span></div>
          <button className="detail-btn" onClick={() => setDetail(true)}>▾ Detailed Analysis</button>
        </div>

        <div className="gcard">
          <div className="card-section-label">Growth</div>
          <div className="card-title">Global Rating &amp; Rank</div>
          <div className="rating-meta">
            <div className="rmi">
              <div className="rmi-label">Global Rating</div><div className="rmi-value">{fmt(ov.rating)}</div>
              <div className={`rmi-sub${delta < 0 ? " neg" : delta === 0 ? " mute" : ""}`}>{delta > 0 ? `▲ +${delta}` : delta < 0 ? `▼ ${delta}` : "No change"} this month</div>
            </div>
            <div className="rmi">
              <div className="rmi-label">Global Rank</div><div className="rmi-value">#{fmt(ov.rank)}</div>
              <div className="rmi-sub mute">of {fmt(ov.players)} rated students</div>
            </div>
            <div className="rmi">
              <div className="rmi-label">Top Percentile</div><div className="rmi-value">{ov.percentile}%</div>
              <div className="rmi-sub mute">students below you</div>
            </div>
            <div className="rmi">
              <div className="rmi-label">Peak Rating</div><div className="rmi-value">{fmt(ov.peak)}</div>
              <div className={`rmi-sub${belowPeak > 0 ? " neg" : ""}`}>{belowPeak > 0 ? `▼ ${belowPeak} below peak` : "▲ at your peak"}</div>
            </div>
          </div>
          <RatingChart history={ov.history} />
        </div>
      </div>

      <div className="action-row">
        {contest ? (
          <Link href={`/contests/${contest.slug}`} className="action-card">
            <div className="action-card-top">
              <div className="action-watermark">#{contest.contest_number ?? 1}</div>
              <div className="action-top-tag tag-blue">{contest.state === "upcoming" ? "Upcoming mock" : "Live mock"}</div>
              <div className="action-title">{contest.title}</div>
              <div className="action-desc">{fmt(contest.joined)} students joined · {Math.round(contest.duration_minutes / 6) / 10} Hrs · {contest.question_count} questions</div>
            </div>
            <div className="chip-row">
              {(contest.subjects ?? []).map((s) => <span key={s} className={`chip ${s === "Physics" ? "phy" : s === "Chemistry" ? "chem" : "math"}`}>{s === "Mathematics" ? "Maths" : s}</span>)}
              <span className="chip">{fmt(contest.total_marks)} marks</span>
            </div>
            <div className="action-card-bottom">
              {contest.state === "upcoming"
                ? <div className="action-meta">Starts soon</div>
                : <div className="live-label"><span className="live-dot" />{contest.state === "live" ? "LIVE NOW" : "OPEN NOW"}</div>}
              <span className="go-btn go-btn-blue">Enter Arena <span>→</span></span>
            </div>
          </Link>
        ) : (
          <Link href="/contests" className="action-card">
            <div className="action-card-top">
              <div className="action-top-tag tag-blue">Mock tests</div>
              <div className="action-title">All India<br />Mock Tests</div>
              <div className="action-desc">No mock is live right now · 3 Hrs · JEE Main pattern</div>
            </div>
            <div className="chip-row">
              <span className="chip phy">Physics</span>
              <span className="chip chem">Chemistry</span>
              <span className="chip math">Maths</span>
              <span className="chip">300 marks</span>
            </div>
            <div className="action-card-bottom">
              <div className="action-meta">Full papers · JEE pattern</div>
              <span className="go-btn go-btn-blue">View Tests <span>→</span></span>
            </div>
          </Link>
        )}

        <Link href="/dashboard/ai-prep/practice" className="action-card">
          <div className="action-card-top">
            <div className="action-watermark">⚡</div>
            <div className="action-top-tag tag-green">Practice</div>
            <div className="action-title">Start Your<br />Own Drill</div>
            <div className="action-desc">Pick subject, chapter, source — questions picked for your weak zones</div>
          </div>
          <div className="chip-row">
            <span className="chip phy">Physics</span>
            <span className="chip chem">Chemistry</span>
            <span className="chip math">Maths</span>
            <span className="chip">Custom timer</span>
          </div>
          <div className="action-card-bottom">
            <div className="action-meta">{ov.last_drill ? `Last drill: ${ov.last_drill.title}` : "No drills yet"}</div>
            <span className="go-btn go-btn-green">Start Drill <span>→</span></span>
          </div>
        </Link>
      </div>

      <div className="heatmap-card">
        <div className="hm-header">
          <div>
            <div className="hm-section-label">Yearly Question Streak</div>
            <div className="hm-title">Heatmap</div>
          </div>
          <div className="year-tabs">
            {[thisYear - 1, thisYear, thisYear + 1, thisYear + 2].map((y) => (
              <div key={y} className={`yr${y === year ? " active" : ""}`} onClick={() => setYear(y)}>{y}</div>
            ))}
          </div>
        </div>
        <Heatmap year={ov.year} counts={ov.heatmap} />
        <div className="hm-legend">
          <span>Less</span>
          <div className="hm-sw l0" /><div className="hm-sw l1" /><div className="hm-sw l2" /><div className="hm-sw l3" /><div className="hm-sw l4" />
          <span>More</span>
        </div>
      </div>

      {detail && (
        <div className="overlay" onClick={(e) => { if (e.target === e.currentTarget) setDetail(false); }}>
          <div className="overlay-box">
            <button className="overlay-close" onClick={() => setDetail(false)}>✕</button>
            <div className="overlay-title">Detailed Analysis</div>
            <div className="subj-grid">
              {ov.subjects.map((s) => (
                <div key={s.subject} className="subj-card">
                  <div className="subj-name">{s.subject === "Mathematics" ? "Maths" : s.subject}</div>
                  <div className="subj-correct">{fmt(s.correct)}</div><div className="subj-sub">correct</div>
                  <div className="subj-stat"><span className="sl">Wrong</span><span className="sv r">{fmt(s.wrong)}</span></div>
                  <div className="subj-stat"><span className="sl">Skip</span><span className="sv a">{fmt(s.skipped)}</span></div>
                  <div className="subj-stat"><span className="sl">Rating</span><span className="sv b">{s.rating == null ? "Soon" : fmt(s.rating)}</span></div>
                  <div className="subj-stat"><span className="sl">Accuracy</span><span className="sv">{s.accuracy == null ? "—" : `${s.accuracy}%`}</span></div>
                </div>
              ))}
            </div>
            <div className="ov-stat"><span className="ov-lbl">Best drill accuracy</span><span className="ov-val">{ov.best_accuracy == null ? "—" : `${ov.best_accuracy}%`}</span></div>
            <div className="ov-stat"><span className="ov-lbl">Weak concept</span><span className="ov-val a">{ov.weak ?? "—"}</span></div>
            <div className="ov-stat"><span className="ov-lbl">Strong subject</span><span className="ov-val g">{ov.strong ?? "—"}</span></div>
            <div className="ov-stat"><span className="ov-lbl">Total attempted</span><span className="ov-val">{fmt(ov.correct + ov.incorrect)}</span></div>
            <div className="ov-stat"><span className="ov-lbl">Total skipped</span><span className="ov-val a">{fmt(ov.skipped)}</span></div>
            <div style={{ fontSize: 11, color: "#9ca3af", marginTop: 10 }}>Ratings are live for Chemistry; Physics and Maths ratings are coming next.</div>
          </div>
        </div>
      )}
    </>
  );
}

function RatingChart({ history }: { history: Overview["history"] }) {
  if (history.length < 2) {
    return <div className="chart-empty">Your rating graph appears after drills on two different days. Everyone starts at 0; every Chemistry answer moves your rating.</div>;
  }
  const values = history.map((h) => h.rating);
  const lo = Math.max(0, Math.floor((Math.min(...values) - 20) / 20) * 20);
  const hi = Math.ceil((Math.max(...values) + 20) / 20) * 20;
  return (
    <div className="chart-wrap">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={history} margin={{ top: 6, right: 6, left: -18, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="#f0f2f5" />
          <XAxis dataKey="date" tick={{ fontSize: 9, fill: "#9ca3af" }} axisLine={false} tickLine={false} angle={-45} textAnchor="end" height={36} />
          <YAxis domain={[lo, hi]} tick={{ fontSize: 10, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{ background: "#1a1a2e", border: "none", borderRadius: 8, padding: 10 }}
            labelStyle={{ color: "#fff", fontWeight: 600 }} itemStyle={{ color: "#c3e0f5" }}
            formatter={(v) => [String(v), "Rating"]}
          />
          <Area type="monotone" dataKey="rating" stroke="#1a5fa5" strokeWidth={2} fill="rgba(26,95,165,0.07)"
                dot={{ r: 3, fill: "#1a5fa5", strokeWidth: 0 }} activeDot={{ r: 5 }} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function Heatmap({ year, counts }: { year: number; counts: Record<string, number> }) {
  // As in the design: every month is a 7 x 5 block, day 1 in the top-left, filled row by row.
  const months = useMemo(() => MONTHS.map((m, mi) => {
    const days = new Date(Date.UTC(year, mi + 1, 0)).getUTCDate();
    const cells: { key: string; lvl: number; title?: string }[] = [];
    for (let d = 1; d <= 35; d++) {
      if (d > days) { cells.push({ key: `e${d}`, lvl: 0 }); continue; }
      const iso = `${year}-${String(mi + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const n = counts[iso] ?? 0;
      const lvl = n === 0 ? 0 : n < 5 ? 1 : n < 10 ? 2 : n < 20 ? 3 : 4;
      cells.push({ key: iso, lvl, title: `${d} ${m}: ${n} question${n === 1 ? "" : "s"}` });
    }
    return { m, cells };
  }), [year, counts]);

  return (
    <div className="hm-months">
      {months.map(({ m, cells }) => (
        <div key={m}>
          <div className="hm-month-label">{m}</div>
          <div className="hm-grid">
            {cells.map((c) => <div key={c.key} className={`hm-day l${c.lvl}`} title={c.title} />)}
          </div>
        </div>
      ))}
    </div>
  );
}
