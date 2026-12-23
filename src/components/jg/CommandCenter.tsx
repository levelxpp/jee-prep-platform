"use client";

import Link from "next/link";
import dynamic from "next/dynamic";
import type { CityItem } from "./ChapterCity3D";
import { ElementTile, PeriodicTable, chapterSymbol, familyOf } from "./Elements";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowUpRight, BarChart3, Box, LayoutGrid, Crosshair, Flame, Play, Radio, Target, Trophy, Zap } from "lucide-react";
import { useSession } from "@/hooks/useSession";
import { useContests } from "@/hooks/useContests";
import {
  LADDER_MAX, TIERS, accTone, clock, drillAccuracy, errorText, examHref, fmt, greeting, relDay, shortSubject, shown,
  startDrill, subjectTone, tierOf, todayIST, useOverview, useRpc, weakestChapter,
  type DrillSummary, type Overview, type Profile,
} from "./lib";

const Atom3D = dynamic(() => import("./Atom3D"), { ssr: false });
const ChapterCity3D = dynamic(() => import("./ChapterCity3D"), { ssr: false, loading: () => <div className="jg-city jg-skel" /> });

export default function CommandCenter() {
  const router = useRouter();
  const { profile } = useSession();
  const { data: ov, error, reload } = useOverview();
  const { data: chem } = useRpc<Profile>("adaptive_profile", { p_subject: "Chemistry" });
  const { contests } = useContests();
  const [launching, setLaunching] = useState("");
  const [launchErr, setLaunchErr] = useState("");

  async function go(label: string, opts: Parameters<typeof startDrill>[0]) {
    setLaunchErr("");
    setLaunching(label);
    try { router.push(await startDrill(opts)); }
    catch (e) { setLaunching(""); setLaunchErr(errorText(e)); }
  }

  if (error) {
    return (
      <div className="jg-panel jg-panel-pad" style={{ marginTop: 18 }}>
        <div className="jg-error">{errorText(error)}</div>
        <button className="jg-btn jg-btn-ghost" style={{ marginTop: 12 }} onClick={reload}>Try again</button>
      </div>
    );
  }
  if (!ov) return <DashSkeleton />;

  const first = (profile?.full_name || profile?.username || "").split(" ")[0];
  const feature = (contests ?? []).find((c) => c.state === "live") ?? (contests ?? []).find((c) => c.state === "upcoming");

  return (
    <>
      <Hero ov={ov} name={first} />
      {launchErr && <div className="jg-error" style={{ marginTop: 14 }}>{launchErr}</div>}

      <div className="jg-dash-a">
        <RatingPanel ov={ov} />
        <NextUp ov={ov} chem={chem} onGo={go} />
      </div>

      {feature && (
        <Link href={`/contests/${feature.slug}`} className="jg-mock">
          <span className="jg-mock-icon">{feature.state === "live" ? <Radio size={22} /> : <Trophy size={22} />}</span>
          <div className="jg-mock-body">
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {feature.state === "live" ? <span className="jg-pill live"><i />Live now</span> : <span className="jg-pill brand">Upcoming</span>}
              <span style={{ fontSize: 12.5, color: "var(--ink-3)" }}>{feature.exam_name}</span>
            </div>
            <div className="jg-mock-title" style={{ marginTop: 6 }}>{feature.title}</div>
            <div className="jg-mock-meta">{feature.question_count} questions, {feature.total_marks} marks, {feature.duration_minutes} minutes</div>
          </div>
          {feature.state === "upcoming" && feature.start_time && <Countdown to={feature.start_time} />}
          <span className="jg-btn jg-btn-primary">{feature.state === "live" ? "Enter the test" : "View details"}</span>
        </Link>
      )}

      <Mastery chem={chem} onGo={go} busy={!!launching} />

      <HeatPanel initial={ov} />
      <div className="jg-dash-b">
        <StreakPanel ov={ov} />
        <AnswersPanel ov={ov} />
      </div>

      <RecentPanel recent={ov.recent} />

      {launching && (
        <div className="jg-launching" role="status">
          <div><div className="jg-spin" /><b>{launching}</b><span>Picking questions at your level…</span></div>
        </div>
      )}
    </>
  );
}

