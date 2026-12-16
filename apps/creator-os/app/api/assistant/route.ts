import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const backend = process.env.ORCHESTRATOR_BACKEND_URL?.replace(/\/$/, "");
  if (!url || !key) return fail("Cloud authentication is not configured.", 503);
  if (!backend) return fail("The free Cloudflare AI backend has not been deployed or connected yet.", 503);

  const sessionToken = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!sessionToken) return fail("Sign in to use the assistant.", 401);
  const supabase = createClient(url, key, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${sessionToken}` } },
  });
  const { data: auth, error: authError } = await supabase.auth.getUser(sessionToken);
  if (authError || !auth.user) return fail("Your session is invalid or expired.", 401);

  let body: { messages?: Array<{ role?: string; content?: string }> };
  try { body = await request.json(); } catch { return fail("Invalid request body.", 400); }
  const messages = Array.isArray(body.messages) ? body.messages.slice(-10) : [];
  try {
    const response = await fetch(`${backend}/api/ai`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionToken}` },
      body: JSON.stringify({ messages }),
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    });
    const result = await response.json().catch(() => ({}));
    return NextResponse.json(result, { status: response.status, headers: { "Cache-Control": "no-store" } });
  } catch {
    return fail("The free Cloudflare AI backend could not be reached.", 502);
  }
}
