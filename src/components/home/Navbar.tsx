"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BarChart3, BookOpen, ChevronRight, LayoutDashboard, LogOut, Menu, Trophy, X } from "lucide-react";
import { Logo } from "@/components/Logo";
import { useSession } from "@/hooks/useSession";
import { supabaseBrowser } from "@/lib/supabase/client";

const MENU = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/contests", label: "Tests", icon: Trophy },
  { href: "/history", label: "Insights", icon: BarChart3 },
  { href: "/practice", label: "Practice", icon: BookOpen },
];

export const Navbar: React.FC = () => {
  const router = useRouter();
  const { user, profile } = useSession();
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 10);
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) setDropdownOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setMobileMenuOpen(false);
  };

  const handleLogout = async () => {
    await supabaseBrowser().auth.signOut();
    setDropdownOpen(false);
    router.refresh();
  };

  const avatarUrl = profile?.avatar_url ?? (user?.user_metadata?.avatar_url as string | undefined);
  const fullName = profile?.full_name || profile?.username || user?.email?.split("@")[0] || "";
  const initials = fullName.charAt(0).toUpperCase();

  const navLinkStyle =
    "relative text-[13px] font-semibold tracking-wide text-gray-400 hover:text-white transition-colors duration-300 group";

  const avatar = (size: string) => (
    <span className={`${size} rounded-full overflow-hidden flex items-center justify-center bg-amber-500/10 shrink-0`}>
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt={fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        <span className="text-sm font-bold text-amber-500">{initials}</span>
      )}
    </span>
  );

  const accountMenu = () => (
    <>
      <div className="px-5 py-4 border-b border-white/10">
        <div className="flex items-center gap-3">
          {avatar("w-10 h-10 border border-white/10")}
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">{fullName}</p>
            <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
          </div>
        </div>
      </div>
      <div className="py-2">
        {MENU.map(({ href, label, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            className="flex items-center gap-3 px-5 py-3 text-sm text-slate-300 hover:text-white hover:bg-white/5 transition-all"
          >
            <Icon size={16} className="text-amber-500" />
            <span className="font-medium">{label}</span>
          </Link>
        ))}
      </div>
      <div className="border-t border-white/10 py-2">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-5 py-3 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/5 transition-all w-full"
        >
          <LogOut size={16} />
          <span className="font-medium">Sign Out</span>
        </button>
      </div>
    </>
  );

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled ? "bg-[#050818]/80 backdrop-blur-md border-b border-white/10 py-3" : "bg-transparent py-5"
      }`}
    >
      <div className="max-w-[1400px] mx-auto px-6 md:px-10">
        <div className="flex justify-between items-center">
          <Logo />

          <div className="hidden md:flex items-center gap-10">
            <div className="flex items-center gap-8">
              <button
                onClick={() => scrollToSection("jee-predictor")}
                className="relative overflow-hidden px-4 py-1.5 rounded-full border border-amber-500/40 text-amber-500 text-[11px] font-bold uppercase tracking-widest hover:bg-amber-500 hover:text-[#050818] transition-all duration-300"
              >
                JEE 2026 Predictor
              </button>
              <button onClick={() => scrollToSection("contests")} className={navLinkStyle}>
                CONTESTS
                <span className="absolute -bottom-1 left-0 w-0 h-[1px] bg-amber-500 transition-all duration-300 group-hover:w-full" />
              </button>
              <button onClick={() => scrollToSection("founders")} className={navLinkStyle}>
                PEDIGREE
                <span className="absolute -bottom-1 left-0 w-0 h-[1px] bg-amber-500 transition-all duration-300 group-hover:w-full" />
              </button>
            </div>

            <div className="h-5 w-[1px] bg-white/20" />

            {user ? (
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setDropdownOpen(!dropdownOpen)}
                  aria-label="Account menu"
                  className="w-10 h-10 rounded-full border-2 border-amber-500/50 hover:border-amber-500 transition-all duration-300 overflow-hidden flex items-center justify-center"
                >
                  {avatar("w-full h-full")}
                </button>
                {dropdownOpen && (
                  <div className="absolute right-0 mt-3 w-64 rounded-2xl border border-white/10 bg-[#0F172A]/95 backdrop-blur-xl shadow-2xl shadow-black/50 overflow-hidden">
                    {accountMenu()}
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="bg-white text-[#050818] hover:bg-amber-500 hover:text-white font-bold px-7 py-2 text-sm rounded-full transition-all duration-300 hover:-translate-y-0.5"
              >
                Login
              </Link>
            )}
          </div>

          <div className="md:hidden flex items-center gap-3">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 text-gray-400 hover:text-white transition-colors"
              aria-label="Menu"
            >
              {mobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
            </button>
          </div>
        </div>
      </div>

      <div
        className={`fixed inset-0 top-[73px] w-full bg-[#050818] transition-all duration-500 ease-in-out z-40 md:hidden ${
          mobileMenuOpen ? "opacity-100 translate-x-0" : "opacity-0 translate-x-full pointer-events-none"
        }`}
      >
        <div className="flex flex-col p-8 space-y-6">
          <button
            onClick={() => scrollToSection("jee-predictor")}
            className="flex items-center justify-between w-full p-4 rounded-xl bg-amber-500/5 border border-amber-500/20 text-amber-500 font-bold tracking-widest"
          >
            JEE 2026 PREDICTOR
            <ChevronRight size={20} />
          </button>
          <div className="space-y-4 pt-4">
            <button onClick={() => scrollToSection("contests")} className="block w-full text-left text-2xl font-medium text-gray-300 hover:text-white">
              Contests
            </button>
            <button onClick={() => scrollToSection("founders")} className="block w-full text-left text-2xl font-medium text-gray-300 hover:text-white">
              Pedigree
            </button>
          </div>
          {user ? (
            <div className="pt-6 space-y-3 border-t border-white/10">
              {MENU.map(({ href, label, icon: Icon }) => (
                <Link key={href} href={href} className="flex items-center gap-3 p-4 rounded-xl bg-white/5 text-white font-medium">
                  <Icon size={20} className="text-amber-500" /> {label}
                </Link>
              ))}
              <button onClick={handleLogout} className="flex items-center gap-3 p-4 rounded-xl bg-red-500/5 text-red-400 font-medium w-full">
                <LogOut size={20} /> Sign Out
              </button>
            </div>
          ) : (
            <div className="pt-10">
              <Link href="/login" className="flex justify-center w-full py-5 text-xl rounded-2xl bg-amber-500 text-[#050818] font-bold">
                Login to Account
              </Link>
            </div>
          )}
        </div>
      </div>
    </nav>
  );
};
