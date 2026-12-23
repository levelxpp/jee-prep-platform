"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen, ChartLine, ChevronRight, CornerDownLeft, Crosshair, Flame, LayoutDashboard, Loader2, LogOut, Menu,
  PanelLeftClose, PanelLeftOpen, Play, Search, Shield, Sparkles, Target, Trophy, UserRound, Zap,
} from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useSession } from "@/hooks/useSession";
import { useContests } from "@/hooks/useContests";
import { errorText, examHref, startDrill, tierOf, useOverview, useRpc, weakestChapter, type Profile } from "./lib";
import "@fontsource-variable/bricolage-grotesque";
import "./jg.css";

type NavItem = { href: string; label: string; icon: typeof Zap; match: (p: string) => boolean };

const TRAIN: NavItem[] = [
  { href: "/dashboard/ai-prep", label: "Command Center", icon: LayoutDashboard, match: (p) => p === "/dashboard/ai-prep" || p === "/dashboard" },
  { href: "/dashboard/ai-prep/practice", label: "Strike Zone", icon: Crosshair, match: (p) => p.startsWith("/dashboard/ai-prep/practice") },
  { href: "/contests", label: "Mock tests", icon: Trophy, match: (p) => p.startsWith("/contests") || p.startsWith("/leaderboard") },
  { href: "/practice", label: "Paper builder", icon: BookOpen, match: (p) => p.startsWith("/practice") },
  { href: "/ai-practice", label: "AI tutor", icon: Sparkles, match: (p) => p.startsWith("/ai-practice") },
];
const TRACK: NavItem[] = [
  { href: "/history", label: "Insights", icon: ChartLine, match: (p) => p.startsWith("/history") },
  { href: "/profile", label: "Profile", icon: UserRound, match: (p) => p.startsWith("/profile") },
];

