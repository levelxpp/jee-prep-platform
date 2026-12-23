"use client";

import { ElementTile, PeriodicTable, chapterSymbol, familyOf } from "./Elements";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Atom, Check, Crosshair, FlaskConical, Infinity as InfinityIcon, Minus, Plus, Search, Sigma, Target, Timer, Zap } from "lucide-react";
import { DrillRow } from "./CommandCenter";
import {
  errorText, fmt, relDay, shortSubject, shown, startDrill, subjectTone, useOverview, useRpc,
  type Catalog, type Profile,
} from "./lib";

const toggle = (set: string[], v: string) => (set.includes(v) ? set.filter((x) => x !== v) : [...set, v]);
const SUBJECT_ICON: Record<string, typeof Atom> = { Physics: Atom, Chemistry: FlaskConical, Mathematics: Sigma };
const TIMERS = [0, 15, 30, 45, 60, 90];

type Preset = { id: string; title: string; sub: string; icon: typeof Zap; tone: string; soft: string; count: number; duration: number; weak?: boolean };
const PRESETS: Preset[] = [
  { id: "sprint", title: "Quick sprint", sub: "10 questions, 15 min", icon: Zap, tone: "var(--brand)", soft: "var(--brand-soft)", count: 10, duration: 15 },
  { id: "weak", title: "Weak-zone attack", sub: "Your 3 weakest chapters, 20 questions", icon: Target, tone: "var(--bad)", soft: "var(--bad-soft)", count: 20, duration: 30, weak: true },
  { id: "full", title: "Full drill", sub: "30 questions, 60 min", icon: Timer, tone: "var(--phy)", soft: "var(--phy-soft)", count: 30, duration: 60 },
  { id: "untimed", title: "Untimed practice", sub: "15 questions, no clock", icon: InfinityIcon, tone: "var(--chem)", soft: "var(--chem-soft)", count: 15, duration: 0 },
];

