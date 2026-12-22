"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Clock, FileText } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { ContestSummary } from "@/lib/types";
import { StateBadge } from "@/components/StateBadge";

export function ContestStrip() {
  const [contests, setContests] = useState<ContestSummary[] | null>(null);
  useEffect(() => {
    supabaseBrowser().rpc("list_contests").then(({ data }) => setContests((data as ContestSummary[]) ?? []));
  }, []);
  if (contests && contests.length === 0) return null;
  return (
    <section id="tests" className="mx-auto max-w-6xl px-4 py-16">
      <h2 className="text-3xl font-black">Take a real paper</h2>
      <p className="mt-2 text-muted">Free, timed, and scored exactly like the exam.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {(contests ?? []).slice(0, 6).map((c) => (
          <Link key={c.id} href={`/contests/${c.slug}`} className="card block p-6 transition hover:border-accent/60">
            <div className="flex items-center justify-between">
              <span className="text-2xl">{c.exam_icon}</span>
              <StateBadge contest={c} />
            </div>
            <h3 className="mt-4 font-bold">{c.title}</h3>
            <p className="mt-1 line-clamp-2 text-sm text-muted">{c.description}</p>
            <div className="mt-4 flex gap-4 text-xs text-muted">
              <span className="flex items-center gap-1"><FileText size={13} /> {c.question_count} questions · {c.total_marks} marks</span>
              <span className="flex items-center gap-1"><Clock size={13} /> {c.duration_minutes} min</span>
            </div>
          </Link>
        ))}
        {!contests && [0, 1, 2].map((i) => <div key={i} className="card h-44 animate-pulse" />)}
      </div>
    </section>
  );
}
