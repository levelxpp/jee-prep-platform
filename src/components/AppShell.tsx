"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BarChart3, BookOpen, Bot, Home, LayoutDashboard, LogOut, Menu, Shield, Target, Trophy, User as UserIcon, X } from "lucide-react";
import { Logo } from "./Logo";
import { useSession } from "@/hooks/useSession";
import { supabaseBrowser } from "@/lib/supabase/client";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/contests", label: "Tests", icon: Trophy },
  { href: "/dashboard/ai-prep/practice", label: "Fix Drill", icon: Target },
  { href: "/practice", label: "Practice", icon: BookOpen },
  { href: "/ai-practice", label: "AI practice", icon: Bot },
  { href: "/history", label: "Insights", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, isAdmin, user } = useSession();
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  async function signOut() {
    await supabaseBrowser().auth.signOut();
    router.replace("/");
    router.refresh();
  }

  const items = isAdmin ? [...NAV, { href: "/admin", label: "Admin", icon: Shield }] : NAV;
  const fullName = profile?.full_name || profile?.username || user?.email?.split("@")[0] || "";
  const avatarUrl = profile?.avatar_url ?? (user?.user_metadata?.avatar_url as string | undefined);
  const avatar = (cls: string) => (
    <span className={`${cls} rounded-full overflow-hidden flex items-center justify-center bg-blue-500/10 shrink-0`}>
      {avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={avatarUrl} alt={fullName} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        <span className="text-sm font-bold text-blue-500">{fullName.charAt(0).toUpperCase()}</span>
      )}
    </span>
  );

  return (
    <div className="min-h-screen" style={{ backgroundColor: "#F8FAFC" }}>
      <header className="sticky top-0 z-30 glass-panel border-b border-slate-200">
        <div className="mx-auto flex h-16 max-w-[1600px] items-center gap-6 px-6">
          <Logo href={user ? "/dashboard" : "/"} />
          <nav className="hidden flex-1 items-center gap-1 md:flex">
            {items.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-2 rounded-xl px-3 py-2 text-[13px] font-semibold tracking-wide transition ${
                    active ? "bg-blue-500/10 text-blue-500" : "text-slate-500 hover:text-blue-700"
                  }`}
                >
                  <Icon size={15} />
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto hidden items-center gap-3 md:flex">
            {user ? (
              <div className="relative" ref={menuRef}>
                <button
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-label="Account menu"
                  className="w-10 h-10 rounded-full border-2 border-blue-500/50 hover:border-blue-500 transition-all overflow-hidden flex items-center justify-center"
                >
                  {avatar("w-full h-full")}
                </button>
                {menuOpen && (
                  <div className="absolute right-0 mt-3 w-64 rounded-2xl border border-slate-200 bg-[#F8FAFC]/95 backdrop-blur-xl shadow-2xl shadow-slate-200 overflow-hidden z-50">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center gap-3">
                      {avatar("w-10 h-10 border border-white/10")}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">{fullName}</p>
                        <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
                      </div>
                    </div>
                    <div className="py-2">
                      {[
                        { href: "/profile", label: "Profile", icon: UserIcon },
                        { href: "/history", label: "Insights", icon: BarChart3 },
                        { href: "/", label: "Home", icon: Home },
                      ].map(({ href, label, icon: Icon }) => (
                        <Link
                          key={href}
                          href={href}
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-3 px-5 py-3 text-sm text-slate-700 hover:text-blue-700 hover:bg-slate-100 transition-all"
                        >
                          <Icon size={16} className="text-blue-500" />
                          <span className="font-medium">{label}</span>
                        </Link>
                      ))}
                    </div>
                    <div className="border-t border-slate-200 py-2">
                      <button onClick={signOut} className="flex items-center gap-3 px-5 py-3 text-sm text-red-400 hover:text-red-300 hover:bg-red-500/5 transition-all w-full">
                        <LogOut size={16} />
                        <span className="font-medium">Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link href="/" className="bg-blue-700 text-white hover:bg-blue-800 font-bold px-6 py-2 text-sm rounded-full transition-all">
                Login
              </Link>
            )}
          </div>
          <button className="ml-auto md:hidden text-slate-500" onClick={() => setOpen((o) => !o)} aria-label="Menu">
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <nav className="border-t border-slate-200 px-6 py-3 md:hidden">
            {items.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setOpen(false)} className="flex items-center gap-3 py-2 text-sm text-slate-700">
                <Icon size={16} className="text-blue-500" /> {label}
              </Link>
            ))}
            {user ? (
              <>
                <Link href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 py-2 text-sm text-slate-700">
                  <UserIcon size={16} className="text-blue-500" /> Profile
                </Link>
                <button onClick={signOut} className="flex items-center gap-3 py-2 text-sm text-red-400">
                  <LogOut size={16} /> Sign out
                </button>
              </>
            ) : (
              <Link href="/" className="flex items-center gap-3 py-2 text-sm text-blue-500">Login</Link>
            )}
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-[1600px] px-6 py-8">{children}</main>
    </div>
  );
}
