import { serve } from "inngest/next";
import { createClient } from "@supabase/supabase-js";
import { inngest } from "../../../lib/inngest/client";

export const runtime = "nodejs";

type WorkflowStep = { action?: string; status?: string; message?: string };

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Server-side Supabase service credentials are not configured.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

const runWorkspaceAutomation = inngest.createFunction(
  {
    id: "run-workspace-automation",
    retries: 3,
    triggers: { event: "orchestrator/record.created" },
  },
  async ({ event, step }) => {
    const { workspaceId, recordId, automationId } = event.data as {
      workspaceId: string; recordId: string; automationId: string;
    };
    const db = adminClient();

    const automation = await step.run("load-active-automation", async () => {
      const { data, error } = await db.from("automation_definitions")
        .select("id,workspace_id,name,steps,is_active")
        .eq("id", automationId).eq("workspace_id", workspaceId).eq("is_active", true).single();
      if (error) throw error;
      return data;
    });

    const run = await step.run("log-run-start", async () => {
      const { data, error } = await db.from("automation_runs").insert({
        automation_id: automation.id,
        workspace_id: workspaceId,
        status: "running",
        logs: [{ ts: new Date().toISOString(), msg: `Triggered by record ${recordId}` }],
      }).select("id").single();
      if (error) throw error;
      return data;
    });

    try {
      const steps = Array.isArray(automation.steps) ? automation.steps as WorkflowStep[] : [];
      for (let index = 0; index < steps.length; index++) {
        const item = steps[index];
        await step.run(`workflow-step-${index + 1}`, async () => {
          if (item.action === "set_record_status" && typeof item.status === "string") {
            const { data: record, error: readError } = await db.from("app_records")
              .select("data").eq("id", recordId).eq("workspace_id", workspaceId).single();
            if (readError) throw readError;
            const nextData = { ...(record.data ?? {}), status: item.status.slice(0, 80) };
            const { error } = await db.from("app_records")
              .update({ data: nextData }).eq("id", recordId).eq("workspace_id", workspaceId);
            if (error) throw error;
            return { action: item.action, status: "completed" };
          }
          if (item.action === "log") return { action: "log", message: String(item.message ?? "").slice(0, 500) };
          throw new Error(`Unsupported automation action at step ${index + 1}`);
        });
      }

      await step.run("log-run-success", async () => {
        const { error } = await db.from("automation_runs")
          .update({ status: "succeeded", finished_at: new Date().toISOString() })
          .eq("id", run.id).eq("workspace_id", workspaceId);
        if (error) throw error;
      });
      return { runId: run.id, status: "succeeded" };
    } catch (error) {
      await step.run("log-run-failure", async () => {
        await db.from("automation_runs").update({
          status: "failed",
          error_message: error instanceof Error ? error.message.slice(0, 2000) : "Unknown automation error",
          finished_at: new Date().toISOString(),
        }).eq("id", run.id).eq("workspace_id", workspaceId);
      });
      throw error;
    }
  }
);

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [runWorkspaceAutomation],
});
