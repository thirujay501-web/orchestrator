import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
export const runtime = "nodejs";
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });
async function getUserClient(request: NextRequest): Promise<{ client?: any; user?: import("@supabase/supabase-js").User; error?: string }> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!url || !key || !token) return { error: "Sign in to manage automation jobs." };
  const client = createClient(url, key, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data, error } = await client.auth.getUser(token);
  if (error || !data.user) return { error: "Your session is invalid or expired." };
  return { client, user: data.user };
}
export async function GET(request: NextRequest) {
  const { client, error } = await getUserClient(request);
  if (error || !client) return fail(error || "Unauthorized", 401);
  const { data, error: queryError } = await client.from("automation_jobs").select("id,app_key,job_type,payload,status,run_at,attempts,last_error,created_at").order("created_at", { ascending: false }).limit(50);
  if (queryError) return fail(queryError.message, 400);
  return NextResponse.json({ jobs: data });
}
export async function POST(request: NextRequest) {
  const { error } = await getUserClient(request);
  if (error) return fail(error, 401);
  return fail(
    "Background AI jobs are disabled until a tested worker handler and provider credentials are configured. Use the interactive AI Assistant instead.",
    503
  );
}
