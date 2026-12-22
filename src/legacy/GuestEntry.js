'use client';

// Opens the site without a login screen: every visitor gets a private guest account
// (Supabase anonymous sign-in), so their attempts and analysis still belong to them.
// If guest sign-in is switched off in Supabase, the original login page is shown instead.
import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { supabase } from '@/legacy/supabase';
import { safeNext } from '@/lib/safeNext';
import AuthPage from '@/legacy/AuthPage';

export default function GuestEntry() {
  const router = useRouter();
  const params = useSearchParams();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (params.get('login') === '1') {
      setFailed(true);
      return;
    }
    const next = safeNext(params.get('next')) === '/dashboard' ? '/dashboard/ai-prep' : safeNext(params.get('next'));
    const target = next && next !== '/' ? next : '/dashboard/ai-prep';

    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        router.replace(target);
        return;
      }
      const { error } = await supabase.auth.signInAnonymously({
        options: { data: { username: 'guest', full_name: 'Guest' } }
      });
      if (error) {
        console.error('Guest sign-in failed:', error);
        setFailed(true);
        return;
      }
      router.replace(target);
    })();
  }, [params, router]);

  if (failed) return <AuthPage />;

  return (
    <div className="h-screen flex items-center justify-center bg-[#060818]">
      <div className="text-center">
        <div className="w-16 h-16 border-4 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
        <p className="text-slate-400 font-medium">Opening JEEGPT...</p>
      </div>
    </div>
  );
}
