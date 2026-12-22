"use client";

import Link from "next/link";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabaseBrowser().auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
    });
    setBusy(false);
    if (error) setError(error.message);
    else setSent(true);
  }

  return sent ? (
    <div className="text-center">
      <h1 className="text-2xl font-black">Check your inbox</h1>
      <p className="mt-2 text-sm text-muted">If an account exists for {email}, a reset link is on its way.</p>
    </div>
  ) : (
    <>
      <h1 className="text-2xl font-black">Reset your password</h1>
      <p className="mt-1 text-sm text-muted">We will email you a link to set a new password.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <input type="email" required placeholder="you@example.com" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
        {error && <p className="text-sm text-red-300">{error}</p>}
        <button className="btn btn-primary w-full" disabled={busy}>Send reset link</button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link href="/login" className="text-accent hover:underline">Back to sign in</Link>
      </p>
    </>
  );
}
