"use client";

import { useEffect, useMemo, useState } from "react";
import { Target } from "lucide-react";

type DataMap = Record<string, Record<string, Record<number, number>>>;

// Marks -> percentile estimate for JEE Main 2026 (session 1), by exam date and shift.
export function PercentilePredictor() {
  const [data, setData] = useState<DataMap | null>(null);
  const [date, setDate] = useState("21 Jan 2026");
  const [shift, setShift] = useState("Shift 1");
  const [score, setScore] = useState(150);

  useEffect(() => {
    // The table is ~130 KB, so it is loaded only when this section is shown.
    import("@/data/jee2026Data").then(({ jee2026CSV }) => {
      const map: DataMap = {};
      for (const line of jee2026CSV.trim().split("\n").slice(1)) {
        const [d, s, m, p] = line.split(",");
        if (!d || !s || !m || !p) continue;
        ((map[d] ??= {})[s] ??= {})[Number(m)] = Number(p);
      }
      setData(map);
    });
  }, []);

  const dates = useMemo(() => (data ? Object.keys(data) : []), [data]);
  const shifts = useMemo(() => (data?.[date] ? Object.keys(data[date]) : []), [data, date]);
  const percentile = data?.[date]?.[shift]?.[score];
  const rank = percentile !== undefined ? Math.max(1, Math.round(((100 - percentile) * 1_200_000) / 100)) : null;

  return (
    <section id="predictor" className="mx-auto max-w-6xl px-4 py-20">
      <div className="card grid gap-10 p-8 md:grid-cols-2 md:p-12">
        <div>
          <span className="chip"><Target size={12} /> JEE Main 2026</span>
          <h2 className="mt-4 text-3xl font-black">Percentile predictor</h2>
          <p className="mt-2 text-muted">
            Pick your exam date and shift and slide to your expected marks. Estimates come from session-1 marks vs percentile data,
            so treat them as a guide, not an official result.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <div>
              <label className="label">Exam date</label>
              <select className="input" value={date} onChange={(e) => setDate(e.target.value)} disabled={!data}>
                {dates.map((d) => <option key={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Shift</label>
              <select className="input" value={shift} onChange={(e) => setShift(e.target.value)} disabled={!data}>
                {shifts.map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
          </div>
          <div className="mt-6">
            <div className="flex justify-between text-sm">
              <label className="label" htmlFor="marks">Marks (out of 300)</label>
              <span className="font-bold text-accent">{score}</span>
            </div>
            <input id="marks" type="range" min={-75} max={300} value={score} onChange={(e) => setScore(Number(e.target.value))} className="w-full accent-amber-500" />
          </div>
        </div>
        <div className="grid content-center gap-4">
          <div className="rounded-2xl bg-panel-2 p-6 text-center">
            <p className="text-xs uppercase tracking-wider text-muted">Estimated percentile</p>
            <p className="mt-2 text-5xl font-black text-accent">{percentile !== undefined ? percentile.toFixed(2) : "..."}</p>
          </div>
          <div className="rounded-2xl bg-panel-2 p-6 text-center">
            <p className="text-xs uppercase tracking-wider text-muted">Approximate rank (of ~12 lakh)</p>
            <p className="mt-2 text-3xl font-black">{rank ? rank.toLocaleString("en-IN") : "..."}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
