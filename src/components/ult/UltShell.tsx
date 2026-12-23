"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

type Me = { id: string; username: string; full_name: string; avatar_url: string | null; target_exam: string | null };

// Sidebars exactly as in the two designs. Items the app already has open that page;
// the others show a short "coming soon" note when clicked.
type NavLink = { label: string; href?: string };
const DASHBOARD_LINKS: NavLink[] = [
  { label: "Friends" },
  { label: "Rivals" },
  { label: "Study Groups" },
  { label: "Challenge Requests" },
  { label: "Leaderboard", href: "/leaderboard" },
  { label: "Saved Questions" },
  { label: "Notifications" },
  { label: "Progress Reports", href: "/history" },
  { label: "Settings" },
];
const DRILL_LINKS: NavLink[] = [
  { label: "IIT Strike Zone", href: "/dashboard/ai-prep/practice" },
  { label: "Daily Challenge" },
  { label: "Mock Tests", href: "/contests" },
  { label: "Discussion Forum" },
  { label: "Mentorship" },
  { label: "Friends" },
  { label: "Rivals" },
  { label: "Study Groups" },
  { label: "Challenge Requests" },
  { label: "Leaderboard", href: "/leaderboard" },
  { label: "Saved Questions" },
  { label: "Notifications" },
  { label: "Progress Reports", href: "/history" },
  { label: "Revision Queue" },
  { label: "Doubt Solver", href: "/ai-practice" },
  { label: "My Bookmarks" },
  { label: "My Profile", href: "/profile" },
  { label: "Subscription" },
  { label: "App Download" },
  { label: "Settings" },
];

export function UltShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const onDrill = path.startsWith("/dashboard/ai-prep/practice");
  const links = onDrill ? DRILL_LINKS : DASHBOARD_LINKS;
  const [me, setMe] = useState<Me | null>(null);
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const sb = supabaseBrowser();
    sb.auth.getUser().then(async ({ data }) => {
      if (!data.user) return;
      const { data: p } = await sb.from("profiles").select("id, username, full_name, avatar_url, target_exam")
        .eq("id", data.user.id).maybeSingle();
      if (p) setMe(p as Me);
    });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const name = me?.full_name || me?.username || "Student";

  return (
    <div className="ult">
      <div className="nav">
        <Link href="/dashboard/ai-prep" className="nav-brand">
          <div className="nav-logo">JG</div>
          <div>
            <div className="nav-name">JEEGPT</div>
            <div className="nav-sub">Adaptive prep workspace</div>
          </div>
        </Link>
        {onDrill && (
          <Link href="/dashboard/ai-prep" className="nav-back"><i className="ti ti-arrow-left" style={{ fontSize: 14 }} /> Back to dashboard</Link>
        )}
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
          {links.map((l) => {
            if (!l.href) {
              return <div key={l.label} className="sidebar-link" onClick={() => setToast(`${l.label} is coming soon`)}>{l.label}</div>;
            }
            const active = path === l.href;
            return <Link key={l.label} href={l.href} className={`sidebar-link${active ? " active" : ""}`}>{l.label}</Link>;
          })}
        </aside>

        <main className="main">{children}</main>
      </div>

      {toast && <div className="ult-toast">{toast}</div>}
      {editing && me && <EditProfile me={me} onClose={() => setEditing(false)} onSaved={(m) => { setMe(m); setEditing(false); }} />}
    </div>
  );
}

type Prefs = {
  school: string;
  mentor_role: string;
  mentor_subject: string;
  mentor_bio: string;
  daily_tests: number;
  daily_hours: number;
  target_rank: string;
  weak_subject: string;
  notify: { daily: boolean; mock: boolean; forum: boolean; mentor: boolean; streak: boolean };
  profile_visibility: string;
  score_visibility: string;
  rank_proof_path: string | null;
};

const DEFAULT_PREFS: Prefs = {
  school: "",
  mentor_role: "A Mentee",
  mentor_subject: "All Subjects",
  mentor_bio: "",
  daily_tests: 3,
  daily_hours: 8,
  target_rank: "",
  weak_subject: "Chemistry",
  notify: { daily: true, mock: true, forum: true, mentor: false, streak: true },
  profile_visibility: "Public",
  score_visibility: "Everyone",
  rank_proof_path: null,
};

const MAX_UPLOAD = 5 * 1024 * 1024;

