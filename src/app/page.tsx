import Link from "next/link";
import { BarChart3, Bot, Clock, ShieldCheck, Sigma, Trophy } from "lucide-react";
import { Logo } from "@/components/Logo";
import { ContestStrip } from "@/components/landing/ContestStrip";
import { PercentilePredictor } from "@/components/landing/PercentilePredictor";

const FEATURES = [
  { icon: Clock, title: "Real exam interface", text: "Question palette, mark for review, section tabs and a server-kept timer that auto-submits." },
  { icon: Sigma, title: "Exact JEE marking", text: "Single and multiple correct, integer and numerical answers, with JEE Advanced partial marking." },
  { icon: BarChart3, title: "Deep analysis", text: "Subject, chapter and difficulty breakdowns, time per question, and how everyone else did." },
  { icon: Trophy, title: "Live leaderboards", text: "Scheduled contests with ranks and percentiles. Late attempts count as practice." },
  { icon: Bot, title: "AI practice and insights", text: "Generate practice questions on any topic and get a personal review of each test." },
  { icon: ShieldCheck, title: "Fair by design", text: "Answer keys never reach your browser and scores are computed on the server." },
];

export default function Home() {
  return (
    <div>
      <header className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Logo />
        <nav className="flex items-center gap-3 text-sm">
          <a href="#tests" className="hidden text-muted hover:text-white sm:inline">Tests</a>
          <a href="#predictor" className="hidden text-muted hover:text-white sm:inline">Predictor</a>
          <Link href="/login" className="text-muted hover:text-white">Sign in</Link>
          <Link href="/signup" className="btn btn-primary">Start free</Link>
        </nav>
      </header>

      <section className="mx-auto max-w-6xl px-4 pb-16 pt-16 md:pt-24">
        <p className="chip">Only JEE Advanced</p>
        <h1 className="mt-6 max-w-3xl text-5xl font-black leading-[1.05] tracking-tight md:text-7xl">
          Crack <span className="text-accent">JEE Advanced</span> on real papers. Know exactly where you lose marks.
        </h1>
        <p className="mt-6 max-w-2xl text-lg text-muted">
          JEEGPT is built only for JEE Advanced: official past papers in the real exam interface, exact partial marking, and an AI mentor that tells you what to fix next.
        </p>
        <div className="mt-10 flex flex-wrap gap-3">
          <Link href="/signup" className="btn btn-primary !px-6 !py-3 text-base">Create free account</Link>
          <a href="#tests" className="btn btn-ghost !px-6 !py-3 text-base">See the papers</a>
        </div>
      </section>

      <ContestStrip />

      <section className="mx-auto max-w-6xl px-4 py-16">
        <h2 className="text-3xl font-black">Everything a serious aspirant needs</h2>
        <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, text }) => (
            <div key={title} className="card p-6">
              <Icon className="text-accent" size={22} />
              <h3 className="mt-4 font-bold">{title}</h3>
              <p className="mt-2 text-sm text-muted">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <PercentilePredictor />

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-8 text-sm text-muted">
          <Logo />
          <p>Past papers belong to their exam authorities and are used here for practice.</p>
        </div>
      </footer>
    </div>
  );
}
