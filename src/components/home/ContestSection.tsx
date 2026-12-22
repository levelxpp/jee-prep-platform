"use client";

import React from "react";
import Link from "next/link";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { ArrowUpRight, Award, Clock, Flame, TrendingUp, Zap } from "lucide-react";
import { useContests } from "./useContests";
import { StateBadge } from "@/components/StateBadge";

// Illustration only: shows what a score trend looks like after a few papers.
const sample = [
  { name: "Test 1", score: 72 },
  { name: "Test 2", score: 88 },
  { name: "Test 3", score: 84 },
  { name: "Test 4", score: 103 },
  { name: "Test 5", score: 99 },
  { name: "Test 6", score: 118 },
  { name: "Test 7", score: 131 },
];

const POINTS = [
  { icon: Flame, title: "Live Leaderboard", desc: "See where you stand the moment a contest closes. Pressure creates diamonds." },
  { icon: TrendingUp, title: "Rank & Percentile", desc: "Every attempt is ranked against everyone who sat the same paper." },
  { icon: Award, title: "Exact JEE Advanced Marking", desc: "Partial marking, negative marking and numerical ranges, scored on the server." },
];

export const ContestSection: React.FC = () => {
  const accentColor = "#F59E0B";
  const primaryBg = "#050818";
  const contests = useContests();

  return (
    <section id="contests" className="py-24 relative overflow-hidden" style={{ backgroundColor: primaryBg }}>
      <div
        className="absolute top-0 right-0 w-[500px] h-[500px] rounded-full blur-[100px] pointer-events-none"
        style={{ backgroundColor: "rgba(245, 158, 11, 0.05)" }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
          <div className="lg:col-span-5 pt-8">
            <h2 className="font-mono text-sm tracking-wider uppercase mb-3 flex items-center" style={{ color: accentColor }}>
              <Zap className="w-4 h-4 mr-2" /> Codeforces for JEE
            </h2>
            <h3 className="text-4xl md:text-5xl font-bold text-white mb-6 leading-tight">
              Compete.
              <br />
              Rate.
              <br />
              Ascend.
            </h3>
            <p className="text-gray-400 text-lg mb-8 leading-relaxed">
              Experience the adrenaline of live competitive testing. Your rank isn&apos;t just a number, it&apos;s your status. Gain{" "}
              <span className="text-green-400 font-mono font-bold">+&Delta;</span> for speed and accuracy.
            </p>

            <div className="space-y-6">
              {POINTS.map((item) => (
                <div key={item.title} className="flex items-start group">
                  <div className="flex-shrink-0 p-3 rounded-xl transition-colors bg-white/5 border border-white/10 group-hover:border-amber-500/50 group-hover:bg-amber-500/10">
                    <item.icon className="w-6 h-6 text-gray-300 group-hover:text-amber-500 transition-colors" />
                  </div>
                  <div className="ml-4">
                    <h4 className="text-white font-semibold text-lg">{item.title}</h4>
                    <p className="text-gray-500 text-sm mt-1 group-hover:text-gray-400 transition-colors">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div
              className="relative rounded-2xl p-6 md:p-8 shadow-2xl animate-float"
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.03)",
                backdropFilter: "blur(16px)",
                WebkitBackdropFilter: "blur(16px)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderTop: "1px solid rgba(255, 255, 255, 0.1)",
              }}
            >
              <div className="flex justify-between items-center mb-8">
                <div>
                  <div className="text-gray-400 text-xs uppercase tracking-wide font-bold">Score trend · example</div>
                  <div className="text-4xl font-bold text-white font-mono mt-1">
                    131 <span className="text-green-400 text-lg font-bold">(+13 &Delta;)</span>
                  </div>
                </div>
                <div
                  className="text-black px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider"
                  style={{ background: `linear-gradient(to right, ${accentColor}, #D97706)`, boxShadow: "0 4px 14px 0 rgba(245, 158, 11, 0.2)" }}
                >
                  Top 10%
                </div>
              </div>

              <div className="h-[300px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={sample}>
                    <defs>
                      <linearGradient id="colorRating" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.4} />
                        <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ffffff" opacity={0.05} vertical={false} />
                    <XAxis dataKey="name" stroke="#666" tick={{ fill: "#666", fontSize: 12 }} tickLine={false} axisLine={false} />
                    <YAxis stroke="#666" tick={{ fill: "#666", fontSize: 12 }} tickLine={false} axisLine={false} domain={["dataMin - 20", "dataMax + 20"]} />
                    <Tooltip
                      contentStyle={{ backgroundColor: "#111", border: "1px solid #333", borderRadius: "8px", color: "#fff" }}
                      itemStyle={{ color: "#F59E0B" }}
                      cursor={{ stroke: "#F59E0B", strokeWidth: 1, strokeDasharray: "4 4" }}
                    />
                    <Area type="monotone" dataKey="score" stroke="#F59E0B" strokeWidth={4} fillOpacity={1} fill="url(#colorRating)" activeDot={{ r: 8, strokeWidth: 0, fill: "#fff" }} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div
              className="rounded-xl p-4"
              style={{
                backgroundColor: "rgba(255, 255, 255, 0.03)",
                backdropFilter: "blur(16px)",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                borderLeft: `4px solid ${accentColor}`,
              }}
            >
              <div className="text-xs font-mono text-gray-400 uppercase mb-3">Open papers</div>
              <div className="space-y-2">
                {(contests ?? []).slice(0, 4).map((c) => (
                  <Link
                    key={c.id}
                    href={`/contests/${c.slug}`}
                    className="flex items-center justify-between gap-3 rounded-lg px-3 py-2 text-sm hover:bg-white/5 transition-colors group"
                  >
                    <span className="text-white font-medium truncate">
                      {c.title} <span className="text-gray-500 font-normal">· {c.question_count} Q · {c.total_marks} marks</span>
                    </span>
                    <span className="flex items-center gap-3 shrink-0">
                      <span className="hidden sm:flex items-center gap-1 text-xs text-gray-500">
                        <Clock size={12} /> {c.duration_minutes} min
                      </span>
                      <StateBadge contest={c} />
                      <ArrowUpRight size={14} className="text-amber-500 opacity-0 group-hover:opacity-100 transition-opacity" />
                    </span>
                  </Link>
                ))}
                {contests && contests.length === 0 && <p className="text-sm text-gray-500 px-3 py-2">New papers are coming soon.</p>}
                {!contests && <div className="h-10 rounded-lg bg-white/5 animate-pulse" />}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
