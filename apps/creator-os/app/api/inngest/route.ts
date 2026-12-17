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


const launchRevenueEngine = inngest.createFunction(
  { id: "launch-revenue-engine", retries: 2, triggers: { event: "orchestrator/revenue-engine.launch" } },
  async ({ event, step }) => {
    const { workspaceId, automationId, userId, requestId } = event.data as {
      workspaceId: string; automationId: string; userId: string; requestId: string;
    };
    const db = adminClient();
    const workspace = await step.run("verify-revenue-workspace-owner", async () => {
      const { data, error } = await db.from("workspaces").select("id,owner_id").eq("id", workspaceId).single();
      if (error) throw error;
      if (data.owner_id !== userId) throw new Error("Revenue workflow workspace owner verification failed.");
      return data;
    });
    const run = await step.run("create-revenue-engine-run", async () => {
      const { data, error } = await db.from("automation_runs").insert({
        automation_id: automationId, workspace_id: workspace.id, status: "running",
        logs: [{ ts: new Date().toISOString(), msg: "Revenue launch pack started. External actions are disabled." }],
      }).select("id").single();
      if (error) throw error;
      return data;
    });
    try {
      const tasks = [
        { stage: 1, title: "Choose the first ideal customer profile", detail: "Start with one Ontario small-business segment. Define industry, size, buyer role, urgent problem and exclusion criteria. Validate this choice with real customer conversations.", approvalRequired: false },
        { stage: 2, title: "Validate demand before scaling", detail: "Interview at least 10 target buyers, record repeated pain points and alternatives, and seek pilot commitments. Research signals are hypotheses, not proof of willingness to pay.", approvalRequired: false },
        { stage: 3, title: "Package and price the offer", detail: "Define SaaS plans, implementation scope, support level, CAD pricing, delivery cost and target contribution margin. Review tax treatment with an accountant.", approvalRequired: true },
        { stage: 4, title: "Prepare the sales landing page and demo", detail: "Explain the customer problem, product outcomes, limitations, onboarding steps and a truthful demonstration. Do not publish unverified performance or revenue claims.", approvalRequired: true },
        { stage: 5, title: "Configure Stripe products and checkout", detail: "Create approved CAD products and prices, configure hosted checkout and customer portal, verify signed webhooks, and test refunds and failed payments in test mode before live payments.", approvalRequired: true },
        { stage: 6, title: "Set up the CRM pipeline", detail: "Track prospect source, fit, consent basis, stage, next action, owner, expected value and outcome. Deduplicate records and restrict customer-data access.", approvalRequired: false },
        { stage: 7, title: "Build a verified prospect list", detail: "Use lawful, relevant business sources and record source, collection date and contact permissions. Do not scrape personal contact details or assume a public email grants marketing consent.", approvalRequired: true },
        { stage: 8, title: "Draft compliant sales outreach", detail: "Prepare personalized messages for human review. Verify CASL consent or a valid exception, identify the sender, include a working unsubscribe mechanism and suppress opt-outs before any send.", approvalRequired: true },
        { stage: 9, title: "Create customer onboarding and fulfilment", detail: "Prepare post-payment onboarding, workspace provisioning, welcome instructions, support ownership, service milestones and cancellation/refund escalation.", approvalRequired: false },
        { stage: 10, title: "Measure real profit and retention", detail: "Reconcile payments, refunds, chargebacks, direct costs, payroll, software, taxes and overhead. Track contribution margin, net profit, MRR, churn, CAC, LTV and cash runway.", approvalRequired: false },
        { stage: 11, title: "Run a weekly scale review", detail: "Scale only channels with verified conversion and positive unit economics. Set spending caps, review failed automations and retain a manual stop switch.", approvalRequired: true },
      ];
      const created = await step.run("create-revenue-engine-checklist", async () => {
        const now = new Date().toISOString();
        const rows = tasks.map((task) => ({
          id: crypto.randomUUID(), workspace_id: workspace.id, app_key: "business", record_type: "business",
          title: "Revenue launch · " + task.title, created_by: userId,
          journey_stage: task.stage <= 2 ? 3 : task.stage <= 5 ? 6 : task.stage <= 8 ? 7 : task.stage <= 9 ? 9 : 10,
          data: { module: "business", detail: task.detail, status: "Planned", createdAt: now, source: "revenue_engine", stage: task.stage, approvalRequired: task.approvalRequired },
        }));
        const { error } = await db.from("app_records").insert(rows);
        if (error) throw error;
        return rows.map((row) => ({ id: row.id, title: row.title, detail: row.data.detail, status: "Planned", approvalRequired: row.data.approvalRequired }));
      });
      await step.run("complete-revenue-engine-run", async () => {
        const { error } = await db.from("automation_runs").update({
          status: "succeeded",
          logs: [{ ts: new Date().toISOString(), msg: "Launch checklist created. This is an internal plan, not a completed sale or external campaign.", requestId, taskCount: created.length, tasks: created }],
          finished_at: new Date().toISOString(),
        }).eq("id", run.id).eq("workspace_id", workspace.id);
        if (error) throw error;
      });
      return { runId: run.id, requestId, status: "succeeded", tasksCreated: created.length };
    } catch (error) {
      await step.run("fail-revenue-engine-run", async () => {
        await db.from("automation_runs").update({
          status: "failed", error_message: error instanceof Error ? error.message.slice(0, 2000) : "Unknown revenue workflow error",
          finished_at: new Date().toISOString(),
        }).eq("id", run.id).eq("workspace_id", workspace.id);
      });
      throw error;
    }
  }
);

export const { GET, POST, PUT } = serve({
  client: inngest,
  functions: [runWorkspaceAutomation, launchRevenueEngine],
});
