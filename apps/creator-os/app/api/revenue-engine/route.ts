import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { inngest } from "../../../lib/inngest/client";
import { REVENUE_ENGINE_TASKS } from "../../../lib/revenue-engine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REVENUE_AUTOMATION_NAME = "Revenue Engine · Launch workflow";

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Server-side Supabase service credentials are not configured.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

async function createLaunchPackDirect(input: { workspaceId: string; automationId: string; userId: string; requestId: string }) {
  const db = adminClient();
  const { data: workspace, error: workspaceError } = await db.from("workspaces")
    .select("id,owner_id").eq("id", input.workspaceId).single();
  if (workspaceError) throw workspaceError;
  if (workspace.owner_id !== input.userId) throw new Error("Revenue workflow workspace owner verification failed.");

  const { data: run, error: runError } = await db.from("automation_runs").insert({
    automation_id: input.automationId,
    workspace_id: input.workspaceId,
    status: "running",
    logs: [{ ts: new Date().toISOString(), msg: "Revenue launch pack started. External actions are disabled." }],
  }).select("id").single();
  if (runError) throw runError;

  try {
    const now = new Date().toISOString();
    const rows = REVENUE_ENGINE_TASKS.map((task) => ({
      id: crypto.randomUUID(),
      workspace_id: input.workspaceId,
      app_key: "business",
      record_type: "business",
      title: "Revenue launch · " + task.title,
      created_by: input.userId,
      journey_stage: task.stage <= 2 ? 3 : task.stage <= 5 ? 6 : task.stage <= 8 ? 7 : task.stage <= 9 ? 9 : 10,
      data: {
        module: "business",
        detail: task.detail,
        status: "Planned",
        createdAt: now,
        source: "revenue_engine",
        stage: task.stage,
        approvalRequired: task.approvalRequired,
      },
    }));
    const { error: recordsError } = await db.from("app_records").insert(rows);
    if (recordsError) throw recordsError;
    const createdTasks = rows.map((row) => ({
      id: row.id, title: row.title, detail: row.data.detail,
      status: "Planned", approvalRequired: row.data.approvalRequired,
    }));
    const { error: finishError } = await db.from("automation_runs").update({
      status: "succeeded",
      logs: [{ ts: new Date().toISOString(), msg: "Launch checklist created. This is an internal plan, not a completed sale or external campaign.", requestId: input.requestId, taskCount: createdTasks.length, tasks: createdTasks }],
      finished_at: new Date().toISOString(),
    }).eq("id", run.id).eq("workspace_id", input.workspaceId);
    if (finishError) throw finishError;
    return { runId: run.id, tasksCreated: createdTasks.length };
  } catch (error) {
    await db.from("automation_runs").update({
      status: "failed",
      error_message: error instanceof Error ? error.message.slice(0, 2000) : "Unknown revenue workflow error",
      finished_at: new Date().toISOString(),
    }).eq("id", run.id).eq("workspace_id", input.workspaceId);
    throw error;
  }
}


async function getOwnerWorkspace(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>, userId: string) {
  const { data, error } = await supabase.from("workspaces").select("id")
    .eq("owner_id", userId).order("created_at", { ascending: true }).limit(1).maybeSingle();
  if (error) throw error;
  return data;
}

export async function GET() {
  try {
    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to use the Revenue Engine." }, { status: 401 });
    const workspace = await getOwnerWorkspace(supabase, user.id);
    if (!workspace) return NextResponse.json({ runs: [] });
    const { data: automation, error: automationError } = await supabase.from("automation_definitions")
      .select("id").eq("workspace_id", workspace.id).eq("name", REVENUE_AUTOMATION_NAME).maybeSingle();
    if (automationError) throw automationError;
    if (!automation) return NextResponse.json({ runs: [] });
    const { data: runs, error } = await supabase.from("automation_runs")
      .select("id,status,logs,error_message,started_at,finished_at")
      .eq("workspace_id", workspace.id).eq("automation_id", automation.id)
      .order("started_at", { ascending: false }).limit(5);
    if (error) throw error;
    return NextResponse.json({ runs: runs ?? [] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Revenue Engine status unavailable." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    if (body?.confirm !== true) return NextResponse.json({ error: "Confirm the launch action to continue." }, { status: 400 });

    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ error: "Sign in to launch the Revenue Engine." }, { status: 401 });
    const workspace = await getOwnerWorkspace(supabase, user.id);
    if (!workspace) return NextResponse.json({ error: "Your cloud workspace is not ready. Sign in and allow workspace sync to finish, then retry." }, { status: 409 });

    const { data: existing, error: lookupError } = await supabase.from("automation_definitions")
      .select("id").eq("workspace_id", workspace.id).eq("name", REVENUE_AUTOMATION_NAME).maybeSingle();
    if (lookupError) throw lookupError;
    let automationId = existing?.id;
    if (!automationId) {
      const created = await supabase.from("automation_definitions").insert({
        workspace_id: workspace.id,
        name: REVENUE_AUTOMATION_NAME,
        trigger_type: "manual",
        trigger_config: { source: "revenue_engine", version: 1 },
        steps: [],
        is_active: true,
      }).select("id").single();
      if (created.error) throw created.error;
      automationId = created.data.id;
    }

    const requestId = crypto.randomUUID();
    const payload = { requestId, workspaceId: workspace.id, automationId, userId: user.id };
    if (process.env.INNGEST_EVENT_KEY && process.env.INNGEST_SIGNING_KEY) {
      await inngest.send({ id: requestId, name: "orchestrator/revenue-engine.launch", data: payload });
      return NextResponse.json({ accepted: true, mode: "background", requestId, message: "Revenue launch workflow queued. No external messages or payments were sent." }, { status: 202, headers: { "Cache-Control": "no-store" } });
    }

    const result = await createLaunchPackDirect(payload);
    return NextResponse.json({ accepted: true, mode: "direct", requestId, runId: result.runId, tasksCreated: result.tasksCreated, message: "Revenue launch checklist created. Background scheduling is not configured; no external messages or payments were sent." }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Revenue Engine could not be started." }, { status: 500 });
  }
}
