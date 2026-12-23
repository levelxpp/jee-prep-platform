"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";

// Chapters drawn as periodic-table elements: number, symbol, name, mass line.

const SYMBOLS: Record<string, string> = {
  "mole concept": "Mc", "some basic concepts of chemistry": "Mc", "atomic structure": "As", "structure of atom": "As",
  "states of matter": "Sm", "thermodynamics": "Td", "chemical equilibrium": "Ce", "ionic equilibrium": "Ie",
  "electrochemistry": "Ec", "chemical kinetics": "Ck", "solutions": "So", "surface chemistry": "Sc",
  "redox reactions": "Rx", "periodic table": "Pt", "classification of elements and periodicity": "Pt",
  "chemical bonding": "Cb", "coordination compounds": "Cc", "p-block elements": "Pb", "s-block elements": "Sb",
  "d-block elements": "Db", "d and f block elements": "Df", "metallurgy": "Mt", "hydrogen": "Hy",
  "general organic chemistry": "Go", "hydrocarbons": "Hc", "haloalkanes": "Ha", "haloalkanes and haloarenes": "Ha",
  "alcohols, phenols and ethers": "Ap", "aldehydes and ketones": "Ak", "carboxylic acids and derivatives": "Ca",
  "amines": "Am", "biomolecules": "Bm", "polymers": "Py", "practical chemistry": "Pc", "salt analysis": "Sa",
};

const SKIP = new Set(["and", "of", "the", "in", "to"]);

export function chapterSymbol(name: string, taken?: Set<string>) {
  const k = name.toLowerCase().trim();
  let s = SYMBOLS[k];
  if (!s) {
    const words = k.replace(/[^a-z\s-]/g, " ").split(/[\s-]+/).filter((w) => w && !SKIP.has(w));
    s = words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "x").slice(0, 2);
    s = s[0].toUpperCase() + s.slice(1).toLowerCase();
  }
  if (taken) {
    let alt = s; let i = 2;
    const base = k.replace(/[^a-z]/g, "");
    while (taken.has(alt) && i < base.length) { alt = s[0] + base[i]; i += 1; }
    taken.add(alt);
    return alt;
  }
  return s;
}

export type Family = { key: string; label: string; bg: string; ink: string; line: string };
const FAMILIES: Record<string, Family> = {
  physical: { key: "physical", label: "Physical", bg: "#eef1ff", ink: "#2433b8", line: "#cfd6ff" },
  inorganic: { key: "inorganic", label: "Inorganic", bg: "#e8f7f0", ink: "#0b7350", line: "#bfe8d5" },
  organic: { key: "organic", label: "Organic", bg: "#fff3e4", ink: "#a8480a", line: "#fbd9b4" },
  mechanics: { key: "mechanics", label: "Mechanics", bg: "#f2edff", ink: "#5532d8", line: "#ddd2ff" },
  other: { key: "other", label: "Chapters", bg: "#f3f4f7", ink: "#3b4252", line: "#e1e4ea" },
};
export const familyOf = (branch: string | null | undefined): Family => FAMILIES[(branch ?? "").toLowerCase()] ?? FAMILIES.other;

export function masteryColor(attempts: number, acc: number | null) {
  if (!attempts || acc == null) return "var(--ink-3)";
  return acc >= 70 ? "var(--good)" : acc >= 45 ? "var(--warn)" : "var(--bad)";
}

export function ElementTile(props: {
  n: number; name: string; family: Family; symbol: string;
  rating: number | null; acc: number | null; attempts: number; questions: number;
  selected?: boolean; dim?: boolean; disabled?: boolean; hint?: ReactNode; onClick: () => void;
}) {
  const { n, name, family, symbol, rating, acc, attempts, questions, selected, dim, disabled, hint, onClick } = props;
  const color = masteryColor(attempts, acc);
  return (
    <button
      type="button"
      className={`jg-el${selected ? " on" : ""}${dim ? " dim" : ""}${attempts ? "" : " fresh"}`}
      style={{ ["--el-bg" as string]: family.bg, ["--el-ink" as string]: family.ink, ["--el-line" as string]: family.line }}
      onClick={onClick}
      disabled={disabled}
      aria-pressed={selected}
      title={`${name}. ${attempts ? `${acc}% accuracy over ${attempts} answers, rating ${rating}.` : "Not started."} ${questions} questions.`}
    >
      <span className="jg-el-n num">{n}</span>
      <span className="jg-el-r num" style={{ color }}>{attempts ? rating : ""}</span>
      <span className="jg-el-sym">{symbol}</span>
      <span className="jg-el-name">{name}</span>
      <span className="jg-el-mass num">{questions} Qs{attempts ? ` · ${acc}%` : ""}</span>
      <span className="jg-el-meter"><i style={{ width: `${attempts ? Math.max(8, acc ?? 0) : 0}%`, background: color }} /></span>
      {selected && <span className="jg-el-tick"><Check size={11} strokeWidth={3.2} /></span>}
      {hint && <span className="jg-el-hint">{hint}</span>}
    </button>
  );
}

/** Lays chapters out in family blocks, like the s, p, d and f blocks of the real table. */
export function PeriodicTable<T>({ items, familyKey, render, flat }: {
  items: T[]; familyKey: (t: T) => string | null; render: (t: T) => ReactNode; flat?: boolean;
}) {
  if (flat) return <div className="jg-ptable-flat">{items.map(render)}</div>;
  const groups = new Map<string, T[]>();
  items.forEach((t) => {
    const f = familyOf(familyKey(t)).key;
    if (!groups.has(f)) groups.set(f, []);
    groups.get(f)!.push(t);
  });
  return (
    <div className="jg-ptable">
      {[...groups.entries()].map(([k, list]) => {
        const fam = familyOf(k);
        return (
          <div key={k} className="jg-pblock" style={{ ["--el-ink" as string]: fam.ink, ["--el-bg" as string]: fam.bg }}>
            <div className="jg-pblock-head"><span className="sw" />{fam.label} <span className="c">{list.length}</span></div>
            <div className="jg-pblock-grid">{list.map(render)}</div>
          </div>
        );
      })}
    </div>
  );
}