export default function StrikeZone() {
  const router = useRouter();
  const { data: cat, error: catErr } = useRpc<Catalog>("ultimate_catalog");
  const { data: ov } = useOverview();
  const { data: chem } = useRpc<Profile>("adaptive_profile", { p_subject: "Chemistry" });

  const [preset, setPreset] = useState<string | null>(null);
  const [count, setCount] = useState(20);
  const [duration, setDuration] = useState(30);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [chapters, setChapters] = useState<string[]>([]);
  const [topics, setTopics] = useState<string[]>([]);
  const [sources, setSources] = useState<string[]>([]);
  const [chq, setChq] = useState("");
  const [tq, setTq] = useState("");
  const [launching, setLaunching] = useState(false);
  const [err, setErr] = useState("");

  const ratingOf = useMemo(() => {
    const m = new Map<string, { r: number; attempts: number; acc: number | null }>();
    (chem?.chapters ?? []).forEach((c) => m.set(`${chem!.subject}|${c.name}`, { r: shown(c.rating), attempts: c.attempts, acc: c.attempts ? Math.round((100 * c.correct) / c.attempts) : null }));
    return m;
  }, [chem]);
  const branchOf = useMemo(() => {
    const m = new Map<string, string | null>();
    (chem?.chapters ?? []).forEach((c) => m.set(`${chem!.subject}|${c.name}`, c.branch));
    return m;
  }, [chem]);

  const chapterList = useMemo(() => {
    if (!cat) return [];
    const subs = subjects.length ? cat.subjects.filter((s) => subjects.includes(s.name)) : cat.subjects;
    return subs.flatMap((s) => s.chapters.map((c) => ({ ...c, subject: s.name, key: `${s.name}|${c.name}` })));
  }, [cat, subjects]);
  // Element numbers follow the syllabus order of the chapter profile, so they match the Command Center.
  const { elNum, elSym } = useMemo(() => {
    const elNum = new Map<string, number>(); const elSym = new Map<string, string>(); const taken = new Set<string>();
    const order = (chem?.chapters ?? []).filter((c) => c.questions > 0).map((c) => `${chem!.subject}|${c.name}`);
    const rest = (cat?.subjects ?? []).flatMap((s) => s.chapters.map((c) => `${s.name}|${c.name}`)).filter((k) => !order.includes(k));
    [...order, ...rest].forEach((k, i) => { elNum.set(k, i + 1); elSym.set(k, chapterSymbol(k.split("|")[1], taken)); });
    return { elNum, elSym };
  }, [cat, chem]);
  const topicList = useMemo(() => chapterList.filter((c) => chapters.includes(c.key))
    .flatMap((c) => c.topics.map((t) => ({ ...t, chapter: c.name, key: `${c.key}|${t.name}` }))), [chapterList, chapters]);

  const available = useMemo(() => {
    if (!cat) return 0;
    if (topics.length) return topicList.filter((t) => topics.includes(t.key)).reduce((a, t) => a + t.count, 0);
    const pool = chapterList.filter((c) => chapters.length === 0 || chapters.includes(c.key));
    return pool.reduce((a, c) => a + (sources.length ? sources.reduce((b, s) => b + (c.sources?.[s] ?? 0), 0) : c.count), 0);
  }, [cat, chapterList, chapters, topics, topicList, sources]);

  function pickSubject(name: string) {
    const next = toggle(subjects, name);
    setSubjects(next); setPreset(null);
    if (next.length) {
      setChapters((cs) => cs.filter((k) => next.includes(k.split("|")[0])));
      setTopics((ts) => ts.filter((k) => next.includes(k.split("|")[0])));
    }
  }
  function pickChapter(key: string) {
    const next = toggle(chapters, key);
    setChapters(next); setPreset(null);
    setTopics((ts) => ts.filter((k) => next.includes(k.split("|").slice(0, 2).join("|"))));
  }
  function weakest(n: number) {
    const ranked = chapterList.filter((c) => c.count > 0)
      .map((c) => ({ key: c.key, r: ratingOf.get(c.key)?.r ?? 0, att: ratingOf.get(c.key)?.attempts ?? 0 }))
      .sort((a, b) => a.r - b.r || a.att - b.att);
    return ranked.slice(0, n).map((x) => x.key);
  }
  function applyPreset(p: Preset) {
    setPreset(p.id); setCount(p.count); setDuration(p.duration); setTopics([]);
    if (p.weak) {
      const keys = weakest(3);
      setChapters(keys);
      setSubjects([...new Set(keys.map((k) => k.split("|")[0]))]);
    }
  }

  async function launch() {
    setErr("");
    if (available === 0) { setErr("No questions match these filters. Remove a filter or pick another chapter."); return; }
    setLaunching(true);
    try {
      router.push(await startDrill({ subjects, chapters, topics, sources, count: Math.min(count, available), duration }));
    } catch (e) { setLaunching(false); setErr(errorText(e)); }
  }

  if (catErr) return <div className="jg-error" style={{ marginTop: 18 }}>{errorText(catErr)}</div>;

  const q = (s: string, t: string) => s.toLowerCase().includes(t.trim().toLowerCase());
  const realCount = Math.min(count, available);
  const pace = duration && realCount ? Math.round((duration * 60) / realCount) : null;

  return (
    <>
      <div className="jg-head">
        <div>
          <h1 className="jg-h1">Strike Zone</h1>
          <div className="jg-sub">Choose what to practise and the rules. Questions are picked just above your level, so every drill pushes you a little.</div>
        </div>
        {ov && (
          <div style={{ display: "flex", gap: 26 }}>
            <div><div className="jg-fact-v">{fmt(ov.tests)}</div><div className="jg-fact-l">drills done</div></div>
            <div><div className="jg-fact-v tone-g">{fmt(ov.correct)}</div><div className="jg-fact-l">solved right</div></div>
            <div><div className="jg-fact-v">{ov.accuracy == null ? "—" : `${Math.round(ov.accuracy)}%`}</div><div className="jg-fact-l">accuracy</div></div>
          </div>
        )}
      </div>

      <div className="jg-presets">
        {PRESETS.map((p) => {
          const Icon = p.icon;
          return (
            <button key={p.id} className={`jg-preset jg-tilt${preset === p.id ? " on" : ""}`} onClick={() => applyPreset(p)} disabled={!cat}>
              <span className="jg-preset-icon" style={{ background: p.soft, color: p.tone }}><Icon size={19} /></span>
              <span><b>{p.title}</b><span>{p.sub}</span></span>
            </button>
          );
        })}
      </div>

      <div className="jg-sz">
        <div className="jg-panel">
          {/* 1. subjects */}
          <div className="jg-step">
            <div className="jg-step-head">
              <span className={`jg-step-n${subjects.length ? " done" : ""}`}>1</span>
              <div><div className="jg-step-t">Subjects</div><div className="jg-step-s">{subjects.length ? `${subjects.length} picked` : "All subjects if you pick none"}</div></div>
            </div>
            <div className="jg-subj-tiles">
              {(["Physics", "Chemistry", "Mathematics"] as const).map((name) => {
                const s = cat?.subjects.find((x) => x.name === name);
                const tone = subjectTone(name);
                const Icon = SUBJECT_ICON[name];
                const on = subjects.includes(name);
                return (
                  <button key={name} className={`jg-subj-tile jg-tilt${on ? " on" : ""}`} disabled={!s || s.count === 0} onClick={() => pickSubject(name)}
                    style={{ ["--tone" as string]: tone.color, ...(on ? { borderColor: tone.color, background: tone.soft } : {}) }}>
                    <span className="ic" style={{ background: tone.soft, color: tone.color }}><Icon size={18} /></span>
                    <span className="tick"><Check size={13} strokeWidth={3} /></span>
                    <b style={{ color: "var(--ink)" }}>{shortSubject(name)}</b>
                    <span>{s && s.count ? `${fmt(s.count)} questions · ${s.chapters.length} chapters` : "Questions coming soon"}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. chapters */}
          <div className="jg-step">
            <div className="jg-step-head">
              <span className={`jg-step-n${chapters.length ? " done" : ""}`}>2</span>
              <div><div className="jg-step-t">Chapters</div><div className="jg-step-s">{chapters.length ? `${chapters.length} picked` : "All chapters if you pick none. Click elements to add them; your rating is in each corner."}</div></div>
              <div className="jg-step-act">
                <button className="jg-btn jg-btn-ghost jg-btn-sm" onClick={() => { const k = weakest(3); setChapters(k); setPreset(null); }} disabled={!chapterList.length}><Target size={13} /> Weakest 3</button>
                {chapters.length > 0 && <button className="jg-btn jg-btn-quiet jg-btn-sm" onClick={() => { setChapters([]); setTopics([]); }}>Clear</button>}
              </div>
            </div>
            {!cat ? <div className="jg-skel" style={{ height: 180 }} /> : (
              <>
                <div className="jg-list-tools">
                  <div className="jg-list-search"><Search size={15} /><input className="jg-input" placeholder="Search chapters" value={chq} onChange={(e) => setChq(e.target.value)} /></div>
                </div>
                {chapterList.filter((c) => q(c.name, chq)).length === 0
                  ? <div className="jg-wait">No chapter matches “{chq}”.</div>
                  : <PeriodicTable items={chapterList.filter((c) => q(c.name, chq)).sort((a, b) => (elNum.get(a.key) ?? 999) - (elNum.get(b.key) ?? 999))} familyKey={(c) => branchOf.get(c.key) ?? null} render={(c) => {
                      const rr = ratingOf.get(c.key);
                      const on = chapters.includes(c.key);
                      return (
                        <ElementTile key={c.key} n={elNum.get(c.key) ?? 0} symbol={elSym.get(c.key) ?? "?"} family={familyOf(branchOf.get(c.key))}
                          name={c.name} rating={rr?.r ?? 0} acc={rr?.acc ?? null} attempts={rr?.attempts ?? 0} questions={c.count}
                          selected={on} dim={chapters.length > 0 && !on} onClick={() => pickChapter(c.key)} />
                      );
                    }} />}
              </>
            )}
          </div>

          {/* 3. topics */}
          <div className="jg-step">
            <div className="jg-step-head">
              <span className={`jg-step-n${topics.length ? " done" : ""}`}>3</span>
              <div><div className="jg-step-t">Topics</div><div className="jg-step-s">{topics.length ? `${topics.length} picked` : "Optional. Narrow a chapter down to the exact topics."}</div></div>
              {topics.length > 0 && <div className="jg-step-act"><button className="jg-btn jg-btn-quiet jg-btn-sm" onClick={() => setTopics([])}>Clear</button></div>}
            </div>
            {chapters.length === 0 ? (
              <div className="jg-wait">Pick a chapter to see its topics.</div>
            ) : topicList.length === 0 ? (
              <div className="jg-wait">These chapters have no topic tags yet. The whole chapter will be used.</div>
            ) : (
              <>
                {topicList.length > 8 && <div className="jg-list-tools"><div className="jg-list-search"><Search size={15} /><input className="jg-input" placeholder="Search topics" value={tq} onChange={(e) => setTq(e.target.value)} /></div></div>}
                <div className="jg-pick-list">
                  {topicList.filter((t) => q(t.name, tq)).map((t) => {
                    const on = topics.includes(t.key);
                    return (
                      <button key={t.key} className={`jg-pick${on ? " on" : ""}`} onClick={() => { setTopics(toggle(topics, t.key)); setPreset(null); }}>
                        <span className="jg-check">{on && <Check size={12} strokeWidth={3} />}</span>
                        <span className="jg-pick-name">{t.name}<span className="jg-pick-sub"> · {t.chapter}</span></span>
                        <span className="jg-pick-count">{t.count}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* 4. rules */}
          <div className="jg-step">
            <div className="jg-step-head">
              <span className="jg-step-n done">4</span>
              <div><div className="jg-step-t">Rules</div><div className="jg-step-s">How many questions, how long, and from which papers.</div></div>
            </div>
            <div className="jg-rules">
              <div>
                <label className="jg-label" htmlFor="jg-count">Questions</label>
                <div className="jg-stepper">
                  <button onClick={() => { setCount((c) => Math.max(1, c - 5)); setPreset(null); }} aria-label="Fewer"><Minus size={15} /></button>
                  <input id="jg-count" inputMode="numeric" value={count} onChange={(e) => { setCount(Math.max(1, Math.min(200, Number(e.target.value.replace(/\D/g, "")) || 1))); setPreset(null); }} />
                  <button onClick={() => { setCount((c) => Math.min(200, c + 5)); setPreset(null); }} aria-label="More"><Plus size={15} /></button>
                </div>
                <input className="jg-range" type="range" min={1} max={Math.max(10, Math.min(100, available || 100))} value={Math.min(count, 100)} onChange={(e) => { setCount(Number(e.target.value)); setPreset(null); }} aria-label="Questions slider" />
                {available > 0 && count > available && <div className="jg-hint" style={{ color: "var(--warn)" }}>Only {available} match, so the drill will have {available}.</div>}
              </div>
              <div>
                <span className="jg-label">Timer</span>
                <div className="jg-seg grid">
                  {TIMERS.map((t) => <button key={t} className={duration === t ? "on" : ""} onClick={() => { setDuration(t); setPreset(null); }}>{t === 0 ? "Off" : `${t}m`}</button>)}
                </div>
                <div className="jg-hint">{duration === 0 ? "No clock. Take as long as you need." : pace ? `About ${Math.floor(pace / 60)}:${String(pace % 60).padStart(2, "0")} per question. JEE Main averages 3:00.` : ""}</div>
              </div>
            </div>
            <div style={{ marginTop: 20 }}>
              <span className="jg-label">Sources</span>
              <div className="jg-src-chips">
                <button className={`jg-src${sources.length === 0 ? " on" : ""}`} onClick={() => setSources([])}>Any source</button>
                {(cat?.sources ?? []).map((s) => (
                  <button key={s.name} className={`jg-src${sources.includes(s.name) ? " on" : ""}`} onClick={() => { setSources(toggle(sources, s.name)); setPreset(null); }}>
                    {s.name} <small>{fmt(s.count)}</small>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ticket */}
        <aside className="jg-ticket">
          <div className="jg-ticket-card">
            <div className="jg-ticket-top">
              <small>Questions that match</small>
              <div className="jg-ticket-n num">{cat ? fmt(available) : "…"}<em>{cat ? `of ${fmt(cat.total)}` : ""}</em></div>
            </div>
            <div className="jg-ticket-tear" />
            <div className="jg-ticket-body">
              <div className="jg-kv"><span>Questions</span><b className="num">{realCount}</b></div>
              <div className="jg-kv"><span>Time</span><b>{duration ? `${duration} minutes` : "Untimed"}</b></div>
              <div className="jg-kv"><span>Subjects</span><b>{subjects.length ? subjects.map(shortSubject).join(", ") : "All"}</b></div>
              <div className="jg-kv"><span>Chapters</span><b title={chapters.map((c) => c.split("|")[1]).join(", ")}>{chapters.length ? (chapters.length === 1 ? chapters[0].split("|")[1] : `${chapters.length} chapters`) : "All"}</b></div>
              {topics.length > 0 && <div className="jg-kv"><span>Topics</span><b>{topics.length}</b></div>}
              <div className="jg-kv"><span>Sources</span><b>{sources.length ? sources.join(", ") : "Any"}</b></div>
              {err && <div className="jg-error" style={{ marginTop: 12 }}>{err}</div>}
              <button className="jg-btn jg-btn-primary jg-btn-lg jg-btn-block" style={{ marginTop: 16 }} onClick={launch} disabled={launching || !cat || available === 0}>
                <Crosshair size={18} /> {launching ? "Building your drill…" : "Strike now"}
              </button>
              <div className="jg-ticket-note">Opens in the NTA exam screen. Your rating updates when you submit.</div>
            </div>
          </div>
        </aside>
      </div>

      <History />

      {launching && (
        <div className="jg-launching" role="status">
          <div><div className="jg-spin" /><b>Building your drill</b><span>Picking {realCount} questions at your level…</span></div>
        </div>
      )}
    </>
  );
}

function History() {
  const { data: ov } = useOverview();
  const [filter, setFilter] = useState<"all" | "done" | "open">("all");
  const [term, setTerm] = useState("");

  const groups = useMemo(() => {
    const t = term.trim().toLowerCase();
    const list = (ov?.recent ?? []).filter((d) =>
      (filter === "all" || (filter === "done" ? d.status === "submitted" : d.status !== "submitted")) &&
      (!t || `#${d.number} ${d.number} ${d.title} ${(d.subjects ?? []).join(" ")} ${(d.chapters ?? []).join(" ")} ${relDay(d.started_at)}`.toLowerCase().includes(t)));
    const m = new Map<string, typeof list>();
    list.forEach((d) => { const k = relDay(d.started_at); m.set(k, [...(m.get(k) ?? []), d]); });
    return [...m.entries()];
  }, [ov, filter, term]);

  return (
    <section className="jg-panel jg-panel-pad jg-section">
      <div className="jg-panel-head" style={{ flexWrap: "wrap" }}>
        <div>
          <h2 className="jg-h2">Your drills</h2>
          <div className="jg-h2-sub">Search by number, chapter or date.</div>
        </div>
        <div className="jg-filters">
          <div className="jg-list-search" style={{ width: 260 }}><Search size={15} /><input className="jg-input" placeholder="Search drills" value={term} onChange={(e) => setTerm(e.target.value)} /></div>
          <div className="jg-seg">
            <button className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>All</button>
            <button className={filter === "done" ? "on" : ""} onClick={() => setFilter("done")}>Finished</button>
            <button className={filter === "open" ? "on" : ""} onClick={() => setFilter("open")}>Unfinished</button>
          </div>
        </div>
      </div>
      {!ov ? <div className="jg-skel" style={{ height: 160 }} /> : groups.length === 0 ? (
        <div className="jg-empty">
          <span className="jg-empty-icon"><Crosshair size={22} /></span>
          <h3>{ov.recent.length ? "Nothing matches" : "No drills yet"}</h3>
          <p>{ov.recent.length ? "Try another search or filter." : "Pick a preset above and press Strike now."}</p>
        </div>
      ) : groups.map(([day, list]) => (
        <div key={day}>
          <div className="jg-day">{day}</div>
          <div className="jg-rows">{list.map((d) => <DrillRow key={d.id} d={d} />)}</div>
        </div>
      ))}
    </section>
  );
}
