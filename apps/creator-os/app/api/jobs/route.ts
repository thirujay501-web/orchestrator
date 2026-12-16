import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
export const runtime = "nodejs";
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });
async function getUserClient(request: NextRequest): Promise<{ client?: ReturnType<typeof createClient>; user?: import("@supabase/supabase-js").User; error?: string }> {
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
  const { client, user, error } = await getUserClient(request);
  if (error || !client || !user) return fail(error || "Unauthorized", 401);
  let body: { app_key?: string; job_type?: string; payload?: Record<string, unknown>; run_at?: string };
  try { body = await request.json(); } catch { return fail("Invalid JSON body.", 400); }
  if (!body.app_key || !["creator","business","factory","wealth","property"].includes(body.app_key)) return fail("Invalid app_key.", 400);
  if (body.job_type !== "ai_task") return fail("Supported job_type: ai_task.", 400);
  const prompt = body.payload?.prompt;
  if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 5000) return fail("payload.prompt is required (maximum 5,000 characters).", 400);
  const runAt = body.run_at ? new Date(body.run_at) : new Date();
  if (Number.isNaN(runAt.getTime()) || runAt.getTime() < Date.now() - 60000) return fail("run_at must be a valid future time.", 400);
  const { data: workspace, error: workspaceError } = await client.from("workspaces").select("id").eq("owner_id", user.id).limit(1).single();
  if (workspaceError || !workspace) return fail("Create or sign in to your cloud workspace first.", 400);
  const { data, error: insertError } = await client.from("automation_jobs").insert({ workspace_id: workspace.id, app_key: body.app_key, job_type: body.job_type, payload: { prompt: prompt.trim() }, run_at: runAt.toISOString(), created_by: user.id }).select("id,app_key,job_type,payload,status,run_at,created_at").single();
  if (insertError) return fail(insertError.message, 400);
  return NextResponse.json({ job: data }, { status: 201 });
}
