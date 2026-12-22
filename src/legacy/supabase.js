'use client';
// The original screens import `supabase` from here. It is the same secure browser client the
// rest of the app uses: it can only call the RPCs and read the rows that RLS allows.
// The client is created on first use, so importing this file on the server is harmless.
import { supabaseBrowser } from '@/lib/supabase/client';

export const supabase = new Proxy(
  {},
  {
    get(_target, key) {
      const client = supabaseBrowser();
      const value = client[key];
      return typeof value === 'function' ? value.bind(client) : value;
    },
  },
);
