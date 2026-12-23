"use client";

import { useEffect, useRef, useState } from "react";
import { Bell, Camera, GraduationCap, Lock, Target, Upload, UserRound } from "lucide-react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useSession } from "@/hooks/useSession";
import { fmt, tierOf, useOverview } from "@/components/jg/lib";

type Prefs = {
  school: string; mentor_role: string; mentor_subject: string; mentor_bio: string;
  daily_tests: number; daily_hours: number; target_rank: string; weak_subject: string;
  notify: { daily: boolean; mock: boolean; forum: boolean; mentor: boolean; streak: boolean };
  profile_visibility: string; score_visibility: string; rank_proof_path: string | null;
};
const DEFAULT_PREFS: Prefs = {
  school: "", mentor_role: "A Mentee", mentor_subject: "All Subjects", mentor_bio: "", daily_tests: 3, daily_hours: 8,
  target_rank: "", weak_subject: "Chemistry", notify: { daily: true, mock: true, forum: true, mentor: false, streak: true },
  profile_visibility: "Public", score_visibility: "Everyone", rank_proof_path: null,
};
const EXAMS = ["JEE Advanced 2027", "JEE Main 2027", "JEE Advanced 2028", "JEE Main 2028", "JEE Advanced 2026", "JEE Main 2026"];
const MAX_UPLOAD = 5 * 1024 * 1024;

