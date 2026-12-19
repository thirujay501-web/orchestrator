import { NextResponse } from "next/server";
import { authenticateRequest } from "../_lib/auth";
import { getWorkspaceId } from "../valuedge/_lib";
import { getOrCreateRevenueDefinition, runRevenueEngineNow, setRevenueEngineSchedule } from "./_lib";

export const runtime = "nodejs";

export async function GET(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) return NextResponse.json({ error: "Sign in to access Orchestrator automations." }, { status: 401 });
    const workspaceId = await getWorkspaceId(auth);
    const definition = await getOrCreateRevenueDefinition(auth, workspaceId);
    const [jobs, runs] = await Promise.all([
      auth.supabase.from("automation_jobs")
        .select("id,job_type,status,run_at,attempts,last_error,created_at,updated_at")
        .eq("workspace_id", workspaceId).order("created_at", { ascending: false }).limit(20),
      auth.supabase.from("automation_runs")
        .select("id,automation_id,status,logs,error_message,started_at,finished_at")
        .eq("workspace_id", workspaceId).order("started_at", { ascending: false }).limit(12),
    ]);
    if (jobs.error || runs.error) throw new Error("Could not load automation history.");
    return NextResponse.json({ definition, jobs: jobs.data || [], runs: runs.data || [] });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Automation dashboard failed." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateRequest(request);
    if (!auth) return NextResponse.json({ error: "Sign in to run Orchestrator automations." }, { status: 401 });
    const body = await request.json().catch(() => ({})) as { action?: string; enabled?: boolean };
    const workspaceId = await getWorkspaceId(auth);
    if (body.action === "run") {
      const result = await runRevenueEngineNow(auth, workspaceId);
      return NextResponse.json({ result });
    }
    if (body.action === "schedule") {
      const definition = await setRevenueEngineSchedule(auth, workspaceId, body.enabled === true);
      return NextResponse.json({ definition });
    }
    return NextResponse.json({ error: "Unsupported automation action." }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Automation request failed." }, { status: 500 });
  }
}
