import React from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Logo } from "@/components/Logo";

const linkStyle = "text-gray-500 hover:text-white transition-colors duration-300 text-sm flex items-center group";

const COLUMNS = [
  {
    title: "Platform",
    links: [
      { href: "/contests", label: "Contests" },
      { href: "/#jee-predictor", label: "Rank Predictor" },
      { href: "/practice", label: "Practice" },
      { href: "/ai-practice", label: "AI Practice" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/login", label: "Student Login" },
      { href: "/signup", label: "Create Account" },
      { href: "/dashboard", label: "Dashboard" },
      { href: "/history", label: "My Results" },
    ],
  },
  {
    title: "About",
    links: [
      { href: "/#founders", label: "Our Pedigree" },
      { href: "/#features", label: "Features" },
    ],
  },
];

export const Footer: React.FC = () => (
  <footer className="relative border-t" style={{ backgroundColor: "#050818", borderColor: "rgba(255, 255, 255, 0.05)" }}>
    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full max-w-4xl h-px bg-gradient-to-r from-transparent via-amber-500/20 to-transparent" />

    <div className="max-w-7xl mx-auto px-6 pt-20 pb-10">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-12 mb-16">
        <div className="md:col-span-5">
          <div className="mb-6">
            <Logo />
          </div>
          <p className="text-gray-400 max-w-sm mb-8 text-sm leading-relaxed">
            The elite competitive platform for serious JEE Advanced aspirants. Stop preparing blindly. Start competing with the best minds in the country with data-driven insights.
          </p>
        </div>

        {COLUMNS.map((col, i) => (
          <div key={col.title} className={`md:col-span-2 ${i === 0 ? "md:col-start-7" : ""}`}>
            <h4 className="text-white font-bold text-sm tracking-widest uppercase mb-6">{col.title}</h4>
            <ul className="space-y-4">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className={linkStyle}>
                    {l.label} <ArrowUpRight size={12} className="ml-1 opacity-0 group-hover:opacity-100 transition-all" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t pt-8 flex flex-col md:flex-row justify-between items-center gap-4 border-white/5">
        <div className="text-gray-500 text-[10px] tracking-[0.2em] uppercase">&copy; {new Date().getFullYear()} JEEGPT · OnlyAdvanced</div>
        <div className="text-[10px] tracking-wide text-gray-600">Past papers belong to their exam authorities and are used here for practice.</div>
      </div>
    </div>
  </footer>
);