/* ── hero: rating ladder ── */
function Hero({ ov, name }: { ov: Overview; name: string }) {
  const { tier, next, index } = tierOf(ov.rating);
  const [shownAt, setShownAt] = useState(0);
  useEffect(() => { const id = requestAnimationFrame(() => setShownAt(ov.rating)); return () => cancelAnimationFrame(id); }, [ov.rating]);
  const pos = (r: number) => `${Math.min(100, (r / LADDER_MAX) * 100)}%`;
  const date = new Date().toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" });

  return (
    <section className="jg-hero" style={{ marginTop: 14 }}>
      <div className="jg-hero-top">
        <div>
          <div className="jg-hello">{greeting()}{name ? <>, <b>{name}</b></> : ""}. {date}.</div>
          <div className="jg-rating-row">
            <span className="jg-rating display" aria-label={`Rating ${ov.rating}`}>{ov.rating}</span>
            <div style={{ paddingBottom: 6 }}>
              <div className="jg-tier-name" style={{ color: tier.color }}>{tier.name}</div>
              <div className="jg-tier-meta">
                {ov.rating_month_delta !== 0 && (
                  <span className={`jg-delta ${ov.rating_month_delta > 0 ? "up" : "down"}`}>
                    {ov.rating_month_delta > 0 ? "▲" : "▼"} {Math.abs(ov.rating_month_delta)} this month
                  </span>
                )}
                {ov.rating_month_delta === 0 && "Your rating moves with every answer"}
              </div>
            </div>
          </div>
          <div className="jg-hero-facts">
          <div><div className="jg-fact-v">#{fmt(ov.rank)}</div><div className="jg-fact-l">of {fmt(ov.players)} rated</div></div>
          <div><div className="jg-fact-v">{ov.accuracy == null ? "—" : `${Math.round(ov.accuracy)}%`}</div><div className="jg-fact-l">accuracy</div></div>
          <div><div className="jg-fact-v">{fmt(ov.total)}</div><div className="jg-fact-l">questions</div></div>
          <div><div className="jg-fact-v">{fmt(ov.peak)}</div><div className="jg-fact-l">peak rating</div></div>
          </div>
        </div>
        <div className="jg-hero-atom">
          <Atom3D shells={index + 1} className="jg-atom" />
          <div className="jg-atom-cap">Your atom gains a shell at every tier. {6 - (index + 1) > 0 ? `${6 - (index + 1)} shells to go.` : "All six shells lit."}</div>
        </div>
      </div>

      <div className="jg-ladder" aria-hidden="true">
        <div className="jg-ladder-track">
          <div className="jg-ladder-fill" style={{ width: pos(shownAt) }} />
          {TIERS.slice(1).map((t) => <span key={t.name} className="jg-ladder-tick" style={{ left: pos(t.min) }} />)}
          <span className="jg-ladder-you" style={{ left: pos(shownAt) }} />
        </div>
        <div className="jg-ladder-labels">
          {TIERS.map((t, i) => (
            <div key={t.name} className={`jg-ladder-label${i <= index ? " reached" : ""}${Math.abs(i - index) <= 1 ? " near" : ""}`}
              style={i === TIERS.length - 1 ? { right: 0, textAlign: "right" } : { left: pos(t.min) }}>
              <b>{t.name}</b><span>{t.min}+</span>
            </div>
          ))}
        </div>
      </div>
      <div className="jg-ladder-next">
        {next
          ? <><b>{next.min - ov.rating} points</b> to {next.name}. About {Math.max(1, Math.ceil((next.min - ov.rating) / 12))} correct answers at your level.</>
          : <>Top tier reached. Hold it.</>}
      </div>
    </section>
  );
}