function titleFor(p: string) {
  if (p === "/dashboard/ai-prep" || p === "/dashboard") return ["Command Center", ""];
  if (p.startsWith("/dashboard/ai-prep/practice")) return ["Strike Zone", "Build a drill"];
  if (p.startsWith("/contests/")) return ["Mock tests", "Test details"];
  if (p.startsWith("/contests")) return ["Mock tests", ""];
  if (p.startsWith("/leaderboard")) return ["Mock tests", "Leaderboard"];
  if (p.startsWith("/practice")) return ["Paper builder", ""];
  if (p.startsWith("/ai-practice")) return ["AI tutor", ""];
  if (p.startsWith("/history")) return ["Insights", ""];
  if (p.startsWith("/profile")) return ["Profile", ""];
  if (p.startsWith("/admin")) return ["Admin", ""];
  return ["JEEGPT", ""];
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const { user, profile, isAdmin } = useSession();
  const { data: ov } = useOverview();
  const { contests } = useContests();
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [palette, setPalette] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [toast, setToast] = useState("");
  const [launching, setLaunching] = useState("");

  useEffect(() => {
    try { setCollapsed(localStorage.getItem("jg-collapsed") === "1"); } catch { /* storage unavailable */ }
  }, []);
  const toggleCollapsed = () => setCollapsed((c) => {
    try { localStorage.setItem("jg-collapsed", c ? "0" : "1"); } catch { /* storage unavailable */ }
    return !c;
  });

  useEffect(() => { setDrawer(false); }, [path]);

  // Cards marked .jg-tilt lean toward the cursor, with a soft light where it points.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia("(pointer: coarse)").matches) return;
    let cur: HTMLElement | null = null;
    const reset = (el: HTMLElement) => { el.classList.remove("tilting"); el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); };
    const onMove = (ev: PointerEvent) => {
      const el = (ev.target as HTMLElement | null)?.closest?.(".jg-tilt") as HTMLElement | null;
      if (cur && cur !== el) reset(cur);
      cur = el;
      if (!el) return;
      const b = el.getBoundingClientRect();
      const px = (ev.clientX - b.left) / b.width; const py = (ev.clientY - b.top) / b.height;
      const k = Math.max(2, Math.min(7, 900 / Math.max(b.width, 120)));
      el.style.setProperty("--ry", `${((px - 0.5) * k).toFixed(2)}deg`);
      el.style.setProperty("--rx", `${((0.5 - py) * k).toFixed(2)}deg`);
      el.style.setProperty("--mx", `${(px * 100).toFixed(1)}%`);
      el.style.setProperty("--my", `${(py * 100).toFixed(1)}%`);
      el.classList.add("tilting");
    };
    const onLeave = () => { if (cur) reset(cur); cur = null; };
    document.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", onLeave);
    return () => { document.removeEventListener("pointermove", onMove); document.removeEventListener("pointerleave", onLeave); };
  }, []);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setPalette((v) => !v); }
      else if (e.key === "/" && !/input|textarea|select/i.test((e.target as HTMLElement).tagName)) { e.preventDefault(); setPalette(true); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const live = (contests ?? []).filter((c) => c.state === "live").length;
  const name = profile?.full_name || profile?.username || "Student";
  const avatarUrl = profile?.avatar_url ?? (user?.user_metadata?.avatar_url as string | undefined);
  const [title, sub] = titleFor(path);
  const t = ov ? tierOf(ov.rating) : null;

  const launch = useCallback(async (label: string, opts: Parameters<typeof startDrill>[0]) => {
    setPalette(false);
    setLaunching(label);
    try {
      router.push(await startDrill(opts));
    } catch (e) {
      setLaunching("");
      setToast(errorText(e));
    }
  }, [router]);

  async function signOut() {
    await supabaseBrowser().auth.signOut();
    router.replace("/?login=1");
  }

  const navLink = (n: NavItem) => {
    const Icon = n.icon;
    const active = n.match(path);
    return (
      <Link key={n.href} href={n.href} className={`jg-nav-item${active ? " active" : ""}`} title={collapsed ? n.label : undefined}>
        <Icon size={18} strokeWidth={active ? 2.2 : 1.9} />
        <span className="jg-nav-text">{n.label}</span>
        {n.href === "/contests" && live > 0 && <span className="jg-nav-badge"><i />{live} live</span>}
      </Link>
    );
  };

  return (
    <div className="jg">
      <div className={`jg-frame${collapsed ? " collapsed" : ""}${drawer ? " drawer" : ""}`}>
        <aside className="jg-side" aria-label="Main navigation">
          <Link href="/dashboard/ai-prep" className="jg-brand">
            <div className="jg-brand-mark"><span>JG</span></div>
            <div className="jg-brand-text">
              <div className="jg-brand-name">JEEGPT</div>
              <div className="jg-brand-sub">Adaptive prep workspace</div>
            </div>
          </Link>

          <nav>
            <div className="jg-nav-group">
              <div className="jg-nav-label">Train</div>
              {TRAIN.map(navLink)}
            </div>
            <div className="jg-nav-group">
              <div className="jg-nav-label">Track</div>
              {TRACK.map(navLink)}
              {isAdmin && navLink({ href: "/admin", label: "Admin", icon: Shield, match: (p) => p.startsWith("/admin") })}
            </div>
          </nav>

          <div className="jg-side-foot">
            <Link href="/profile" className="jg-me" title={collapsed ? name : undefined}>
              <span className="jg-avatar">
                {avatarUrl
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={avatarUrl} alt="" referrerPolicy="no-referrer" />
                  : name.charAt(0).toUpperCase()}
              </span>
              <span className="jg-me-text" style={{ minWidth: 0 }}>
                <div className="jg-me-name">{name}</div>
                <div className="jg-me-sub">{t ? `${t.tier.name} · ${ov!.rating}` : "View profile"}</div>
              </span>
            </Link>
            <button className="jg-collapse" onClick={signOut}><LogOut size={15} /><span>Sign out</span></button>
            <button className="jg-collapse" onClick={toggleCollapsed}>
              {collapsed ? <PanelLeftOpen size={15} /> : <PanelLeftClose size={15} />}<span>Collapse sidebar</span>
            </button>
          </div>
        </aside>
        {drawer && <div className="jg-scrim" onClick={() => setDrawer(false)} />}

        <div className="jg-main">
          <header className={`jg-top${scrolled ? " scrolled" : ""}`}>
            <button className="jg-burger" onClick={() => setDrawer(true)} aria-label="Open menu"><Menu size={20} /></button>
            <div className="jg-crumb">{title}{sub && <span> / {sub}</span>}</div>
            <button className="jg-search" onClick={() => setPalette(true)} aria-label="Search and jump">
              <Search size={16} /><span className="t">Search or jump to…</span><kbd>Ctrl K</kbd>
            </button>
            {ov && (
              <>
                <span className="jg-chip-stat" title={ov.streak ? `${ov.streak}-day streak` : "No streak yet: solve a question today"}>
                  <Flame size={16} className={`jg-flame${ov.streak ? "" : " cold"}`} fill={ov.streak ? "currentColor" : "none"} />
                  <span className="num">{ov.streak}</span><span className="lbl">day streak</span>
                </span>
                <span className="jg-chip-stat rating" title={`${t!.tier.name}${t!.next ? `: ${t!.next.min - ov.rating} to ${t!.next.name}` : ""}`}>
                  <span className="jg-tier-dot" style={{ background: t!.tier.color }} />
                  <span className="num">{ov.rating}</span><span className="lbl">rating</span>
                </span>
              </>
            )}
            {!path.startsWith("/dashboard/ai-prep/practice") && (
              <Link href="/dashboard/ai-prep/practice" className="jg-btn jg-btn-primary"><Zap size={16} /> <span>New drill</span></Link>
            )}
          </header>
          <main className="jg-content">{children}</main>
        </div>
      </div>

      {palette && <Palette onClose={() => setPalette(false)} isAdmin={isAdmin} launch={launch} liveSlug={(contests ?? []).find((c) => c.state === "live")?.slug} />}
      {launching && (
        <div className="jg-launching" role="status">
          <div><div className="jg-spin" /><b>{launching}</b><span>Picking questions for you…</span></div>
        </div>
      )}
      {toast && <div className="jg-toast" role="status">{toast}</div>}
    </div>
  );
}

