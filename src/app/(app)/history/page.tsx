"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ChartLine, Target, Zap } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Dashboard } from "@/lib/types";
import { errorMessage, formatDate } from "@/lib/format";
import { errorText, fmt, shortSubject, startDrill, subjectTone } from "@/components/jg/lib";

export default function InsightsPage() {
  const router = useRouter();
  const [d, setD] = useState<Dashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<"all" | "contest" | "practice">("all");
  const [busy, setBusy] = useState("");

  useEffect(() => {
    supabaseBrowser().rpc("my_dashboard").then(({ data, error }) => (error ? setError(errorMessage(error)) : setD(data as Dashboard)));
  }, []);

  const trend = useMemo(() => (d?.recent ?? []).filter((r) => r.status === "submitted" && r.max_score).reverse()
    .map((r, i) => ({ n: i + 1, pct: Math.round((100 * Number(r.score)) / Number(r.max_score)), title: r.title, date: formatDate(r.started_at) })), [d]);
  const rows = (d?.recent ?? []).filter((r) => kind === "all" || r.kind === kind);

  async function drill(subject: string, chapter: string) {
    setBusy(chapter);
    try { router.push(await startDrill({ subjects: [subject], chapters: [`${subject}|${chapter}`], count: 10, duration: 20 })); }
    catch (e) { setBusy(""); setError(errorText(e)); }
  }

  if (error) return <div className="jg-error" style={{ marginTop: 18 }}>{error}</div>;
  if (!d) return <div style={{ marginTop: 18 }}><div className="jg-skel" style={{ height: 110 }} /><div className="jg-skel" style={{ height: 300, marginTop: 18 }} /></div>;

  const avg = trend.length ? Math.round(trend.reduce((a, t) => a + t.pct, 0) / trend.length) : null;

  return (
    <>
      <div className="jg-head">
        <div>
          <h1 className="jg-h1">Insights</h1>
          <div className="jg-sub">Every test and practice paper you have taken, how your scores are moving, and the chapters costing you marks.</div>
        </div>
      </div>

      <div className="jg-kpis">
        <div className="jg-kpi jg-tilt"><b>{fmt(d.tests_taken)}</b><span>tests taken</span></div>
        <div className="jg-kpi jg-tilt"><b>{fmt(d.questions_attempted)}</b><span>questions attempted</span></div>
        <div className="jg-kpi jg-tilt"><b>{d.accuracy == null ? "—" : `${Math.round(d.accuracy)}%`}</b><span>overall accuracy</span></div>
        <div className="jg-kpi jg-tilt"><b>{avg == null ? "—" : `${avg}%`}</b><span>average score</span></div>
      </div>

      <div className="jg-dash-a">
        <section className="jg-panel jg-panel-pad">
          <div className="jg-panel-head"><div><h2 className="jg-h2">Score trend</h2><div className="jg-h2-sub">Percent of maximum marks, oldest to newest.</div></div></div>
          {trend.length < 2 ? (
            <div className="jg-chart-empty"><div><ChartLine size={22} style={{ marginBottom: 8 }} /><div>Finish two tests to see your trend.</div></div></div>
          ) : (
            <div className="jg-chart">
              <ResponsiveContainer>
                <AreaChart data={trend} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
                  <defs><linearGradient id="jgScore" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#6d4aff" stopOpacity={0.22} /><stop offset="100%" stopColor="#6d4aff" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid stroke="#eef0f4" vertical={false} />
                  <XAxis dataKey="n" tick={{ fontSize: 11, fill: "#8a909d" }} tickLine={false} axisLine={false} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 11, fill: "#8a909d" }} tickLine={false} axisLine={false} width={44} />
                  <Tooltip content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const p = payload[0].payload as { pct: number; title: string; date: string };
                    return <div style={{ background: "#161a23", color: "#fff", padding: "8px 12px", borderRadius: 10, fontSize: 12 }}><div style={{ opacity: 0.6 }}>{p.date}</div><div style={{ fontWeight: 600 }}>{p.title}</div><div style={{ fontWeight: 700, fontSize: 15 }}>{p.pct}%</div></div>;
                  }} />
                  <Area type="monotone" dataKey="pct" stroke="#6d4aff" strokeWidth={2.4} fill="url(#jgScore)" dot={{ r: 3, fill: "#6d4aff" }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="jg-panel jg-panel-pad">
          <h2 className="jg-h2">By subject</h2>
          <div className="jg-subjects" style={{ borderTop: 0, paddingTop: 6, marginTop: 8 }}>
            {d.subjects.length === 0 && <div style={{ color: "var(--ink-3)", fontSize: 13 }}>No answers yet.</div>}
            {d.subjects.map((s) => {
              const tone = subjectTone(s.subject);
              const acc = s.accuracy == null ? null : Math.round(s.accuracy);
              return (
                <div key={s.subject} className="jg-subj-row" title={`${s.correct}/${s.attempted} correct`}>
                  <span style={{ display: "inline-flex", gap: 7, alignItems: "center", fontWeight: 600 }}><span className="jg-dot" style={{ background: tone.color }} />{shortSubject(s.subject)}</span>
                  <span className="bar"><i style={{ width: `${acc ?? 0}%`, background: tone.color }} /></span>
                  <span className="v">{acc == null ? "—" : `${acc}%`}</span>
                </div>
              );
            })}
          </div>
          {d.difficulties.length > 0 && (
            <>
              <h2 className="jg-h2" style={{ marginTop: 22, fontSize: 16 }}>By difficulty</h2>
              <div className="jg-subjects" style={{ borderTop: 0, paddingTop: 6, marginTop: 8 }}>
                {d.difficulties.map((x) => {
                  const acc = x.accuracy == null ? null : Math.round(x.accuracy);
                  return (
                    <div key={x.difficulty} className="jg-subj-row">
                      <span style={{ fontWeight: 600, textTransform: "capitalize" }}>{x.difficulty}</span>
                      <span className="bar"><i style={{ width: `${acc ?? 0}%`, background: "var(--brand)" }} /></span>
                      <span className="v">{acc == null ? "—" : `${acc}%`}</span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>
      </div>

      {d.weak_chapters.length > 0 && (
        <section className="jg-panel jg-panel-pad jg-section">
          <div className="jg-panel-head"><div><h2 className="jg-h2">Chapters costing you marks</h2><div className="jg-h2-sub">Lowest accuracy first. Drill one in a click.</div></div></div>
          <div className="jg-rows">
            {d.weak_chapters.map((w) => {
              const acc = w.accuracy == null ? null : Math.round(w.accuracy);
              return (
                <div key={w.subject + w.chapter} className="jg-row" style={{ gridTemplateColumns: "46px minmax(0,1fr) auto auto" }}>
                  <span className="jg-row-no" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}><Target size={18} /></span>
                  <div style={{ minWidth: 0 }}>
                    <div className="jg-row-title">{w.chapter}</div>
                    <div className="jg-row-meta"><span className={`jg-pill ${subjectTone(w.subject).key}`}>{shortSubject(w.subject)}</span><span>{w.attempted} attempted</span></div>
                  </div>
                  <div className="jg-row-score"><b className="tone-r">{acc == null ? "—" : `${acc}%`}</b><span>accuracy</span></div>
                  <div className="jg-row-acts"><button className="jg-btn jg-btn-primary jg-btn-sm" disabled={!!busy} onClick={() => drill(w.subject, w.chapter)}><Zap size={13} /> {busy === w.chapter ? "Starting…" : "Drill it"}</button></div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="jg-panel jg-section" style={{ overflow: "hidden" }}>
        <div className="jg-panel-pad" style={{ paddingBottom: 14 }}>
          <div className="jg-panel-head" style={{ marginBottom: 0, alignItems: "center" }}>
            <div><h2 className="jg-h2">All attempts</h2><div className="jg-h2-sub">Your last {d.recent.length} tests and papers.</div></div>
            <div className="jg-seg">
              <button className={kind === "all" ? "on" : ""} onClick={() => setKind("all")}>All</button>
              <button className={kind === "contest" ? "on" : ""} onClick={() => setKind("contest")}>Mock tests</button>
              <button className={kind === "practice" ? "on" : ""} onClick={() => setKind("practice")}>Practice</button>
            </div>
          </div>
        </div>
        {rows.length === 0 ? (
          <div className="jg-empty"><span className="jg-empty-icon"><ChartLine size={22} /></span><h3>No attempts yet</h3><p>Take a mock test or a drill and it shows up here.</p><Link href="/contests" className="jg-btn jg-btn-primary">Browse mock tests</Link></div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table className="jg-table">
              <thead><tr><th>Test</th><th>Type</th><th>Date</th><th className="r">Score</th><th className="r" style={{ width: 210 }}></th></tr></thead>
              <tbody>
                {rows.map((r) => {
                  const pct = r.status === "submitted" && r.max_score ? Math.round((100 * Number(r.score)) / Number(r.max_score)) : null;
                  return (
                    <tr key={r.id}>
                      <td style={{ fontWeight: 600 }}>{r.title}</td>
                      <td>{r.kind === "practice" ? <span className="jg-pill">Practice</span> : r.is_ranked ? <span className="jg-pill brand">Ranked</span> : <span className="jg-pill">Paper</span>}</td>
                      <td style={{ color: "var(--ink-2)" }}>{formatDate(r.started_at)}</td>
                      <td className="r">{r.status === "submitted" ? <><b>{r.score}</b><span style={{ color: "var(--ink-3)" }}> / {r.max_score}</span>{pct != null && <span className={pct >= 70 ? "tone-g" : pct >= 40 ? "tone-a" : "tone-r"} style={{ marginLeft: 8, fontWeight: 700 }}>{pct}%</span>}</> : <span className="jg-pill warn">In progress</span>}</td>
                      <td className="r">
                        {r.status === "submitted" ? (
                          <span style={{ display: "inline-flex", gap: 6 }}>
                            <Link href={`/results/${r.id}`} className="jg-btn jg-btn-ghost jg-btn-sm">Analysis</Link>
                            <Link href={`/results/${r.id}/solution`} className="jg-btn jg-btn-quiet jg-btn-sm">Solutions</Link>
                          </span>
                        ) : <Link href={`/attempt/${r.id}`} className="jg-btn jg-btn-primary jg-btn-sm">Resume</Link>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
