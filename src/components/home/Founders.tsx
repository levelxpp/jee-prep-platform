import React from "react";
import { Code2, ShieldCheck, TrendingUp } from "lucide-react";

// Edit these to change the founder card.
const FOUNDER = {
  name: "Anany Porwal",
  role: "Founder · IIT Kharagpur",
  initials: "AP",
  quote:
    "I built JEEGPT to be the practice platform I wanted as an aspirant: real papers, honest scoring, and analysis that tells you exactly what to fix. It's not magic, it's metrics.",
};

const POINTS = [
  { icon: TrendingUp, title: "Data-Driven Pedagogy", text: 'We replace "spray and pray" with targeted, measured practice on real papers.' },
  { icon: ShieldCheck, title: "Fair by Design", text: "Answer keys never reach your browser. Every score is computed on the server." },
  { icon: Code2, title: "Built by an IITian", text: "Designed and engineered from the ground up by someone who sat the exam." },
];

export const Founders: React.FC = () => {
  const accentColor = "#F59E0B";
  return (
    <section id="founders" className="py-24 border-t relative overflow-hidden" style={{ backgroundColor: "#050818", borderColor: "rgba(255, 255, 255, 0.05)" }}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-16 items-center">
          <div className="order-2 md:order-1 relative">
            <div
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[300px] h-[300px] rounded-full blur-[80px] pointer-events-none"
              style={{ backgroundColor: "rgba(245, 158, 11, 0.1)" }}
            />
            <div className="relative rounded-2xl p-8 transition-colors bg-white/[0.03] backdrop-blur-xl border border-white/10 hover:border-white/20">
              <div className="flex items-center space-x-5 mb-6">
                <div
                  className="w-20 h-20 rounded-full bg-gray-800 shadow-xl grid place-items-center text-2xl font-black text-amber-500"
                  style={{ border: `2px solid ${accentColor}` }}
                >
                  {FOUNDER.initials}
                </div>
                <div>
                  <h4 className="text-2xl font-bold text-white">{FOUNDER.name}</h4>
                  <p className="text-sm font-bold uppercase tracking-wider" style={{ color: accentColor }}>
                    {FOUNDER.role}
                  </p>
                </div>
              </div>
              <blockquote className="text-gray-300 italic text-lg font-light leading-relaxed">&ldquo;{FOUNDER.quote}&rdquo;</blockquote>
            </div>
          </div>

          <div className="order-1 md:order-2">
            <h2 className="text-4xl font-bold text-white mb-6 leading-tight">
              The Science of Toppers, <br />
              <span style={{ color: accentColor }}>applied to JEE Advanced</span>
            </h2>
            <p className="text-gray-400 text-lg mb-8 leading-relaxed">
              JEEGPT brings intensity, precision and personal feedback to the toughest exam in the country, and focuses on nothing else.
            </p>
            <ul className="space-y-6">
              {POINTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start space-x-4 text-gray-300 group">
                  <div className="p-2 rounded-lg bg-green-500/10 text-green-500 group-hover:bg-green-500/20 transition-colors">
                    <Icon className="w-5 h-5" />
                  </div>
                  <div>
                    <h5 className="font-bold text-white">{title}</h5>
                    <p className="text-sm text-gray-500">{text}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
