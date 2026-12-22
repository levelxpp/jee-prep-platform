"use client";

import { Delete } from "lucide-react";

const KEYS = ["7", "8", "9", "4", "5", "6", "1", "2", "3", "0", ".", "-"];

// On-screen keypad like the JEE interface; typing directly also works.
export function NumericPad({ value, onChange, allowDecimal }: { value: string; onChange: (v: string) => void; allowDecimal: boolean }) {
  function press(k: string) {
    if (k === "." && (!allowDecimal || value.includes("."))) return;
    if (k === "-" ) return onChange(value.startsWith("-") ? value.slice(1) : "-" + value);
    if (value.replace("-", "").replace(".", "").length >= 12) return;
    onChange(value + k);
  }
  return (
    <div className="max-w-xs">
      <input
        inputMode="decimal"
        aria-label="Your answer"
        className="input !py-3 text-center font-mono text-xl"
        value={value}
        placeholder={allowDecimal ? "e.g. 2.45" : "e.g. 12"}
        onChange={(e) => {
          const v = e.target.value.trim();
          if (v === "" || (allowDecimal ? /^-?\d*\.?\d*$/ : /^-?\d*$/).test(v)) onChange(v.slice(0, 14));
        }}
      />
      <div className="mt-3 grid grid-cols-3 gap-2">
        {KEYS.map((k) => (
          <button key={k} type="button" onClick={() => press(k)} disabled={k === "." && !allowDecimal}
            className="btn btn-ghost !py-3 font-mono text-lg">{k}</button>
        ))}
        <button type="button" onClick={() => onChange(value.slice(0, -1))} className="btn btn-ghost col-span-2 !py-3" aria-label="Backspace">
          <Delete size={18} /> Backspace
        </button>
        <button type="button" onClick={() => onChange("")} className="btn btn-ghost !py-3">Clear</button>
      </div>
    </div>
  );
}
