'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/legacy/supabase';

export function useRequireAuth() {
  const router = useRouter();
  const [userId, setUserId] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;

    const check = async () => {
      const { data: { user }, error } = await supabase.auth.getUser();

      if (!active) return;

      if (!user || error) {
        router.push('/');
        return;
      }

      setUserId(user.id);
      setChecking(false);
    };

    check();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!session) {
        router.push('/');
      }
    });

    return () => {
      active = false;
      listener?.subscription?.unsubscribe();
    };
  }, [router]);

  return { userId, checking };
}