export default function ProfilePage() {
  const { user, loading } = useSession();
  const { data: ov } = useOverview();
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [target, setTarget] = useState(EXAMS[0]);
  const [avatar, setAvatar] = useState<string | null>(null);
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  const [prefsReady, setPrefsReady] = useState<boolean | null>(null);
  const [proofName, setProofName] = useState("");
  const [busy, setBusy] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const photoRef = useRef<HTMLInputElement>(null);
  const proofRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!user) return;
    const sb = supabaseBrowser();
    sb.from("profiles").select("username, full_name, avatar_url, target_exam").eq("id", user.id).maybeSingle().then(({ data }) => {
      if (!data) return;
      setFullName(data.full_name ?? ""); setUsername(data.username ?? "");
      setTarget(data.target_exam || EXAMS[0]); setAvatar(data.avatar_url);
    });
    sb.from("profile_preferences").select("prefs").eq("user_id", user.id).maybeSingle().then(({ data, error }) => {
      if (error) { setPrefsReady(false); return; }
      setPrefsReady(true);
      if (data?.prefs) {
        const p = data.prefs as Partial<Prefs>;
        setPrefs({ ...DEFAULT_PREFS, ...p, notify: { ...DEFAULT_PREFS.notify, ...(p.notify ?? {}) } });
        if (p.rank_proof_path) setProofName(p.rank_proof_path.split("/").pop() ?? "");
      }
    });
  }, [user]);

  const set = <K extends keyof Prefs>(k: K, v: Prefs[K]) => setPrefs((p) => ({ ...p, [k]: v }));

  async function upload(bucket: "avatars" | "rank-proofs", file: File) {
    if (!/^image\/(png|jpe?g)$/.test(file.type)) throw new Error("Choose a PNG or JPG image.");
    if (file.size > MAX_UPLOAD) throw new Error("That image is over 5 MB.");
    const path = `${user!.id}/${Date.now()}.${file.type === "image/png" ? "png" : "jpg"}`;
    const { error } = await supabaseBrowser().storage.from(bucket).upload(path, file, { contentType: file.type });
    if (error) throw new Error("Uploads are not available yet. Try again later.");
    return path;
  }

  async function onPhoto(file?: File) {
    if (!file) return;
    setMsg(null); setBusy("photo");
    try {
      const path = await upload("avatars", file);
      setAvatar(supabaseBrowser().storage.from("avatars").getPublicUrl(path).data.publicUrl);
      setMsg({ ok: true, text: "Photo uploaded. Save changes to keep it." });
    } catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy("");
  }

  async function onProof(file?: File) {
    if (!file) return;
    setMsg(null); setBusy("proof");
    try { set("rank_proof_path", await upload("rank-proofs", file)); setProofName(file.name); }
    catch (e) { setMsg({ ok: false, text: (e as Error).message }); }
    setBusy("");
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!/^[a-zA-Z0-9_.]{3,24}$/.test(username)) { setMsg({ ok: false, text: "Username needs 3 to 24 letters, digits, dots or underscores." }); return; }
    setSaving(true);
    const sb = supabaseBrowser();
    const { error } = await sb.from("profiles").update({ full_name: fullName.trim().slice(0, 80), username, target_exam: target, avatar_url: avatar }).eq("id", user!.id);
    if (error) { setSaving(false); setMsg({ ok: false, text: error.code === "23505" ? "That username is taken." : error.message }); return; }
    if (prefsReady) {
      const clean = { ...prefs, school: prefs.school.slice(0, 120), mentor_bio: prefs.mentor_bio.slice(0, 500), target_rank: prefs.target_rank.slice(0, 40),
        daily_tests: Math.max(0, Math.min(50, Number(prefs.daily_tests) || 0)), daily_hours: Math.max(0, Math.min(24, Number(prefs.daily_hours) || 0)) };
      const { error: e2 } = await sb.from("profile_preferences").upsert({ user_id: user!.id, prefs: clean });
      if (e2) { setSaving(false); setMsg({ ok: false, text: e2.message }); return; }
    }
    setSaving(false);
    setMsg({ ok: true, text: "Changes saved." });
  }

  if (loading || !user) return <div className="jg-skel" style={{ height: 420, marginTop: 18 }} />;
  const t = ov ? tierOf(ov.rating) : null;
  const initial = (fullName || username || "?").charAt(0).toUpperCase();

  return (
    <form onSubmit={save}>
      <div className="jg-hero" style={{ marginTop: 14, display: "flex", gap: 22, alignItems: "center", flexWrap: "wrap" }}>
        <div style={{ position: "relative" }}>
          <span className="jg-avatar" style={{ width: 92, height: 92, fontSize: 36, border: "4px solid #fff", boxShadow: "0 0 0 1px var(--line)" }}>
            {avatar
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={avatar} alt="" referrerPolicy="no-referrer" />
              : initial}
          </span>
          {prefsReady && (
            <button type="button" className="jg-x" style={{ position: "absolute", right: -4, bottom: -4, background: "var(--ink)", color: "#fff", borderRadius: "50%" }}
              onClick={() => photoRef.current?.click()} aria-label="Change photo" disabled={busy === "photo"}><Camera size={15} /></button>
          )}
          <input ref={photoRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => onPhoto(e.target.files?.[0])} />
        </div>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1 className="jg-h1">{fullName || username || "Your profile"}</h1>
          <div className="jg-sub">@{username}{user.email ? ` · ${user.email}` : ""} · {target} aspirant</div>
        </div>
        {ov && t && (
          <div className="jg-hero-facts">
            <div><div className="jg-fact-v" style={{ color: t.tier.color }}>{ov.rating}</div><div className="jg-fact-l">{t.tier.name}</div></div>
            <div><div className="jg-fact-v">#{fmt(ov.rank)}</div><div className="jg-fact-l">global rank</div></div>
            <div><div className="jg-fact-v">{fmt(ov.tests)}</div><div className="jg-fact-l">drills</div></div>
            <div><div className="jg-fact-v">{ov.streak}</div><div className="jg-fact-l">day streak</div></div>
          </div>
        )}
      </div>

      <div className="jg-dash-a">
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <section className="jg-panel jg-panel-pad">
            <h2 className="jg-h2" style={{ display: "flex", gap: 8, alignItems: "center" }}><UserRound size={18} /> Basic info</h2>
            <div className="jg-form-grid" style={{ marginTop: 16 }}>
              <div><label className="jg-label" htmlFor="pf-name">Full name</label><input id="pf-name" className="jg-input" value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
              <div><label className="jg-label" htmlFor="pf-user">Username</label><input id="pf-user" className="jg-input" value={username} onChange={(e) => setUsername(e.target.value.trim())} /><div className="jg-hint">Shown on leaderboards.</div></div>
              <div><label className="jg-label" htmlFor="pf-exam">Target exam</label>
                <select id="pf-exam" className="jg-input" value={target} onChange={(e) => setTarget(e.target.value)}>{EXAMS.map((x) => <option key={x}>{x}</option>)}</select></div>
              {prefsReady && <div><label className="jg-label" htmlFor="pf-school">School or coaching</label><input id="pf-school" className="jg-input" placeholder="e.g. Allen Kota" value={prefs.school} onChange={(e) => set("school", e.target.value)} /></div>}
            </div>
          </section>

          {prefsReady && (
            <>
              <section className="jg-panel jg-panel-pad">
                <h2 className="jg-h2" style={{ display: "flex", gap: 8, alignItems: "center" }}><Target size={18} /> Study goals</h2>
                <div className="jg-form-grid" style={{ marginTop: 16 }}>
                  <div><label className="jg-label" htmlFor="pf-dt">Drills per day</label><input id="pf-dt" type="number" min={0} max={50} className="jg-input" value={prefs.daily_tests} onChange={(e) => set("daily_tests", Number(e.target.value))} /></div>
                  <div><label className="jg-label" htmlFor="pf-dh">Study hours per day</label><input id="pf-dh" type="number" min={0} max={24} className="jg-input" value={prefs.daily_hours} onChange={(e) => set("daily_hours", Number(e.target.value))} /></div>
                  <div><label className="jg-label" htmlFor="pf-rank">Target rank</label><input id="pf-rank" className="jg-input" placeholder="e.g. Top 500" value={prefs.target_rank} onChange={(e) => set("target_rank", e.target.value)} /></div>
                  <div><label className="jg-label" htmlFor="pf-weak">Weakest subject</label>
                    <select id="pf-weak" className="jg-input" value={prefs.weak_subject} onChange={(e) => set("weak_subject", e.target.value)}><option>Chemistry</option><option>Physics</option><option>Maths</option></select></div>
                </div>
              </section>

              <section className="jg-panel jg-panel-pad">
                <h2 className="jg-h2" style={{ display: "flex", gap: 8, alignItems: "center" }}><GraduationCap size={18} /> Mentorship</h2>
                <div className="jg-form-grid" style={{ marginTop: 16 }}>
                  <div><label className="jg-label" htmlFor="pf-role">I want to be</label>
                    <select id="pf-role" className="jg-input" value={prefs.mentor_role} onChange={(e) => set("mentor_role", e.target.value)}><option>A Mentee</option><option>A Mentor</option><option>Both</option></select></div>
                  <div><label className="jg-label" htmlFor="pf-ms">Preferred subject</label>
                    <select id="pf-ms" className="jg-input" value={prefs.mentor_subject} onChange={(e) => set("mentor_subject", e.target.value)}><option>All Subjects</option><option>Physics</option><option>Chemistry</option><option>Maths</option></select></div>
                </div>
                <div style={{ marginTop: 12 }}><label className="jg-label" htmlFor="pf-bio">Short bio for mentors</label>
                  <textarea id="pf-bio" className="jg-input" rows={3} placeholder="e.g. Weak in organic chemistry, need help with reaction mechanisms" value={prefs.mentor_bio} onChange={(e) => set("mentor_bio", e.target.value)} /></div>
              </section>
            </>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          {prefsReady && (
            <>
              <section className="jg-panel jg-panel-pad">
                <h2 className="jg-h2" style={{ display: "flex", gap: 8, alignItems: "center" }}><Upload size={18} /> Rank screenshot</h2>
                <div className="jg-h2-sub" style={{ marginBottom: 12 }}>Your YPT or Pariksha rank, or a WhatsApp score share, for badge verification. Only you and admins can see it.</div>
                <div className="jg-drop" onClick={() => proofRef.current?.click()} role="button" tabIndex={0}>
                  <Upload size={20} /><div style={{ fontWeight: 600, marginTop: 6 }}>{busy === "proof" ? "Uploading…" : proofName ? `Uploaded: ${proofName}` : "Upload a screenshot"}</div>
                  <div style={{ fontSize: 12, color: "var(--ink-3)" }}>PNG or JPG, up to 5 MB</div>
                </div>
                <input ref={proofRef} type="file" accept="image/png,image/jpeg" hidden onChange={(e) => onProof(e.target.files?.[0])} />
              </section>

              <section className="jg-panel jg-panel-pad">
                <h2 className="jg-h2" style={{ display: "flex", gap: 8, alignItems: "center" }}><Bell size={18} /> Notifications</h2>
                <div style={{ marginTop: 10 }}>
                  {([["daily", "Daily challenge reminder"], ["mock", "Mock test alerts"], ["forum", "Discussion replies"], ["mentor", "Mentor messages"], ["streak", "Streak about to break"]] as const).map(([k, label]) => (
                    <div key={k} className="jg-toggle-row"><span>{label}</span>
                      <button type="button" role="switch" aria-checked={prefs.notify[k]} aria-label={label} className={`jg-switch${prefs.notify[k] ? " on" : ""}`}
                        onClick={() => set("notify", { ...prefs.notify, [k]: !prefs.notify[k] })} />
                    </div>
                  ))}
                </div>
              </section>

              <section className="jg-panel jg-panel-pad">
                <h2 className="jg-h2" style={{ display: "flex", gap: 8, alignItems: "center" }}><Lock size={18} /> Privacy</h2>
                <div className="jg-form-grid" style={{ marginTop: 16 }}>
                  <div><label className="jg-label" htmlFor="pf-pv">Profile visible to</label>
                    <select id="pf-pv" className="jg-input" value={prefs.profile_visibility} onChange={(e) => set("profile_visibility", e.target.value)}><option>Public</option><option>Friends Only</option><option>Private</option></select></div>
                  <div><label className="jg-label" htmlFor="pf-sv">Scores visible to</label>
                    <select id="pf-sv" className="jg-input" value={prefs.score_visibility} onChange={(e) => set("score_visibility", e.target.value)}><option>Everyone</option><option>Friends Only</option><option>Only Me</option></select></div>
                </div>
              </section>
            </>
          )}

          <section className="jg-panel jg-panel-pad" style={{ position: "sticky", top: 82 }}>
            {msg && <div className={msg.ok ? "jg-ok" : "jg-error"} style={{ marginBottom: 12 }}>{msg.text}</div>}
            <button className="jg-btn jg-btn-primary jg-btn-lg jg-btn-block" disabled={saving || busy !== ""}>{saving ? "Saving…" : "Save changes"}</button>
          </section>
        </div>
      </div>
    </form>
  );
}