function EditProfile({ me, onClose, onSaved }: { me: Me; onClose: () => void; onSaved: (m: Me) => void }) {
  const [fullName, setFullName] = useState(me.full_name);
  const [username, setUsername] = useState(me.username);
  const [target, setTarget] = useState(me.target_exam ?? "JEE Advanced 2027");
  const [avatar, setAvatar] = useState(me.avatar_url);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [proofName, setProofName] = useState("");
  const [busy, setBusy] = useState("");
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState("");
  const photoRef = useRef<HTMLInputElement>(null);
  const proofRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    supabaseBrowser().from("profile_preferences").select("prefs").eq("user_id", me.id).maybeSingle()
      .then(({ data }) => {
        if (data?.prefs) {
          const p = data.prefs as Partial<Prefs>;
          setPrefs({ ...DEFAULT_PREFS, ...p, notify: { ...DEFAULT_PREFS.notify, ...(p.notify ?? {}) } });
          if (p.rank_proof_path) setProofName(p.rank_proof_path.split("/").pop() ?? "");
        }
      });
  }, [me.id]);

  const set = <K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs((p) => ({ ...p, [k]: v }));
  const setNotify = (k: keyof Prefs["notify"], v: boolean) => setPrefs((p) => ({ ...p, notify: { ...p.notify, [k]: v } }));

  async function upload(bucket: "avatars" | "rank-proofs", file: File) {
    if (!/^image\/(png|jpe?g)$/.test(file.type)) throw new Error("Please choose a PNG or JPG image.");
    if (file.size > MAX_UPLOAD) throw new Error("That image is over 5 MB.");
    const ext = file.type === "image/png" ? "png" : "jpg";
    const path = `${me.id}/${Date.now()}.${ext}`;
    const sb = supabaseBrowser();
    const { error } = await sb.storage.from(bucket).upload(path, file, { contentType: file.type, upsert: false });
    if (error) throw error;
    return path;
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return;
    setErr(""); setBusy("photo");
    try {
      const path = await upload("avatars", file);
      setAvatar(supabaseBrowser().storage.from("avatars").getPublicUrl(path).data.publicUrl);
    } catch (e) { setErr((e as Error).message); }
    setBusy("");
  }

  async function onProof(file: File | undefined) {
    if (!file) return;
    setErr(""); setBusy("proof");
    try {
      const path = await upload("rank-proofs", file);
      set("rank_proof_path", path);
      setProofName(file.name);
    } catch (e) { setErr((e as Error).message); }
    setBusy("");
  }

  async function save() {
    setErr("");
    if (!/^[a-zA-Z0-9_.]{3,24}$/.test(username)) {
      setErr("Username: 3–24 letters, numbers, _ or .");
      return;
    }
    setSaving(true);
    const sb = supabaseBrowser();
    const row = { full_name: fullName.trim().slice(0, 80), username, target_exam: target, avatar_url: avatar };
    const { error } = await sb.from("profiles").update(row).eq("id", me.id);
    if (error) {
      setSaving(false);
      setErr(error.code === "23505" ? "That username is taken." : error.message);
      return;
    }
    const clean: Prefs = {
      ...prefs,
      school: prefs.school.slice(0, 120),
      mentor_bio: prefs.mentor_bio.slice(0, 500),
      target_rank: prefs.target_rank.slice(0, 40),
      daily_tests: Math.max(0, Math.min(50, Number(prefs.daily_tests) || 0)),
      daily_hours: Math.max(0, Math.min(24, Number(prefs.daily_hours) || 0)),
    };
    const { error: e2 } = await sb.from("profile_preferences").upsert({ user_id: me.id, prefs: clean });
    setSaving(false);
    if (e2) { setErr(e2.message); return; }
    onSaved({ ...me, ...row });
  }

  const initial = (fullName || username || "?").trim().charAt(0).toUpperCase();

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
            <div className="mphoto-row">
              <div className="mphoto">
                {avatar
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={avatar} alt="" referrerPolicy="no-referrer" />
                  : initial}
              </div>
              <button className="mbtn" onClick={() => photoRef.current?.click()} disabled={busy === "photo"}>
                {busy === "photo" ? "Uploading…" : "Change Photo"}
              </button>
              <input ref={photoRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
            </div>
            <div className="mgrid">
              <div><div className="mlbl">Full Name</div><input className="minput" value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
              <div><div className="mlbl">Username</div><input className="minput" value={username} onChange={(e) => setUsername(e.target.value.trim())} /></div>
              <div>
                <div className="mlbl">Target Exam</div>
                <select className="minput" value={target} onChange={(e) => setTarget(e.target.value)}>
                  <option>JEE Advanced 2027</option><option>JEE Main 2027</option><option>JEE Main 2026</option>
                  <option>JEE Advanced 2026</option><option>JEE Advanced 2028</option><option>JEE Main 2028</option>
                </select>
              </div>
              <div><div className="mlbl">School / Coaching</div><input className="minput" placeholder="e.g. Allen Kota" value={prefs.school} onChange={(e) => set("school", e.target.value)} /></div>
            </div>
          </div>

          <div className="msec msec-green">
            <div className="msec-t">📲 WhatsApp / YPT Screenshot</div>
            <div className="mnote">Upload your YPT/Pariksha rank screenshot or WhatsApp score share for badge verification.</div>
            <div className="mdrop" onClick={() => proofRef.current?.click()}>
              <i className="ti ti-upload" />
              <div className="mdrop-t">{busy === "proof" ? "Uploading…" : proofName ? `Uploaded: ${proofName}` : "Tap to upload screenshot"}</div>
              <div className="mdrop-s">PNG, JPG · max 5MB</div>
            </div>
            <input ref={proofRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => onProof(e.target.files?.[0])} />
          </div>

          <div className="msec msec-purple">
            <div className="msec-t">🎓 Mentorship Preferences</div>
            <div className="mgrid">
              <div>
                <div className="mlbl">I want to be</div>
                <select className="minput" value={prefs.mentor_role} onChange={(e) => set("mentor_role", e.target.value)}>
                  <option>A Mentee</option><option>A Mentor</option><option>Both</option>
                </select>
              </div>
              <div>
                <div className="mlbl">Preferred Subject</div>
                <select className="minput" value={prefs.mentor_subject} onChange={(e) => set("mentor_subject", e.target.value)}>
                  <option>All Subjects</option><option>Physics</option><option>Chemistry</option><option>Maths</option>
                </select>
              </div>
            </div>
            <div style={{ marginTop: 10 }}>
              <div className="mlbl">Short bio for mentors</div>
              <textarea className="minput mtext" placeholder="e.g. Weak in Organic Chemistry, need help with reaction mechanisms..." value={prefs.mentor_bio} onChange={(e) => set("mentor_bio", e.target.value)} />
            </div>
          </div>

          <div className="msec msec-amber">
            <div className="msec-t">🎯 Study Goals</div>
            <div className="mgrid">
              <div><div className="mlbl">Daily Target (Tests)</div><input type="number" min={0} max={50} className="minput" value={prefs.daily_tests} onChange={(e) => set("daily_tests", Number(e.target.value))} /></div>
              <div><div className="mlbl">Daily Study Hours</div><input type="number" min={0} max={24} className="minput" value={prefs.daily_hours} onChange={(e) => set("daily_hours", Number(e.target.value))} /></div>
              <div><div className="mlbl">Target Rank</div><input className="minput" placeholder="e.g. Top 500" value={prefs.target_rank} onChange={(e) => set("target_rank", e.target.value)} /></div>
              <div>
                <div className="mlbl">Weak Subject</div>
                <select className="minput" value={prefs.weak_subject} onChange={(e) => set("weak_subject", e.target.value)}>
                  <option>Chemistry</option><option>Physics</option><option>Maths</option>
                </select>
              </div>
            </div>
          </div>

          <div className="msec">
            <div className="msec-t">🔔 Notification Preferences</div>
            <div className="mchecks">
              {([
                ["daily", "Daily Challenge Reminder"],
                ["mock", "Mock Test Alerts"],
                ["forum", "Discussion Forum Replies"],
                ["mentor", "Mentor Messages"],
                ["streak", "Streak Break Warning"],
              ] as const).map(([k, label]) => (
                <label key={k} className="mcheck"><span>{label}</span>
                  <input type="checkbox" checked={prefs.notify[k]} onChange={(e) => setNotify(k, e.target.checked)} />
                </label>
              ))}
            </div>
          </div>

          <div className="msec">
            <div className="msec-t msec-t-gray">🔒 Privacy &amp; Social</div>
            <div className="mgrid">
              <div>
                <div className="mlbl">Profile Visibility</div>
                <select className="minput" value={prefs.profile_visibility} onChange={(e) => set("profile_visibility", e.target.value)}>
                  <option>Public</option><option>Friends Only</option><option>Private</option>
                </select>
              </div>
              <div>
                <div className="mlbl">Score Visibility</div>
                <select className="minput" value={prefs.score_visibility} onChange={(e) => set("score_visibility", e.target.value)}>
                  <option>Everyone</option><option>Friends Only</option><option>Only Me</option>
                </select>
              </div>
            </div>
          </div>

          {err && <div className="err">{err}</div>}
          <button className="launch" onClick={save} disabled={saving || busy !== ""}>
            <i className="ti ti-device-floppy" /> {saving ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </div>
    </div>
  );
}