type Cmd = { id: string; group: string; label: string; hint?: string; icon: typeof Zap; run: () => void; keywords?: string };

function Palette({ onClose, isAdmin, launch, liveSlug }: {
  onClose: () => void; isAdmin: boolean; liveSlug?: string;
  launch: (label: string, opts: Parameters<typeof startDrill>[0]) => void;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const { data: ov } = useOverview();
  const { data: chem } = useRpc<Profile>("adaptive_profile", { p_subject: "Chemistry" });
  const go = useCallback((href: string) => { onClose(); router.push(href); }, [onClose, router]);

  const cmds = useMemo<Cmd[]>(() => {
    const weak = weakestChapter(chem);
    const list: Cmd[] = [
      { id: "quick", group: "Start", label: "Quick drill", hint: "10 questions, 15 minutes, picked for your level", icon: Zap, run: () => launch("Quick drill", { count: 10, duration: 15 }) },
    ];
    if (weak) {
      list.push({
        id: "weak", group: "Start", label: `Drill ${weak.name}`, hint: "Your weakest chapter right now · 10 questions", icon: Target,
        run: () => launch(weak.name, { subjects: [chem!.subject], chapters: [`${chem!.subject}|${weak.name}`], count: 10, duration: 20 }),
      });
    }
    list.push({ id: "build", group: "Start", label: "Build a custom drill", hint: "Pick subjects, chapters and rules", icon: Crosshair, run: () => go("/dashboard/ai-prep/practice") });
    if (liveSlug) list.push({ id: "live", group: "Start", label: "Join the live mock test", icon: Trophy, run: () => go(`/contests/${liveSlug}`) });

    const pages: [string, string, typeof Zap][] = [
      ["Command Center", "/dashboard/ai-prep", LayoutDashboard], ["Strike Zone", "/dashboard/ai-prep/practice", Crosshair],
      ["Mock tests", "/contests", Trophy], ["Paper builder", "/practice", BookOpen], ["AI tutor", "/ai-practice", Sparkles],
      ["Insights", "/history", ChartLine], ["Profile", "/profile", UserRound],
    ];
    if (isAdmin) pages.push(["Admin", "/admin", Shield]);
    pages.forEach(([label, href, icon]) => list.push({ id: href, group: "Go to", label, icon, run: () => go(href) }));

    (ov?.recent ?? []).slice(0, 6).forEach((d) => {
      const done = d.status === "submitted" && d.attempt_id;
      list.push({
        id: `d${d.id}`, group: "Recent drills", label: `#${d.number} ${d.title}`,
        hint: done ? `${d.correct}/${d.count} correct · open analysis` : "Not finished · resume",
        icon: done ? ChartLine : Play, keywords: `test ${d.number}`,
        run: () => go(done ? `/results/${d.attempt_id}` : examHref(d)),
      });
    });
    return list;
  }, [chem, ov, isAdmin, liveSlug, launch, go]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return cmds;
    return cmds.filter((c) => `${c.label} ${c.hint ?? ""} ${c.group} ${c.keywords ?? ""}`.toLowerCase().includes(t));
  }, [cmds, q]);

  useEffect(() => { setSel(0); }, [q]);
  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" });
  }, [sel]);

  function onKey(e: React.KeyboardEvent) {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, shown.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); shown[sel]?.run(); }
  }

  let last = "";
  return (
    <div className="jg-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="jg-cmdk" role="dialog" aria-label="Search and jump" onKeyDown={onKey}>
        <div className="jg-cmdk-in">
          <Search size={18} color="var(--ink-3)" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Type a page, a drill number or an action…" aria-label="Search" />
          <kbd>Esc</kbd>
        </div>
        <div className="jg-cmdk-list" ref={listRef}>
          {!chem && !ov && <div style={{ padding: 14, color: "var(--ink-3)", display: "flex", gap: 8, alignItems: "center" }}><Loader2 size={14} className="animate-spin" /> Loading…</div>}
          {shown.length === 0 && <div style={{ padding: 18, color: "var(--ink-3)", fontSize: 13 }}>Nothing matches “{q}”.</div>}
          {shown.map((c, i) => {
            const head = c.group !== last ? <div className="jg-cmdk-group" key={`g${c.group}`}>{c.group}</div> : null;
            last = c.group;
            const Icon = c.icon;
            return (
              <div key={c.id}>
                {head}
                <button data-i={i} className={`jg-cmdk-item${i === sel ? " on" : ""}`} onMouseEnter={() => setSel(i)} onClick={c.run}>
                  <span className="ic"><Icon size={16} /></span>
                  <span style={{ minWidth: 0 }}>{c.label}{c.hint && <small>{c.hint}</small>}</span>
                  <span className="go">{i === sel ? <CornerDownLeft size={14} /> : <ChevronRight size={14} />}</span>
                </button>
              </div>
            );
          })}
        </div>
        <div className="jg-cmdk-foot">
          <span><kbd>↑</kbd><kbd>↓</kbd>move</span><span><kbd>Enter</kbd>open</span><span><kbd>Esc</kbd>close</span>
        </div>
      </div>
    </div>
  );
}