/* ── rating chart ── */
function RatingPanel({ ov }: { ov: Overview }) {
  const [range, setRange] = useState<"1M" | "3M" | "All">("All");
  const [now] = useState(() => Date.now());
  const data = useMemo(() => {
    const days = range === "1M" ? 31 : range === "3M" ? 92 : 100000;
    const from = now - days * 86400000;
    return ov.history.filter((h) => new Date(h.date).getTime() >= from)
      .map((h) => ({ ...h, label: new Date(h.date).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) }));
  }, [ov.history, range, now]);
  const { next } = tierOf(ov.rating);

  return (
    <section className="jg-panel jg-panel-pad">
      <div className="jg-panel-head">
        <div>
          <h2 className="jg-h2">Rating</h2>
          <div className="jg-h2-sub">One point on the line for every day you solved.</div>
        </div>
        <div className="jg-seg" role="tablist">
          {(["1M", "3M", "All"] as const).map((r) => <button key={r} className={range === r ? "on" : ""} onClick={() => setRange(r)}>{r}</button>)}
        </div>
      </div>
      {data.length < 2 ? (
        <div className="jg-chart-empty">
          <div>
            <BarChart3 size={22} style={{ marginBottom: 8 }} />
            <div>Your line starts after drills on two different days.</div>
            <div>Everyone starts at 0, and every answer moves you.</div>
          </div>
        </div>
      ) : (
        <div className="jg-chart">
          <ResponsiveContainer>
            <AreaChart data={data} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="jgRate" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2d3fe0" stopOpacity={0.22} />
                  <stop offset="100%" stopColor="#2d3fe0" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="#eef0f4" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#8a909d" }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis tick={{ fontSize: 11, fill: "#8a909d" }} tickLine={false} axisLine={false} width={40} domain={[0, "auto"]} allowDecimals={false} />
              {next && next.min <= Math.max(...data.map((d) => d.rating)) * 1.4 && (
                <ReferenceLine y={next.min} stroke={next.color} strokeDasharray="4 4" label={{ value: next.name, position: "insideTopRight", fontSize: 11, fill: next.color }} />
              )}
              <Tooltip
                cursor={{ stroke: "#2d3fe0", strokeWidth: 1, strokeDasharray: "3 3" }}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const p = payload[0].payload as { label: string; rating: number };
                  const i = data.findIndex((d) => d.label === p.label);
                  const diff = i > 0 ? p.rating - data[i - 1].rating : 0;
                  return (
                    <div style={{ background: "#161a23", color: "#fff", padding: "8px 12px", borderRadius: 10, fontSize: 12 }}>
                      <div style={{ opacity: 0.6 }}>{p.label}</div>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{p.rating}
                        {i > 0 && <span style={{ marginLeft: 8, color: diff >= 0 ? "#63e6be" : "#ffa8a8", fontSize: 12 }}>{diff >= 0 ? "+" : ""}{diff}</span>}
                      </div>
                    </div>
                  );
                }}
              />
              <Area type="monotone" dataKey="rating" stroke="#2d3fe0" strokeWidth={2.4} fill="url(#jgRate)" dot={false} activeDot={{ r: 5, fill: "#2d3fe0", stroke: "#fff", strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

/* ── the one recommended action ── */
function NextUp({ ov, chem, onGo }: { ov: Overview; chem: Profile | null; onGo: (label: string, o: Parameters<typeof startDrill>[0]) => void }) {
  const weak = weakestChapter(chem);
  const unfinished = ov.recent.find((d) => d.status !== "submitted");

  if (unfinished) {
    return (
      <section className="jg-next jg-tilt">
        <div className="jg-next-kicker"><Play size={14} /> Pick up where you left off</div>
        <div className="jg-next-title">#{unfinished.number} {unfinished.title}</div>
        <div className="jg-next-why">{unfinished.count} questions{unfinished.duration_min ? `, ${unfinished.duration_min} minutes` : ", untimed"}. Your answers are saved.</div>
        <div className="jg-next-stats">
          <div><b>{unfinished.count}</b><span>questions</span></div>
          <div><b>{relDay(unfinished.started_at)}</b><span>started</span></div>
        </div>
        <Link href={examHref(unfinished)} className="jg-btn jg-btn-primary jg-btn-lg">Resume drill</Link>
        <div className="jg-next-alt"><button onClick={() => onGo("Quick drill", { count: 10, duration: 15 })}>Or start a fresh quick drill</button></div>
      </section>
    );
  }

  if (weak && chem) {
    const r = shown(weak.rating);
    const acc = weak.attempts ? Math.round((100 * weak.correct) / weak.attempts) : null;
    return (
      <section className="jg-next jg-tilt">
        <div className="jg-next-kicker"><Target size={14} /> Recommended next</div>
        <div className="jg-next-title">{weak.name}</div>
        <div className="jg-next-why">
          {weak.attempts === 0
            ? "You haven't touched this chapter yet, and it carries real weight in the paper."
            : `Your weakest ${chem.subject} chapter. Ten questions here move your rating the most.`}
        </div>
        <div className="jg-next-stats">
          <div><b>{r}</b><span>chapter rating</span></div>
          <div><b>{acc == null ? "—" : `${acc}%`}</b><span>accuracy</span></div>
          <div><b>{weak.questions}</b><span>questions</span></div>
        </div>
        <button className="jg-btn jg-btn-primary jg-btn-lg"
          onClick={() => onGo(weak.name, { subjects: [chem.subject], chapters: [`${chem.subject}|${weak.name}`], count: 10, duration: 20 })}>
          <Zap size={17} /> Start 10-question drill
        </button>
        <div className="jg-next-alt">
          <button onClick={() => onGo("Quick drill", { count: 10, duration: 15 })}>Quick mix</button>
          <button onClick={() => onGo("Full drill", { count: 30, duration: 60 })}>Full 30 · 60 min</button>
        </div>
      </section>
    );
  }

  return (
    <section className="jg-next jg-tilt">
      <div className="jg-next-kicker"><Zap size={14} /> Start here</div>
      <div className="jg-next-title">Your first drill</div>
      <div className="jg-next-why">Ten questions at your level. Every answer sets your rating and shows where you stand.</div>
      <div style={{ flex: 1, minHeight: 20 }} />
      <button className="jg-btn jg-btn-primary jg-btn-lg" onClick={() => onGo("Quick drill", { count: 10, duration: 15 })}><Zap size={17} /> Start quick drill</button>
    </section>
  );
}

/* ── chapter mastery map ── */
function Mastery({ chem, onGo, busy }: { chem: Profile | null; onGo: (label: string, o: Parameters<typeof startDrill>[0]) => void; busy: boolean }) {
  const [sort, setSort] = useState<"syllabus" | "weak" | "strong">("syllabus");
  const [view, setView] = useState<"table" | "3d">("table");
  const tone = subjectTone(chem?.subject ?? "Chemistry");
  const list = useMemo(() => {
    const cs = (chem?.chapters ?? []).filter((c) => c.questions > 0);
    if (sort === "weak") return [...cs].sort((a, b) => a.rating - b.rating);
    if (sort === "strong") return [...cs].sort((a, b) => b.rating - a.rating);
    return cs;
  }, [chem, sort]);
  const { numbers, symbols } = useMemo(() => {
    const numbers = new Map<string, number>(); const symbols = new Map<string, string>(); const taken = new Set<string>();
    (chem?.chapters ?? []).filter((c) => c.questions > 0).forEach((c, i) => { numbers.set(c.id, i + 1); symbols.set(c.id, chapterSymbol(c.name, taken)); });
    return { numbers, symbols };
  }, [chem]);
  const city = useMemo<CityItem[]>(() => (chem?.chapters ?? []).filter((c) => c.questions > 0).map((c) => ({
    id: c.id, n: numbers.get(c.id) ?? 0, symbol: symbols.get(c.id) ?? "?", name: c.name, family: familyOf(c.branch),
    acc: c.attempts ? Math.round((100 * c.correct) / c.attempts) : null, attempts: c.attempts, rating: shown(c.rating), questions: c.questions,
  })), [chem, numbers, symbols]);

  return (
    <section className="jg-panel jg-panel-pad jg-section">
      <div className="jg-panel-head" style={{ flexWrap: "wrap" }}>
        <div>
          <h2 className="jg-h2">Periodic table of your chapters</h2>
          <div className="jg-h2-sub">Every chapter as an element, with your rating in the corner. Click one to drill it.</div>
        </div>
        <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
          <span className={`jg-pill ${tone.key}`}><span className="jg-dot" style={{ background: tone.color }} />{chem?.subject ?? "Chemistry"}</span>
          <div className="jg-seg jg-seg-view">
            <button className={view === "table" ? "on" : ""} onClick={() => setView("table")}><LayoutGrid size={14} /> Table</button>
            <button className={view === "3d" ? "on" : ""} onClick={() => setView("3d")}><Box size={14} /> 3D</button>
          </div>
          {view === "table" && <div className="jg-seg">
            <button className={sort === "syllabus" ? "on" : ""} onClick={() => setSort("syllabus")}>Syllabus</button>
            <button className={sort === "weak" ? "on" : ""} onClick={() => setSort("weak")}>Weakest</button>
            <button className={sort === "strong" ? "on" : ""} onClick={() => setSort("strong")}>Strongest</button>
          </div>}
        </div>
      </div>
      {!chem ? (
        <div className="jg-ptable-flat">{Array.from({ length: 12 }).map((_, i) => <div key={i} className="jg-skel" style={{ height: 112, width: 104 }} />)}</div>
      ) : list.length === 0 ? (
        <div className="jg-wait">No chapters with questions yet.</div>
      ) : (
        <>
          {view === "3d" ? <ChapterCity3D items={city} disabled={busy}
            onPick={(it) => onGo(it.name, { subjects: [chem.subject], chapters: [`${chem.subject}|${it.name}`], count: 10, duration: 20 })} /> :
          <PeriodicTable items={list} flat={sort !== "syllabus"} familyKey={(c) => c.branch} render={(c) => {
            const acc = c.attempts ? Math.round((100 * c.correct) / c.attempts) : null;
            return (
              <ElementTile key={c.id} n={numbers.get(c.id) ?? 0} name={c.name} symbol={symbols.get(c.id) ?? "?"} family={familyOf(c.branch)}
                rating={shown(c.rating)} acc={acc} attempts={c.attempts} questions={c.questions} disabled={busy}
                hint={<><Zap size={12} /> Drill 10 questions</>}
                onClick={() => onGo(c.name, { subjects: [chem.subject], chapters: [`${chem.subject}|${c.name}`], count: 10, duration: 20 })} />
            );
          }} />}
          <div className="jg-ptable-key">
            <span>Top left: chapter number. Top right: your rating.</span>
            <span><span className="jg-dot" style={{ background: "var(--bad)" }} />Under 45%</span>
            <span><span className="jg-dot" style={{ background: "var(--warn)" }} />45 to 69%</span>
            <span><span className="jg-dot" style={{ background: "var(--good)" }} />70% and up</span>
            <span>White tiles are not started yet.</span>
            <span style={{ marginLeft: "auto" }}>Physics and Maths chapters appear as their questions are added.</span>
          </div>
        </>
      )}
    </section>
  );
}

/* ── heatmap ── */
function HeatPanel({ initial }: { initial: Overview }) {
  const thisYear = initial.year;
  const [year, setYear] = useState(thisYear);
  const { data } = useRpc<Overview>("ultimate_overview", year === thisYear ? undefined : { p_year: year });
  const counts = (year === thisYear ? initial : data)?.heatmap ?? null;
  const today = todayIST();

  const { weeks, months, total, active } = useMemo(() => {
    const start = new Date(Date.UTC(year, 0, 1));
    const end = new Date(Date.UTC(year, 11, 31));
    const cells: { key: string; n: number; pad?: boolean }[] = [];
    for (let i = 0; i < start.getUTCDay(); i++) cells.push({ key: `p${i}`, n: 0, pad: true });
    let total = 0; let active = 0;
    for (let d = new Date(start); d <= end; d = new Date(d.getTime() + 86400000)) {
      const iso = d.toISOString().slice(0, 10);
      const n = counts?.[iso] ?? 0;
      total += n; if (n) active += 1;
      cells.push({ key: iso, n });
    }
    const weeks: typeof cells[] = [];
    for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
    // label a column when a new month starts in it
    let lastM = "";
    const months = weeks.map((w) => {
      const firstReal = w.find((c) => !c.pad);
      const mm = firstReal ? firstReal.key.slice(0, 7) : "";
      if (!mm || mm === lastM) return "";
      lastM = mm;
      return new Date(firstReal!.key).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" });
    });
    return { weeks, months, total, active };
  }, [counts, year]);

  const lvl = (n: number) => (n === 0 ? "" : n < 5 ? "h1" : n < 10 ? "h2" : n < 20 ? "h3" : "h4");

  return (
    <section className="jg-panel jg-panel-pad jg-section">
      <div className="jg-panel-head">
        <div>
          <h2 className="jg-h2">Practice calendar</h2>
          <div className="jg-h2-sub">{fmt(total)} questions on {active} day{active === 1 ? "" : "s"} in {year}.</div>
        </div>
        <div className="jg-seg">
          {[thisYear - 1, thisYear, thisYear + 1].map((y) => <button key={y} className={y === year ? "on" : ""} onClick={() => setYear(y)}>{y}</button>)}
        </div>
      </div>
      <div className="jg-heat-wrap"><div className="jg-heat-inner">
        <div className="jg-heat-months">{months.map((m, i) => <span key={i}>{m}</span>)}</div>
        <div className="jg-heat" style={{ opacity: counts ? 1 : 0.4 }}>
          {weeks.flat().map((c) => (
            <i key={c.key} className={`${c.pad ? "pad" : lvl(c.n)}${c.key === today ? " today" : ""}`}
              title={c.pad ? undefined : `${new Date(c.key).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" })}: ${c.n} question${c.n === 1 ? "" : "s"}`} />
          ))}
        </div>
      </div></div>
      <div className="jg-heat-foot">
        <span>Days are in India time. Today has the yellow ring.</span>
        <span className="jg-heat-scale">Less <i style={{ background: "var(--line-2)" }} /><i style={{ background: "#d6dbff" }} /><i style={{ background: "#9ea8ff" }} /><i style={{ background: "#5b6bf0" }} /><i style={{ background: "var(--brand-2)" }} /> More</span>
      </div>
    </section>
  );
}

/* ── streak + accuracy ── */
function StreakPanel({ ov }: { ov: Overview }) {
  const [now] = useState(() => Date.now());
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now - (6 - i) * 86400000);
    const iso = d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    return { iso, label: d.toLocaleDateString("en-IN", { weekday: "narrow", timeZone: "Asia/Kolkata" }), on: (ov.heatmap[iso] ?? 0) > 0 };
  }), [ov.heatmap, now]);
  const solvedToday = days[6].on;
  const facts = useMemo(() => {
    let week = 0; let month = 0; let best = 0;
    for (let i = 0; i < 30; i++) {
      const iso = new Date(now - i * 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
      const n = ov.heatmap[iso] ?? 0;
      if (i < 7) week += n;
      if (n) month += 1;
    }
    Object.values(ov.heatmap).forEach((n) => { if (n > best) best = n; });
    return { week, month, best };
  }, [ov.heatmap, now]);

  return (
    <section className="jg-panel jg-panel-pad">
      <div className="jg-streak">
        <Flame size={44} className={`jg-flame${ov.streak ? "" : " cold"}`} fill={ov.streak ? "currentColor" : "none"} />
        <div>
          <div className="jg-streak-n num">{ov.streak}</div>
          <div style={{ color: "var(--ink-2)", fontSize: 13, marginTop: 4 }}>
            {ov.streak === 0 ? "Solve one question today to start a streak." : solvedToday ? "day streak. Today is done." : "day streak. Solve today to keep it."}
          </div>
        </div>
      </div>
      <div className="jg-streak-days">
        {days.map((d, i) => <div key={d.iso} className={`jg-streak-day${d.on ? " on" : ""}${i === 6 ? " today" : ""}`}><i />{d.label}</div>)}
      </div>
      <div className="jg-split-legend" style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--line-2)" }}>
        <div><b>{fmt(facts.week)}</b><span>questions this week</span></div>
        <div><b>{facts.month}<span style={{ fontSize: 14, color: "var(--ink-3)" }}>/30</span></b><span>active days</span></div>
        <div><b>{fmt(facts.best)}</b><span>best day this year</span></div>
      </div>
    </section>
  );
}

