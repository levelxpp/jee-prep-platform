"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { Dashboard } from "@/lib/types";
import { errorMessage, formatDate } from "@/lib/format";
import { EmptyState, ErrorBox, PageTitle, Spinner } from "@/components/ui";

export default function HistoryPage() {
  const [rows, setRows] = useState<Dashboard["recent"] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    supabaseBrowser().rpc("my_dashboard").then(({ data, error }) => (error ? setError(errorMessage(error)) : setRows((data as Dashboard).recent)));
  }, []);
  if (error) return <ErrorBox message={error} />;
  if (!rows) return <Spinner />;
  const trend = rows.filter((r) => r.status === "submitted" && r.max_score).reverse()
    .map((r, i) => ({ n: i + 1, pct: Math.round((100 * Number(r.score)) / Number(r.max_score)), title: r.title }));
  return (
    <>
      <PageTitle title="My results" subtitle="Your last 20 attempts." />
      {rows.length === 0 ? <EmptyState title="No attempts yet" text="Start a test to see your results here." action={<Link href="/contests" className="btn btn-primary">Browse tests</Link>} /> : (
        <div className="space-y-6">
          {trend.length > 1 && (
            <div className="card p-6">
              <h2 className="font-bold">Score trend (% of maximum)</h2>
              <div className="mt-4 h-56">
                <ResponsiveContainer>
                  <LineChart data={trend}>
                    <CartesianGrid stroke="#222c47" vertical={false} />
                    <XAxis dataKey="n" stroke="#94a3b8" fontSize={12} />
                    <YAxis stroke="#94a3b8" fontSize={12} unit="%" />
                    <Tooltip contentStyle={{ background: "#0e1528", border: "1px solid #222c47", borderRadius: 8 }} labelFormatter={(_, p) => p?.[0]?.payload?.title ?? ""} />
                    <Line dataKey="pct" stroke="#1D4ED8" strokeWidth={2} dot />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
          <div className="card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-line text-left text-xs uppercase text-muted">
                <tr><th className="p-4">Test</th><th className="p-4">Type</th><th className="p-4">Date</th><th className="p-4 text-right">Score</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-line/60">
                    <td className="p-4"><Link className="font-medium hover:text-accent" href={r.status === "submitted" ? `/results/${r.id}` : `/attempt/${r.id}`}>{r.title}</Link></td>
                    <td className="p-4 text-muted">{r.kind === "practice" ? "Practice" : r.is_ranked ? "Ranked" : "Paper"}</td>
                    <td className="p-4 text-muted">{formatDate(r.started_at)}</td>
                    <td className="p-4 text-right font-mono">{r.status === "submitted" ? `${r.score} / ${r.max_score}` : "in progress"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
