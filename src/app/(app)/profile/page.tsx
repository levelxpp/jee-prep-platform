"use client";

import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useSession } from "@/hooks/useSession";
import { PageTitle, Spinner } from "@/components/ui";

export default function ProfilePage() {
  const { user, profile, loading } = useSession();
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username);
      setFullName(profile.full_name);
    }
  }, [profile]);

  if (loading || !user) return <Spinner />;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!/^[a-zA-Z0-9_.]{3,24}$/.test(username)) return setMsg({ ok: false, text: "Username: 3 to 24 letters, digits, dots or underscores." });
    const { error } = await supabaseBrowser().from("profiles").update({ username, full_name: fullName.trim().slice(0, 80) }).eq("id", user!.id);
    if (error) setMsg({ ok: false, text: error.code === "23505" ? "That username is taken." : error.message });
    else setMsg({ ok: true, text: "Saved." });
  }

  return (
    <div className="max-w-lg">
      <PageTitle title="Profile" subtitle={user.email ?? ""} />
      <form onSubmit={save} className="card space-y-4 p-6">
        <div><label className="label">Full name</label><input className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} /></div>
        <div><label className="label">Username (public on leaderboards)</label><input className="input" value={username} onChange={(e) => setUsername(e.target.value.trim())} /></div>
        {msg && <p className={`text-sm ${msg.ok ? "text-green-300" : "text-red-300"}`}>{msg.text}</p>}
        <button className="btn btn-primary">Save</button>
      </form>
    </div>
  );
}
