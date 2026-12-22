import React from "react";
import { BarChart3, Bot, BookOpen, Brain, Target, Zap } from "lucide-react";

const features = [
  {
    icon: Bot,
    color: "#60A5FA",
    bg: "rgba(59, 130, 246, 0.1)",
    title: "AI Doubt Slayer",
    desc: "Context-aware help on any question. It doesn't just solve; it teaches you the method step by step.",
  },
  {
    icon: BookOpen,
    color: "#C084FC",
    bg: "rgba(168, 85, 247, 0.1)",
    title: "Real Problem Sets",
    desc: "Official JEE Advanced papers with full solutions. No filler, only questions that have actually appeared.",
  },
  {
    icon: BarChart3,
    color: "#4ADE80",
    bg: "rgba(34, 197, 94, 0.1)",
    title: "Weakness Mapping",
    desc: "Chapter and topic analysis shows exactly which sub-topics are dragging your rank down.",
  },
  {
    icon: Brain,
    color: "#FB7185",
    bg: "rgba(244, 63, 94, 0.1)",
    title: "Personal AI Insights",
    desc: "After every test, an AI review of where you lost marks and what to study next.",
  },
  {
    icon: Zap,
    color: "#FBBF24",
    bg: "rgba(245, 158, 11, 0.1)",
    title: "Speed Drills",
    desc: "Custom practice sets by subject, chapter and difficulty, with time tracked per question.",
  },
  {
    icon: Target,
    color: "#22D3EE",
    bg: "rgba(6, 182, 212, 0.1)",
    title: "Exam Simulation",
    desc: "Question palette, mark for review, section tabs and a server timer, just like the real JEE interface.",
  },
];

export const Features: React.FC = () => (
  <section id="features" className="py-24" style={{ backgroundColor: "#050818" }}>
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <div className="text-center mb-16">
        <h2 className="text-3xl font-bold text-white mb-4">
          Engineered for <span style={{ color: "#F59E0B" }}>Dominance</span>
        </h2>
        <p className="text-gray-400 max-w-2xl mx-auto">
          Beyond video lectures. We provide the tactical tools required to crack the toughest exam in the country.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {features.map((f) => (
          <div
            key={f.title}
            className="p-8 rounded-2xl group transition-all duration-300 bg-white/[0.02] border border-white/5 hover:bg-white/5 hover:border-amber-500/30 hover:-translate-y-1 hover:shadow-[0_20px_40px_-10px_rgba(0,0,0,0.5)]"
          >
            <div
              className="w-14 h-14 rounded-xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform duration-300"
              style={{ backgroundColor: f.bg }}
            >
              <f.icon className="w-7 h-7" style={{ color: f.color }} />
            </div>
            <h3 className="text-xl font-bold text-white mb-3">{f.title}</h3>
            <p className="text-gray-400 text-sm leading-relaxed">{f.desc}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
);
