import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | undefined;

export function supabaseBrowser(): SupabaseClient {
  if (process.env.NEXT_PUBLIC_DEMO === "1") {
    // Local screen previews only; the flag is never set for the deployed site.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("@/legacy/demoClient").demoClient as SupabaseClient;
  }
  client ??= createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  );
  return client;
}
