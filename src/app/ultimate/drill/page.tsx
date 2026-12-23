"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { accClass, drillAccuracy, errorText, examHref, fmt, shortSubject, subjectClass, type DrillSummary, type Overview } from "../data";

type Chapter = { name: string; count: number; sources: Record<string, number>; topics: { name: string; count: number }[] };
type Catalog = { total: number; subjects: { name: string; count: number; chapters: Chapter[] }[]; sources: { name: string; count: number }[] };

const toggle = (set: string[], v: string) => (set.includes(v) ? set.filter((x) => x !== v) : [...set, v]);

export default function StrikeZone() {
  const router = useRouter();
  const [cat, setCat] = useState<Catalog | null>(null);
  const [ov, setOv] = useState<Overview | null>(null);
  const [err, setErr] = useState("");

  const [count, setCount] = useState(30);
  const [duration, setDuration] = useState(60);
  const [sources, setSources] = useState<string[]>([]);
  const [srcOpen, setSrcOpen] = useState(false);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [chapters, setChapters] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [qs, setQs] = useState({ s: "", c: "", t: "" });
  const [launching, setLaunching] = useState(false);
  const [launchErr, setLaunchErr] = useState("");
  const srcRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sb = supabaseBrowser();
    Promise.all([sb.rpc("ultimate_catalog"), sb.rpc("ultimate_overview")]).then(([c, o]) => {
      if (c.error || o.error) { setErr(errorText(c.error ?? o.error)); return; }
      setCat(c.data as Catalog);
      setOv(o.data as Overview);
    });
  }, []);

  useEffect(() => {
    const close = (e: MouseEvent) => { if (srcRef.current && !srcRef.current.contains(e.target as Node)) setSrcOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  // chapters of the chosen subjects, and topics of the chosen chapters
  const chapterList = useMemo(() => {
    if (!cat || subjects.length === 0) return [];
    return cat.subjects.filter((s) => subjects.includes(s.name)).flatMap((s) => s.chapters.map((c) => ({ subject: s.name, ...c, key: `${s.name}|${c.name}` })));
  }, [cat, subjects]);
  const topicList = useMemo(() => chapterList.filter((c) => chapters.includes(c.key))
    .flatMap((c) => c.topics.map((t) => ({ ...t, chapter: c.name, key: `${c.key}|${t.name}` }))), [chapterList, chapters]);

  // questions matching the filters (topics are not split by source, so topic counts ignore sources)
  const available = useMemo(() => {
    if (!cat) return 0;
    const pool = cat.subjects.filter((s) => subjects.length === 0 || subjects.includes(s.name))
      .flatMap((s) => s.chapters.map((c) => ({ key: `${s.name}|${c.name}`, c })))
      .filter(({ key }) => chapters.length === 0 || chapters.includes(key));
    if (topics.length) return topicList.filter((t) => topics.includes(t.key)).reduce((a, t) => a + t.count, 0);
    return pool.reduce((a, { c }) => a + (sources.length ? sources.reduce((b, s) => b + (c.sources?.[s] ?? 0), 0) : c.count), 0);
  }, [cat, subjects, chapters, topics, topicList, sources]);

  function pickSubject(name: string | null) {
    const next = name == null ? [] : toggle(subjects, name);
    setSubjects(next);
    setChapters((cs) => cs.filter((k) => next.includes(k.split("|")[0])));
    setTopics((ts) => ts.filter((k) => next.includes(k.split("|")[0])));
  }
  function pickChapter(key: string | null) {
    const next = key == null ? [] : toggle(chapters, key);
    setChapters(next);
    setTopics((ts) => ts.filter((k) => next.includes(k.split("|").slice(0, 2).join("|"))));
  }

  async function launch() {
    setLaunchErr("");
    if (available === 0) { setLaunchErr("No questions match these filters. Widen your selection."); return; }
    setLaunching(true);
    const { data, error } = await supabaseBrowser().rpc("drill_start", {
      p_subjects: subjects, p_chapters: chapters, p_topics: topics, p_sources: sources,
      p_count: Math.max(1, Math.min(count || 1, 200)), p_duration: Math.max(0, Math.min(duration || 0, 600)),
    });
    if (error) { setLaunching(false); setLaunchErr(errorText(error)); return; }
    router.push(examHref(data as { practice_test_id: string }));
  }

  if (err) return <div className="card"><div className="card-body"><div className="err" style={{ margin: 0 }}>{err}</div></div></div>;
  if (!cat || !ov) return <div className="loading">Loading Strike Zone…</div>;

  const q = (s: string, t: string) => s.toLowerCase().includes(t.toLowerCase());
  const subjectTag = subjects.length === 0 ? "All" : subjects.length === 1 ? shortSubject(subjects[0]) : `${subjects.length}`;
  const sourceLabel = sources.length === 0 ? "Any source" : sources.length === 1 ? sources[0] : `${sources.length} sources`;
  const multiSubj = subjects.length > 1;

  return (
    <>
      <div className="page-header">
        <div>
          <div className="page-title">IIT <span>Strike Zone</span></div>
          <div className="page-sub">Pick targets. Set rules. Crack the paper.</div>
        </div>
        <div className="stat-strip">
          <div className="sc"><div className="sc-n b">{fmt(ov.tests)}</div><div className="sc-l">Tests</div></div>
          <div className="sc"><div className="sc-n g">{fmt(ov.streak)}</div><div className="sc-l">Streak</div></div>
          <div className="sc sc-locked"><div className="sc-n g">{fmt(ov.correct)}</div><div className="sc-l">Correct Solved</div></div>
          <div className="sc"><div className="sc-n r">{fmt(ov.incorrect)}</div><div className="sc-l">Incorrect</div></div>
          <div className="sc"><div className="sc-n a">{fmt(ov.skipped)}</div><div className="sc-l">Skipped</div></div>
          <div className="sc sc-locked"><div className="sc-n b">{ov.accuracy == null ? "—" : `${Math.round(ov.accuracy)}%`}</div><div className="sc-l">Accuracy</div></div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-header-title"><i className="ti ti-adjustments-horizontal" style={{ fontSize: 15 }} /> Build your Strike Zone</div>
          <div className="card-header-badge"><i className="ti ti-database" style={{ fontSize: 11, verticalAlign: -1, marginRight: 4 }} />{fmt(available)} questions available</div>
        </div>
        <div className="card-body">
          <div className="filter-label"><i className="ti ti-filter" /> Configure &amp; filter</div>

          <div className="controls-layout">
            <div className="left-stack">
              <label className="knob">
                <div className="knob-top"><div className="knob-lbl">Questions</div><div className="knob-icon"><i className="ti ti-list-numbers" /></div></div>
                <div className="knob-val"><input type="number" min={1} max={200} value={count || ""} onChange={(e) => setCount(parseInt(e.target.value) || 0)} /></div>
                <div className="knob-sub">max {fmt(Math.min(available, 200))}</div>
              </label>
              <label className="knob">
                <div className="knob-top"><div className="knob-lbl">Duration</div><div className="knob-icon"><i className="ti ti-clock" /></div></div>
                <div className="knob-val" style={{ display: "flex", alignItems: "baseline", gap: 2 }}>
                  <input type="number" min={0} max={600} value={Number.isNaN(duration) ? "" : duration} style={{ width: 44 }}
                         onChange={(e) => setDuration(e.target.value === "" ? 0 : parseInt(e.target.value))} />
                  <span style={{ fontSize: 12, fontWeight: 600, color: "#9ca3af" }}>min</span>
                </div>
                <div className="knob-sub">0 = no timer</div>
              </label>
              <div className="knob" ref={srcRef} onClick={() => setSrcOpen(true)}>
                <div className="knob-top"><div className="knob-lbl">Sources</div><div className="knob-icon"><i className="ti ti-files" /></div></div>
                <div className="knob-val" style={{ fontSize: 14, marginTop: 2 }}>{sourceLabel}</div>
                <div className="knob-sub">tap to change</div>
                {srcOpen && (
                  <div className="src-pop" onClick={(e) => e.stopPropagation()}>
                    <div className="cklist" style={{ maxHeight: 200 }}>
                      <label className="ck all"><input type="checkbox" checked={sources.length === 0} onChange={() => setSources([])} /> Any source</label>
                      {cat.sources.map((s) => (
                        <label key={s.name} className="ck">
                          <input type="checkbox" checked={sources.includes(s.name)} onChange={() => setSources(toggle(sources, s.name))} />
                          {s.name}<span className="cnt">{fmt(s.count)}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="step-row">
              <div className="step-head"><div className="snum">1</div><div className="stitle">Subject</div><div className="stag">{subjectTag}</div></div>
              <div className="step-body">
                <div className="sw"><i className="ti ti-search" /><input className="srch" placeholder="Search..." value={qs.s} onChange={(e) => setQs({ ...qs, s: e.target.value })} /></div>
                <div className="cklist">
                  <label className="ck all"><input type="checkbox" checked={subjects.length === 0} onChange={() => pickSubject(null)} /> All subjects</label>
                  {cat.subjects.filter((s) => q(s.name, qs.s)).map((s) => (
                    <label key={s.name} className="ck">
                      <input type="checkbox" checked={subjects.includes(s.name)} onChange={() => pickSubject(s.name)} />
                      {s.name}<span className="cnt">{fmt(s.count)}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            <div className="step-row">
              <div className="step-head"><div className="snum">2</div><div className="stitle">Chapter</div>
                {subjects.length > 0 && <div className="stag">{chapters.length === 0 ? "All" : chapters.length}</div>}</div>
              <div className="step-body">
                {subjects.length === 0 ? (
                  <div className="s-empty"><i className="ti ti-arrow-right" />Select subject first</div>
                ) : (
                  <>
                    <div className="sw"><i className="ti ti-search" /><input className="srch" placeholder="Search..." value={qs.c} onChange={(e) => setQs({ ...qs, c: e.target.value })} /></div>
                    <div className="cklist">
                      <label className="ck all"><input type="checkbox" checked={chapters.length === 0} onChange={() => pickChapter(null)} /> All chapters</label>
                      {chapterList.filter((c) => q(c.name, qs.c)).map((c) => (
                        <label key={c.key} className="ck">
                          <input type="checkbox" checked={chapters.includes(c.key)} onChange={() => pickChapter(c.key)} />
                          <span>{c.name}{multiSubj && <span className="grp"> · {shortSubject(c.subject)}</span>}</span><span className="cnt">{fmt(c.count)}</span>
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            <div className="step-row">
              <div className="step-head"><div className="snum">3</div><div className="stitle">Topic</div>
                {chapters.length > 0 && topicList.length > 0 && <div className="stag">{topics.length === 0 ? "All" : topics.length}</div>}</div>
              <div className="step-body">
                {chapters.length === 0 ? (
                  <div className="s-empty"><i className="ti ti-arrow-right" />Select chapter first</div>
                ) : topicList.length === 0 ? (
                  <div className="s-empty"><i className="ti ti-circle-check" />Whole chapter included</div>
                ) : (
                  <>
                    <div className="sw"><i className="ti ti-search" /><input className="srch" placeholder="Search..." value={qs.t} onChange={(e) => setQs({ ...qs, t: e.target.value })} /></div>
                    <div className="cklist">
                      <label className="ck all"><input type="checkbox" checked={topics.length === 0} onChange={() => setTopics([])} /> All topics</label>
                      {topicList.filter((t) => q(t.name, qs.t)).map((t) => (
                        <label key={t.key} className="ck">
                          <input type="checkbox" checked={topics.includes(t.key)} onChange={() => setTopics(toggle(topics, t.key))} />
                          {t.name}<span className="cnt">{fmt(t.count)}</span>
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>

          {launchErr && <div className="err">{launchErr}</div>}
          <button className="launch" onClick={launch} disabled={launching}>
            <i className="ti ti-player-play" style={{ fontSize: 16 }} /> {launching ? "Building your drill…" : "Strike Now"}
          </button>
          <div className="launch-note">Questions picked to target your weak zones · opens in the NTA exam screen</div>
        </div>
      </div>

      <RecentActivity drills={ov.recent} />
    </>
  );
}

function timeRange(d: DrillSummary) {
  const t = (s: string) => new Date(s).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true }).toUpperCase();
  return d.finished_at ? `${t(d.started_at)} – ${t(d.finished_at)}` : t(d.started_at);
}

function RecentActivity({ drills }: { drills: DrillSummary[] }) {
  const [search, setSearch] = useState("");
  const [mode, setMode] = useState("all");

  const groups = useMemo(() => {
    const s = search.trim().toLowerCase();
    const day = (d: DrillSummary) => new Date(d.finished_at ?? d.started_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
    const hit = (d: DrillSummary) => {
      if (!s) return true;
      const name = `${d.title} ${(d.chapters ?? []).join(" ")} ${(d.subjects ?? []).join(" ")}`.toLowerCase();
      const num = `test #${d.number} #${d.number} ${d.number}`;
      const date = day(d).toLowerCase();
      if (mode === "date") return date.includes(s);
      if (mode === "number") return num.includes(s.replace(/^test\s*/, ""));
      if (mode === "name") return name.includes(s);
      return name.includes(s) || num.includes(s) || date.includes(s);
    };
    const out: { day: string; items: DrillSummary[] }[] = [];
    for (const d of drills.filter(hit)) {
      const k = day(d);
      const g = out.find((x) => x.day === k);
      if (g) g.items.push(d); else out.push({ day: k, items: [d] });
    }
    return out;
  }, [drills, search, mode]);

  return (
    <div className="ra-outer">
      <div className="ra-header">
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}><i className="ti ti-history" /><span>Recent Activity</span></div>
        <div className="ra-search-row">
          <div className="ra-search-wrap">
            <i className="ti ti-search" />
            <input className="ra-search" placeholder="Search by date, test number or name..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="ra-filter-select" value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="all">All</option><option value="date">By Date</option>
            <option value="number">By Test No.</option><option value="name">By Name</option>
          </select>
        </div>
      </div>
      <div className="ra-scroll-box">
        {drills.length === 0 && <div className="empty-box"><i className="ti ti-target-arrow" />No drills yet. Build your first Strike Zone above.</div>}
        {drills.length > 0 && groups.length === 0 && <div className="empty-box"><i className="ti ti-search-off" />Nothing matches “{search}”.</div>}
        {groups.map((g) => (
          <div key={g.day} className="day-group">
            <div className="day-label"><span>{g.day}</span></div>
            <div className="day-row">
              {g.items.map((d) => {
                const pct = drillAccuracy(d);
                const subj = d.subjects ?? [];
                const chs = d.chapters ?? [];
                const sub = subj.length === 1 ? `${shortSubject(subj[0])} · ${chs.length === 1 ? chs[0] : `${chs.length} chapters`}` : `${subj.length ? "Mixed subjects" : "All Subjects"} · Mixed`;
                return (
                  <div key={d.id} className="act-card">
                    <div className="act-card-top">
                      <div className="act-watermark">{d.number}</div>
                      <div className="act-card-tag">Test #{d.number} <span style={{ color: "#9ca3af", fontWeight: 500 }}>{timeRange(d)}</span></div>
                      <div className="act-card-num" title={d.title}>{d.title}</div>
                      <div className="act-card-time" title={sub}>{sub}</div>
                    </div>
                    <div className="act-chip-row">
                      {subj.map((s) => <span key={s} className={`act-chip ${subjectClass(s)}`}>{shortSubject(s)}</span>)}
                      {(d.sources ?? []).map((s) => <span key={s} className="act-chip src">{s.replace("JEE Main PYQ", "PYQ").replace("JEEGPT Original", "Original")}</span>)}
                      <span className="act-chip">{d.count} Qs</span>
                      <span className="act-chip">{d.duration_min ? `${d.duration_min} min` : "Untimed"}</span>
                    </div>
                    <div className="act-card-bot">
                      {d.status === "submitted" && d.attempt_id ? (
                        <>
                          <div className="acc-wrap"><div className={`acc-n ${accClass(pct)}`}>{pct}%</div><div className="acc-s">{d.correct} / {d.count}</div></div>
                          <div className="act-btns">
                            <Link className="btn-primary" href={`/results/${d.attempt_id}`}><i className="ti ti-brain" style={{ fontSize: 10 }} /> Analysis</Link>
                            <Link className="btn-secondary" href={`/results/${d.attempt_id}/solution`}><i className="ti ti-file-text" style={{ fontSize: 10 }} /> Solutions</Link>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="acc-s">{d.status === "in_progress" ? "In progress" : "Not started"}</div>
                          <Link className="btn-primary" href={examHref(d)}><i className="ti ti-player-play" style={{ fontSize: 10 }} /> {d.status === "in_progress" ? "Resume" : "Start"}</Link>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
