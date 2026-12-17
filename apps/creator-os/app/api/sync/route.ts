import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";
import { inngest } from "../../../lib/inngest/client";

export const runtime = "nodejs";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const APP_KEYS: Record<string, string> = {
  creator: "creator", video: "creator", social: "creator",
  business: "business", turo: "business", airbnb: "property",
  wealth: "wealth", property: "property", factory: "factory",
  automations: "business",
};

type IncomingRecord = {
  id: string;
  module?: string;
  title?: string;
  detail?: string;
  status?: string;
  createdAt?: string;
  journey_stage?: number | null;
  data?: Record<string, unknown>;
};

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: { records?: IncomingRecord[] };
  try { body = await request.json(); }
  catch { return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 }); }

  if (!Array.isArray(body.records)) {
    return NextResponse.json({ error: "records must be an array" }, { status: 400 });
  }
  if (body.records.length > 500) {
    return NextResponse.json({ error: "Maximum 500 records per sync" }, { status: 413 });
  }
  if (body.records.length === 0) return NextResponse.json({ synced: 0, dispatched: 0 });

  const { data: workspace, error: workspaceError } = await supabase
    .from("workspaces").select("id").eq("owner_id", user.id).limit(1).maybeSingle();
  if (workspaceError) return NextResponse.json({ error: workspaceError.message }, { status: 500 });
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

  const rows = [];
  for (const record of body.records) {
    if (!record || typeof record !== "object" || !UUID.test(String(record.id ?? ""))) {
      return NextResponse.json({ error: "Every record must have a valid UUID id" }, { status: 400 });
    }
    const module = typeof record.module === "string" ? record.module.slice(0, 80) : "business";
    const title = typeof record.title === "string" ? record.title.trim().slice(0, 240) : "Untitled record";
    const stage = record.journey_stage ?? null;
    if (stage !== null && (!Number.isInteger(stage) || stage < 1 || stage > 11)) {
      return NextResponse.json({ error: "journey_stage must be between 1 and 11" }, { status: 400 });
    }
    rows.push({
      id: record.id,
      workspace_id: workspace.id,
      app_key: APP_KEYS[module] ?? "business",
      record_type: module,
      title: title || "Untitled record",
      journey_stage: stage,
      data: {
        ...(record.data ?? {}),
        module,
        detail: typeof record.detail === "string" ? record.detail.slice(0, 5000) : "",
        status: typeof record.status === "string" ? record.status.slice(0, 80) : "open",
        createdAt: typeof record.createdAt === "string" ? record.createdAt : new Date().toISOString(),
      },
    });
  }

  const { data: inserted, error } = await supabase
    .from("app_records")
    .upsert(rows, { onConflict: "id" })
    .select("id");
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  // Dispatch with deterministic event IDs so a retried sync can safely re-send the same event.
  let dispatched = 0;
  let dispatchFailed = false;
  if (inserted?.length && process.env.INNGEST_EVENT_KEY) {
    const { data: automations } = await supabase
      .from("automation_definitions")
      .select("id")
      .eq("workspace_id", workspace.id)
      .eq("trigger_type", "event")
      .eq("is_active", true)
      .contains("trigger_config", { event: "record.created" });

    if (automations?.length) {
      const events = inserted.flatMap((record) => automations.map((automation) => ({
        id: `${record.id}:${automation.id}`,
        name: "orchestrator/record.created" as const,
        data: { workspaceId: workspace.id, recordId: record.id, automationId: automation.id },
      })));
      try {
        await inngest.send(events);
        dispatched = events.length;
      } catch {
        dispatchFailed = true;
      }
    }
  }

  return NextResponse.json({
    synced: rows.length,
    inserted: inserted?.length ?? 0,
    dispatched,
    automationDispatch: !process.env.INNGEST_EVENT_KEY ? "not_configured" : dispatchFailed ? "delivery_failed_retry_sync" : "enabled",
  });
}
