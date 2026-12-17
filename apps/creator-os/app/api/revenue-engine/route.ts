import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { inngest } from "../../../lib/inngest/client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REVENUE_AUTOMATION_NAME = "Revenue Engine · Launch workflow";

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
    if (!process.env.INNGEST_EVENT_KEY) return NextResponse.json({ error: "Background automation is not connected yet. Configure INNGEST_EVENT_KEY and register the Inngest endpoint before launching." }, { status: 503 });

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
    await inngest.send({
      id: requestId,
      name: "orchestrator/revenue-engine.launch",
      data: { requestId, workspaceId: workspace.id, automationId, userId: user.id },
    });
    return NextResponse.json({ accepted: true, requestId, message: "Revenue launch workflow queued. No external messages or payments were sent." }, { status: 202, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Revenue Engine could not be started." }, { status: 500 });
  }
}
