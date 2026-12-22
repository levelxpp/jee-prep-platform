"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { BarChart3, BookOpen, Bot, LayoutDashboard, LogOut, Menu, Shield, Trophy, User as UserIcon, X } from "lucide-react";
import { Logo } from "./Logo";
import { useSession } from "@/hooks/useSession";
import { supabaseBrowser } from "@/lib/supabase/client";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/contests", label: "Tests", icon: Trophy },
  { href: "/practice", label: "Practice", icon: BookOpen },
  { href: "/ai-practice", label: "AI practice", icon: Bot },
  { href: "/history", label: "My results", icon: BarChart3 },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, isAdmin, user } = useSession();
  const [open, setOpen] = useState(false);

  async function signOut() {
    await supabaseBrowser().auth.signOut();
    router.replace("/");
    router.refresh();
  }

  const items = isAdmin ? [...NAV, { href: "/admin", label: "Admin", icon: Shield }] : NAV;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line bg-ink/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-6 px-4">
          <Logo href={user ? "/dashboard" : "/"} />
          <nav className="hidden flex-1 items-center gap-1 md:flex">
            {items.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(href + "/");
              return (
                <Link
                  key={href}
                  href={href}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active ? "bg-panel-2 text-white" : "text-muted hover:text-white"
                  }`}
                >
                  <Icon size={16} />
                  {label}
                </Link>
              );
            })}
          </nav>
          <div className="ml-auto hidden items-center gap-3 md:flex">
            {user ? (
              <>
                <Link href="/profile" className="flex items-center gap-2 text-sm text-muted hover:text-white">
                  <UserIcon size={16} />
                  {profile?.username ?? "Profile"}
                </Link>
                <button onClick={signOut} className="btn btn-ghost !px-3 !py-2" aria-label="Sign out">
                  <LogOut size={16} />
                </button>
              </>
            ) : (
              <Link href="/login" className="btn btn-primary">
                Sign in
              </Link>
            )}
          </div>
          <button className="ml-auto md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">
            {open ? <X /> : <Menu />}
          </button>
        </div>
        {open && (
          <nav className="border-t border-line px-4 py-3 md:hidden">
            {items.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} onClick={() => setOpen(false)} className="flex items-center gap-3 py-2 text-sm">
                <Icon size={16} /> {label}
              </Link>
            ))}
            {user ? (
              <>
                <Link href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-3 py-2 text-sm">
                  <UserIcon size={16} /> Profile
                </Link>
                <button onClick={signOut} className="flex items-center gap-3 py-2 text-sm text-muted">
                  <LogOut size={16} /> Sign out
                </button>
              </>
            ) : (
              <Link href="/login" className="flex items-center gap-3 py-2 text-sm text-accent">
                Sign in
              </Link>
            )}
          </nav>
        )}
      </header>
      <main className="mx-auto max-w-7xl px-4 py-8">{children}</main>
    </div>
  );
}
