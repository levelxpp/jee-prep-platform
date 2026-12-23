"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Me = { id: string; username: string; full_name: string; avatar_url: string | null; target_exam: string | null };

// Sidebar from the design. Links that exist in the app go there; the rest are marked "Soon".
const LINKS: { label: string; href?: string; match?: (p: string) => boolean }[] = [
  { label: "Growth Dashboard", href: "/ultimate", match: (p) => p === "/ultimate" },
  { label: "IIT Strike Zone", href: "/ultimate/drill", match: (p) => p.startsWith("/ultimate/drill") },
  { label: "Daily Challenge" },
  { label: "Mock Tests", href: "/contests" },
  { label: "Discussion Forum" },
  { label: "Mentorship" },
  { label: "Friends" },
  { label: "Rivals" },
  { label: "Study Groups" },
  { label: "Challenge Requests" },
  { label: "Leaderboard" },
  { label: "Saved Questions" },
  { label: "Notifications" },
  { label: "Progress Reports", href: "/history" },
  { label: "Revision Queue" },
  { label: "Doubt Solver", href: "/ai-practice" },
  { label: "My Bookmarks" },
  { label: "My Profile", href: "/profile" },
  { label: "Settings" },
];

export function UltShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [me, setMe] = useState<Me | null>(null);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const sb = supabaseBrowser();
    sb.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: p } = await sb.from("profiles").select("id, username, full_name, avatar_url, target_exam")
        .eq("id", data.user.id).maybeSingle();
      if (p) setMe(p as Me);
    });
  }, []);

  const name = me?.full_name || me?.username || "Student";

  return (
    <div className="ult">
      <div className="nav">
        <Link href="/ultimate" className="nav-brand">
          <div className="nav-logo">JG</div>
          <div>
            <div className="nav-name">JEEGPT</div>
            <div className="nav-sub">Hyper-Personalized Training</div>
          </div>
        </Link>
        <Link href="/dashboard" className="nav-back"><i className="ti ti-arrow-left" style={{ fontSize: 14 }} /> Back to dashboard</Link>
      </div>

      <div className="layout">
        <aside className="sidebar">
          <div className="profile-box">
            <div className="profile-avatar">
              {me?.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={me.avatar_url} alt="" referrerPolicy="no-referrer" />
              ) : (
                <svg viewBox="0 0 24 24"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z" /></svg>
              )}
            </div>
            <div className="profile-name">{name}</div>
            <div className="profile-role">{me?.target_exam ? `${me.target_exam} Aspirant` : "JEE Aspirant"}</div>
            <button className="edit-btn" onClick={() => setEditing(true)} disabled={!me}>Edit Profile</button>
          </div>
          {LINKS.map((l) => {
            if (!l.href) {
              return <div key={l.label} className="sidebar-link soon">{l.label}<span className="soon-tag">Soon</span></div>;
            }
            const active = l.match ? l.match(path) : path === l.href;
            return <Link key={l.label} href={l.href} className={`sidebar-link${active ? " active" : ""}`}>{l.label}</Link>;
          })}
        </aside>

        <main className="main">{children}</main>
      </div>

      {editing && me && <EditProfile me={me} onClose={() => setEditing(false)} onSaved={(m) => { setMe(m); setEditing(false); }} />}
    </div>
  );
}

function EditProfile({ me, onClose, onSaved }: { me: Me; onClose: () => void; onSaved: (m: Me) => void }) {
  const [fullName, setFullName] = useState(me.full_name);
  const [username, setUsername] = useState(me.username);
  const [target, setTarget] = useState(me.target_exam ?? "JEE Advanced 2027");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");

  async function save() {
    setErr("");
    if (!/^[a-zA-Z0-9_.]{3,24}$/.test(username)) {
      setErr("Username: 3–24 letters, numbers, _ or .");
      return;
    }
    setSaving(true);
    const row = { full_name: fullName.trim().slice(0, 80), username, target_exam: target };
    const { error } = await supabaseBrowser().from("profiles").update(row).eq("id", me.id);
    setSaving(false);
    if (error) {
      setErr(error.code === "23505" ? "That username is taken." : error.message);
      return;
    }
    onSaved({ ...me, ...row });
  }

  return (
    <div className="modal-bg" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal">
        <div className="modal-head">
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <i className="ti ti-user-edit" style={{ fontSize: 18, color: "#fff" }} />
            <span>Edit Profile</span>
          </div>
          <button className="modal-x" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          <div className="msec">
            <div className="msec-t">👤 Basic Info</div>
            <div className="mgrid">
              <div><div className="mlbl">Full Name</div><input className="minput" value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
              <div><div className="mlbl">Username</div><input className="minput" value={username} onChange={(e) => setUsername(e.target.value.trim())} /></div>
              <div style={{ gridColumn: "1 / -1" }}>
                <div className="mlbl">Target Exam</div>
                <select className="minput" value={target} onChange={(e) => setTarget(e.target.value)}>
                  <option>JEE Advanced 2027</option><option>JEE Main 2027</option>
                  <option>JEE Advanced 2026</option><option>JEE Main 2026</option><option>JEE Advanced 2028</option>
                </select>
              </div>
            </div>
          </div>
          {err && <div className="err">{err}</div>}
          <button className="launch" onClick={save} disabled={saving}>
            <i className="ti ti-device-floppy" /> {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