function AnswersPanel({ ov }: { ov: Overview }) {
  const tried = ov.correct + ov.incorrect + ov.skipped;
  const pct = (n: number) => (tried ? (n / tried) * 100 : 0);
  return (
    <section className="jg-panel jg-panel-pad">
      <h2 className="jg-h2">Where your answers went</h2>
      <div className="jg-h2-sub">All drill answers, and your accuracy in each subject.</div>
      <div>
        <div className="jg-split">
          <i style={{ width: `${pct(ov.correct)}%`, background: "var(--good)" }} />
          <i style={{ width: `${pct(ov.incorrect)}%`, background: "var(--bad)" }} />
          <i style={{ width: `${pct(ov.skipped)}%`, background: "#d4d8e0" }} />
          {!tried && <i style={{ width: "100%", background: "var(--line-2)" }} />}
        </div>
        <div className="jg-split-legend">
          <div><b className="tone-g">{fmt(ov.correct)}</b><span><span className="jg-dot" style={{ background: "var(--good)" }} />Correct</span></div>
          <div><b className="tone-r">{fmt(ov.incorrect)}</b><span><span className="jg-dot" style={{ background: "var(--bad)" }} />Incorrect</span></div>
          <div><b style={{ color: "var(--ink-2)" }}>{fmt(ov.skipped)}</b><span><span className="jg-dot" style={{ background: "#d4d8e0" }} />Skipped</span></div>
        </div>
      </div>

      {ov.subjects.length > 0 && (
        <div className="jg-subjects">
          {ov.subjects.map((s) => {
            const tone = subjectTone(s.subject);
            const acc = s.accuracy == null ? null : Math.round(s.accuracy);
            return (
              <div key={s.subject} className="jg-subj-row">
                <span style={{ display: "inline-flex", gap: 7, alignItems: "center", fontWeight: 600 }}><span className="jg-dot" style={{ background: tone.color }} />{shortSubject(s.subject)}</span>
                <span className="bar"><i style={{ width: `${acc ?? 0}%`, background: tone.color }} /></span>
                <span className="v">{acc == null ? "—" : `${acc}%`}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

/* ── recent drills ── */
export function DrillRow({ d }: { d: DrillSummary }) {
  const done = d.status === "submitted";
  const acc = drillAccuracy(d);
  const subjects = d.subjects?.length ? d.subjects : [];
  return (
    <div className="jg-row">
      <div className="jg-row-no">#{d.number}</div>
      <div style={{ minWidth: 0 }}>
        <div className="jg-row-title">{d.title}</div>
        <div className="jg-row-meta">
          {subjects.map((s) => <span key={s} className={`jg-pill ${subjectTone(s).key}`}>{shortSubject(s)}</span>)}
          {(d.sources ?? []).slice(0, 1).map((s) => <span key={s} className="jg-pill">{s}</span>)}
          <span>{d.count} questions</span>
          <span>{d.duration_min ? `${d.duration_min} min` : "untimed"}</span>
          <span>{relDay(d.started_at)}, {clock(d.started_at)}</span>
        </div>
      </div>
      <div className="jg-row-score">
        {done ? (
          <>
            <b className={accTone(acc)}>{acc}%</b>
            <span>{d.correct}/{d.count} correct{d.rating_delta != null ? ` · ${d.rating_delta >= 0 ? "+" : ""}${d.rating_delta}` : ""}</span>
          </>
        ) : <span className="jg-pill warn">{d.status === "in_progress" ? "In progress" : "Not started"}</span>}
      </div>
      <div className="jg-row-acts">
        {done && d.attempt_id ? (
          <>
            <Link href={`/results/${d.attempt_id}`} className="jg-btn jg-btn-ghost jg-btn-sm">Analysis</Link>
            <Link href={`/results/${d.attempt_id}/solution`} className="jg-btn jg-btn-quiet jg-btn-sm">Solutions</Link>
          </>
        ) : (
          <Link href={examHref(d)} className="jg-btn jg-btn-primary jg-btn-sm"><Play size={13} /> {d.status === "in_progress" ? "Resume" : "Start"}</Link>
        )}
      </div>
    </div>
  );
}

function RecentPanel({ recent }: { recent: DrillSummary[] }) {
  return (
    <section className="jg-panel jg-panel-pad jg-section">
      <div className="jg-panel-head">
        <div>
          <h2 className="jg-h2">Recent drills</h2>
          <div className="jg-h2-sub">Open the analysis of any drill, or finish one you left.</div>
        </div>
        <Link href="/dashboard/ai-prep/practice" className="jg-btn jg-btn-ghost jg-btn-sm">All drills <ArrowUpRight size={14} /></Link>
      </div>
      {recent.length === 0 ? (
        <div className="jg-empty">
          <span className="jg-empty-icon"><Crosshair size={22} /></span>
          <h3>No drills yet</h3>
          <p>Build your first drill in the Strike Zone. It takes ten seconds.</p>
          <Link href="/dashboard/ai-prep/practice" className="jg-btn jg-btn-primary">Open Strike Zone</Link>
        </div>
      ) : (
        <div className="jg-rows">{recent.slice(0, 6).map((d) => <DrillRow key={d.id} d={d} />)}</div>
      )}
    </section>
  );
}

function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const ms = Math.max(0, new Date(to).getTime() - now);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), s = Math.floor((ms % 60000) / 1000);
  return <span className="jg-count">{h}h {String(m).padStart(2, "0")}m {String(s).padStart(2, "0")}s</span>;
}

function DashSkeleton() {
  return (
    <div style={{ marginTop: 14 }}>
      <div className="jg-skel" style={{ height: 250, borderRadius: 24 }} />
      <div className="jg-dash-a"><div className="jg-skel" style={{ height: 330 }} /><div className="jg-skel" style={{ height: 330 }} /></div>
      <div className="jg-skel" style={{ height: 300, marginTop: 18 }} />
    </div>
  );
}
