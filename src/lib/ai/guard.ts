import "server-only";
import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { aiEnabled } from "./gemini";

const DAILY_LIMIT = 20;

// Every AI route: signed-in users only, AI configured, and a per-user daily quota kept in the database.
export async function guardAi() {
  if (!aiEnabled()) {
    return { error: NextResponse.json({ error: "AI features are not configured on this deployment." }, { status: 503 }) };
  }
  const supabase = await supabaseServer();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { error: NextResponse.json({ error: "Please sign in." }, { status: 401 }) };
  const { data: allowed, error } = await supabase.rpc("consume_ai_quota", { p_daily_limit: DAILY_LIMIT });
  if (error) return { error: NextResponse.json({ error: "Could not check your AI quota." }, { status: 500 }) };
  if (!allowed) {
    return { error: NextResponse.json({ error: `Daily AI limit reached (${DAILY_LIMIT} requests). Try again tomorrow.` }, { status: 429 }) };
  }
  return { supabase };
}
