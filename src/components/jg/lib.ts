"use client";

import { useCallback, useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Overview } from "@/components/ult/data";

export type { Overview, DrillSummary, SubjectStat } from "@/components/ult/data";
export { examHref, fmt, drillAccuracy, shortSubject, errorText } from "@/components/ult/data";

// ── Rating tiers (displayed rating starts at 0) ──
export type Tier = { name: string; min: number; color: string; soft: string };
export const TIERS: Tier[] = [
  { name: "Aspirant", min: 0, color: "#8a909d", soft: "#eef0f4" },
  { name: "Contender", min: 150, color: "#0e9f6e", soft: "#e6f7f0" },
  { name: "Qualifier", min: 350, color: "#2d3fe0", soft: "#eef0ff" },
  { name: "Ranker", min: 600, color: "#6d4aff", soft: "#f1edff" },
  { name: "Top 1000", min: 900, color: "#e8590c", soft: "#fff0e6" },
  { name: "AIR Elite", min: 1300, color: "#d6336c", soft: "#ffeef4" },
];
export const LADDER_MAX = 1600;

export function tierOf(r: number) {
  let i = 0;
  TIERS.forEach((t, k) => { if (r >= t.min) i = k; });
  return { tier: TIERS[i], next: TIERS[i + 1] ?? null, index: i };
}

// Chapter ratings come on the internal scale (1500 = start); the app shows them from 0.
export const shown = (internal: number) => Math.max(0, Math.round(internal - 1500));

export const SUBJECTS = ["Physics", "Chemistry", "Mathematics"] as const;
export const subjectTone = (s: string) =>
  s === "Physics" ? { key: "phy", color: "var(--phy)", soft: "var(--phy-soft)" }
    : s === "Chemistry" ? { key: "chem", color: "var(--chem)", soft: "var(--chem-soft)" }
      : s === "Mathematics" || s === "Maths" ? { key: "math", color: "var(--math)", soft: "var(--math-soft)" }
        : { key: "", color: "var(--ink-2)", soft: "var(--line-2)" };

export const accTone = (pct: number) => (pct >= 70 ? "tone-g" : pct >= 50 ? "tone-a" : "tone-r");

export function greeting(d = new Date()) {
  const h = Number(d.toLocaleString("en-IN", { hour: "numeric", hour12: false, timeZone: "Asia/Kolkata" }));
  return h < 5 ? "Burning the midnight oil" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export const todayIST = () => new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

// ── Small cached RPC hook: pages and the shell share one request per 30 s ──
type Entry = { at: number; promise: Promise<unknown> };
const cache = new Map<string, Entry>();

function cachedRpc<T>(name: string, args?: Record<string, unknown>, fresh = false): Promise<T> {
  const key = name + JSON.stringify(args ?? {});
  const hit = cache.get(key);
  if (!fresh && hit && Date.now() - hit.at < 30_000) return hit.promise as Promise<T>;
  const promise: Promise<T> = Promise.resolve(supabaseBrowser().rpc(name, args)).then(({ data, error }) => {
    if (error) { cache.delete(key); throw error; }
    return data as T;
  });
  cache.set(key, { at: Date.now(), promise });
  return promise;
}

export function invalidate(prefix?: string) {
  for (const k of cache.keys()) if (!prefix || k.startsWith(prefix)) cache.delete(k);
}

export function useRpc<T>(name: string, args?: Record<string, unknown>) {
  const argKey = JSON.stringify(args ?? {});
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const load = useCallback((fresh = false) => {
    cachedRpc<T>(name, JSON.parse(argKey), fresh).then((d) => { setData(d); setError(null); }).catch(setError);
  }, [name, argKey]);
  useEffect(() => { load(); }, [load]);
  return { data, error, reload: () => load(true) };
}

export const useOverview = () => useRpc<Overview>("ultimate_overview");

export type ChapterRating = {
  id: string; name: string; branch: string | null; weight: number; rating: number; rd: number;
  attempts: number; correct: number; silly: number; questions: number;
};
export type Profile = { subject: string; overall: number; chapters: ChapterRating[] };

export type CatChapter = { name: string; count: number; sources: Record<string, number>; topics: { name: string; count: number }[] };
export type Catalog = { total: number; subjects: { name: string; count: number; chapters: CatChapter[] }[]; sources: { name: string; count: number }[] };

// Starts a drill and returns the exam URL.
export async function startDrill(opts: {
  subjects?: string[]; chapters?: string[]; topics?: string[]; sources?: string[]; count: number; duration: number;
}) {
  const { data, error } = await supabaseBrowser().rpc("drill_start", {
    p_subjects: opts.subjects ?? [], p_chapters: opts.chapters ?? [], p_topics: opts.topics ?? [],
    p_sources: opts.sources ?? [], p_count: Math.max(1, Math.min(opts.count, 200)),
    p_duration: Math.max(0, Math.min(opts.duration, 600)),
  });
  if (error) throw error;
  invalidate("ultimate_overview");
  return `/exam/${(data as { practice_test_id: string }).practice_test_id}?type=practice`;
}

// Picks the chapter that most needs work: lowest rating among chapters with questions,
// preferring heavier chapters; untouched chapters count as weak.
export function weakestChapter(p: Profile | null) {
  if (!p) return null;
  const pool = p.chapters.filter((c) => c.questions > 0);
  if (!pool.length) return null;
  return [...pool].sort((a, b) => (a.rating - b.rating) || (b.weight - a.weight))[0];
}

export function relDay(iso: string) {
  const d = new Date(iso);
  const day = d.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  const t = todayIST();
  const y = new Date(Date.now() - 86400000).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
  if (day === t) return "Today";
  if (day === y) return "Yesterday";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" });
}

export const clock = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });
