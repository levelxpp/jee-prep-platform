"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight, Play, Users } from "lucide-react";
import { Button } from "./Button";
import { useContests } from "./useContests";
import { useSession } from "@/hooks/useSession";

export const Hero: React.FC = () => {
  const accentColor = "#F59E0B";
  const primaryBg = "#050818";
  const secondaryBg = "#0F172B";

  const { user } = useSession();
  const contests = useContests();
  const featured = contests?.[0];
  const totalQuestions = (contests ?? []).reduce((n, c) => n + (c.question_count ?? 0), 0);
  const startHref = user ? "/dashboard" : "/signup";

  return (
    <section className="relative min-h-screen flex items-center pt-24 pb-12 overflow-hidden" style={{ backgroundColor: primaryBg }}>
      <div className="absolute inset-0 z-0">
        <div
          className="absolute top-0 right-0 w-[800px] h-[800px] rounded-full blur-[120px] pointer-events-none mix-blend-screen animate-pulse-slow"
          style={{ backgroundColor: "rgba(245, 158, 11, 0.05)" }}
        />
        <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-indigo-900/10 rounded-full blur-[100px] pointer-events-none mix-blend-screen" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.03)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.03)_1px,transparent_1px)] bg-[size:60px_60px] [mask-image:radial-gradient(ellipse_80%_80%_at_50%_50%,#000_70%,transparent_100%)]" />
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid lg:grid-cols-2 gap-12 lg:gap-20 items-center">
          <div className="flex flex-col items-start text-left">
            <div className="mb-8 animate-slide-up" style={{ animationDelay: "0.1s" }}>
              <div
                className="inline-flex items-center space-x-2 rounded-full px-3 py-1.5"
                style={{ backgroundColor: "rgba(255, 255, 255, 0.05)", border: "1px solid rgba(255, 255, 255, 0.1)", backdropFilter: "blur(16px)" }}
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                </span>
                <span className="text-xs font-medium text-green-400">
                  {contests ? `${contests.length} JEE Advanced paper${contests.length === 1 ? "" : "s"} open now` : "JEE Advanced papers open now"}
                </span>
              </div>
            </div>

            <h1
              className="text-5xl lg:text-7xl font-black tracking-tighter text-white mb-6 leading-tight max-w-2xl animate-slide-up"
              style={{ animationDelay: "0.2s" }}
            >
              The Science of <br />
              <span
                className="text-transparent bg-clip-text animate-shine bg-[length:200%_auto]"
                style={{ backgroundImage: `linear-gradient(to right, ${accentColor}, #FDE68A, ${accentColor})` }}
              >
                Toppers.
              </span>
            </h1>

            <p className="text-lg lg:text-xl text-gray-400 mb-10 max-w-lg leading-relaxed animate-slide-up" style={{ animationDelay: "0.3s" }}>
              JEEGPT brings the Codeforces adrenaline to JEE Advanced prep. Real papers, live leaderboards, exact partial marking and an AI mentor that tells you what to fix.
            </p>

            <div
              className="flex flex-col sm:flex-row items-center space-y-4 sm:space-y-0 sm:space-x-6 animate-slide-up mb-12"
              style={{ animationDelay: "0.4s" }}
            >
              <Link href={startHref}>
                <Button size="lg" className="group h-14 px-8 text-lg w-full sm:w-auto">
                  Start Competing
                  <ArrowRight className="ml-2 w-5 h-5 group-hover:translate-x-1 transition-transform" />
                </Button>
              </Link>

              <a href="#jee-predictor" className="flex items-center text-gray-300 hover:text-white transition-colors group w-full sm:w-auto justify-center sm:justify-start">
                <div className="w-10 h-10 rounded-full flex items-center justify-center mr-3 transition-all bg-white/10 group-hover:bg-[#F59E0B] group-hover:text-[#050818]">
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                </div>
                <span className="font-medium">Free JEE 2026 Rank Predictor</span>
              </a>
            </div>

            <div
              className="grid grid-cols-4 gap-4 w-full border-t pt-8 animate-slide-up"
              style={{ animationDelay: "0.5s", borderColor: "rgba(255, 255, 255, 0.1)" }}
            >
              <div>
                <h4 className="text-2xl font-bold text-white">{contests ? totalQuestions : "—"}</h4>
                <p className="text-[10px] text-gray-500 uppercase tracking-wider">Questions Live</p>
              </div>
              <div>
                <h4 className="text-2xl font-bold text-white">{contests ? contests.length : "—"}</h4>
                <p className="text-[10px] text-gray-500 uppercase tracking-wider">Full Papers</p>
              </div>
              <div>
                <h4 className="text-2xl font-bold text-white">+4/−2</h4>
                <p className="text-[10px] text-gray-500 uppercase tracking-wider">Exact Marking</p>
              </div>
              <div>
                <h4 className="text-2xl font-bold text-white">24/7</h4>
                <p className="text-[10px] text-gray-500 uppercase tracking-wider">AI Mentorship</p>
              </div>
            </div>
          </div>

          <div className="relative animate-slide-up" style={{ animationDelay: "0.6s" }}>
            <div
              className="absolute -inset-1 rounded-2xl blur opacity-20 animate-pulse-slow"
              style={{ background: `linear-gradient(to top right, ${accentColor}, #9333EA)` }}
            />
            <div
              className="relative rounded-2xl overflow-hidden shadow-2xl flex flex-col"
              style={{ backgroundColor: secondaryBg, border: "1px solid rgba(255, 255, 255, 0.1)" }}
            >
              <div className="relative h-64 sm:h-80 w-full overflow-hidden">
                <div
                  className="absolute inset-0 z-10"
                  style={{ background: `linear-gradient(to top, ${secondaryBg}, rgba(15, 23, 43, 0.2), transparent)` }}
                />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="https://images.unsplash.com/photo-1434030216411-0b793f4b4173?auto=format&fit=crop&q=80&w=1000"
                  alt="Student solving a problem"
                  className="w-full h-full object-cover transform hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute bottom-4 left-6 z-20">
                  <div className="flex items-center space-x-2 mb-1">
                    <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
                    <span className="text-white text-xs font-bold uppercase tracking-wider">Open Now</span>
                  </div>
                  <h3 className="text-white font-bold text-lg">{featured?.title ?? "JEE Advanced full papers"}</h3>
                </div>
              </div>

              <div className="p-8 pt-6 relative z-20">
                <h3 className="text-xl font-bold text-white mb-2">Join the Elite League</h3>
                <p className="text-gray-400 text-sm mb-6">Track your progress and compete with the best.</p>
                <Link
                  href={user ? (featured ? `/contests/${featured.slug}` : "/contests") : "/signup"}
                  className="w-full bg-white text-gray-900 font-bold py-3.5 px-4 rounded-lg flex items-center justify-center space-x-3 transition-all shadow-lg active:scale-[0.98] hover:bg-gray-100"
                >
                  <span>{user ? "Attempt this paper" : "Create free account"}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <div className="mt-4 flex items-center justify-center space-x-2 text-xs text-gray-500">
                  <Users className="w-3 h-3" />
                  <span>{featured ? `${featured.question_count} questions · ${featured.total_marks} marks · ${featured.duration_minutes} min` : "Free for every aspirant"}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
