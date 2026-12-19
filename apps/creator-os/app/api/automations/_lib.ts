import { createValuEdgeAdmin, refreshValuEdgeAccessToken } from "../valuedge/_lib";
import { runValuEdgeMarketScan } from "../valuedge/market";
import type { RequestAuth } from "../_lib/auth";

export const REVENUE_ENGINE_NAME = "Revenue Engine · Launch workflow";
const DEFAULT_STEPS = [{ id: "market-scan", type: "valuedge_scan", resource: "market-data", markets: ["TSX", "US"], maxCandidates: 12 }];

function messageOf(error: unknown) {
  return error instanceof Error ? error.message.slice(0, 500) : "Automation step failed.";
}

export async function getOrCreateRevenueDefinition(auth: RequestAuth, workspaceId: string) {
  const { data, error } = await auth.supabase.from("automation_definitions")
    .select("*").eq("workspace_id", workspaceId).eq("name", REVENUE_ENGINE_NAME).maybeSingle();
  if (error) throw new Error("Could not load the Revenue Engine workflow.");
  if (!data) {
    const created = await auth.supabase.from("automation_definitions").insert({
      workspace_id: workspaceId,
      name: REVENUE_ENGINE_NAME,
      trigger_type: "manual",
      trigger_config: { source: "revenue_engine", version: 2, frequency: "weekdays", time: "pre-market", timezone: "America/Toronto" },
      steps: DEFAULT_STEPS,
      is_active: false,
    }).select("*").single();
    if (created.error || !created.data) throw new Error("Could not create the Revenue Engine workflow.");
    return created.data;
  }
  const hasSteps = Array.isArray(data.steps) && data.steps.length > 0;
  const config = data.trigger_config && typeof data.trigger_config === "object" ? data.trigger_config : {};
  if (!hasSteps || config.version !== 2) {
    const updated = await auth.supabase.from("automation_definitions").update({
      steps: hasSteps ? data.steps : DEFAULT_STEPS,
      trigger_config: { ...config, source: "revenue_engine", version: 2, frequency: "weekdays", time: "08:00", timezone: "America/Toronto" },
      updated_at: new Date().toISOString(),
    }).eq("id", data.id).select("*").single();
    if (updated.error || !updated.data) throw new Error("Could not initialize the Revenue Engine workflow.");
    return updated.data;
  }
  return data;
}

export async function runAutomationJob(jobId: string) {
  const admin = createValuEdgeAdmin();
  const now = new Date().toISOString();
  const { data: job, error: jobError } = await admin.from("automation_jobs").select("*").eq("id", jobId).maybeSingle();
  if (jobError || !job) throw new Error("Automation job was not found.");
  if (job.status !== "queued") return { jobId, status: job.status, skipped: true };

  const claim = await admin.from("automation_jobs").update({
    status: "running",
    attempts: Number(job.attempts || 0) + 1,
    last_error: null,
    updated_at: now,
  }).eq("id", jobId).eq("status", "queued").select("*").maybeSingle();
  if (claim.error) throw new Error("Could not claim the automation job.");
  if (!claim.data) return { jobId, status: "already_claimed", skipped: true };

  const automationId = typeof job.payload?.automation_id === "string" ? job.payload.automation_id : "";
  const { data: definition, error: definitionError } = await admin.from("automation_definitions")
    .select("*").eq("id", automationId).eq("workspace_id", job.workspace_id).maybeSingle();
  if (definitionError || !definition) {
    const error = "Revenue Engine workflow definition is missing.";
    await admin.from("automation_jobs").update({ status: "failed", last_error: error, updated_at: new Date().toISOString() }).eq("id", jobId);
    return { jobId, status: "failed", error };
  }

  const createdRun = await admin.from("automation_runs").insert({
    automation_id: automationId,
    workspace_id: job.workspace_id,
    status: "running",
    logs: [],
  }).select("id").single();
  if (createdRun.error || !createdRun.data) {
    const error = "Could not create the automation run record.";
    await admin.from("automation_jobs").update({ status: "failed", last_error: error, updated_at: new Date().toISOString() }).eq("id", jobId);
    return { jobId, status: "failed", error };
  }

  const runId = createdRun.data.id as string;
  const steps = Array.isArray(definition.steps) && definition.steps.length ? definition.steps : DEFAULT_STEPS;
  const logs: Array<Record<string, unknown>> = [];
  let fatalError: string | null = null;

  for (const step of steps as Array<Record<string, unknown>>) {
    if (step.type !== "valuedge_scan") {
      const error = "Unsupported Revenue Engine step: " + String(step.type || "unknown");
      logs.push({ step: String(step.id || step.type || "unknown"), status: "failed", message: error });
      fatalError = error;
      break;
    }
    try {
      const resource = step.resource === "trading" ? "trading" : "market-data";
      const accessToken = await refreshValuEdgeAccessToken(job.workspace_id, resource);
      const scan = await runValuEdgeMarketScan(accessToken);
      const scanErrors = Array.isArray(scan.errors) ? scan.errors : [];
      logs.push({
        step: "ValuEdge TSX + US opportunity scan",
        status: scanErrors.length ? (scan.candidateCount > 0 ? "partial" : "failed") : "completed",
        provider: scan.provider,
        retrievedAt: scan.retrievedAt,
        candidateCount: scan.candidateCount,
        candidates: scan.candidates.slice(0, 8),
        screens: scan.screens,
        errors: scanErrors,
        basis: scan.basis,
        ranking: scan.ranking,
      });
      if (scan.candidateCount === 0 && scanErrors.length) {
        fatalError = scanErrors.map((item) => item.message).join(" · ").slice(0, 500);
        break;
      }
    } catch (error) {
      fatalError = messageOf(error);
      logs.push({ step: "ValuEdge TSX + US opportunity scan", status: "failed", message: fatalError });
      break;
    }
  }

  const hasPartial = logs.some((entry) => entry.status === "partial");
  const hasSuccess = logs.some((entry) => entry.status === "completed" || entry.status === "partial");
  const status = fatalError ? (hasSuccess ? "partial" : "failed") : hasPartial ? "partial" : "completed";
  const finishedAt = new Date().toISOString();
  const summaryError = fatalError || (hasPartial ? "One or more market screens were unavailable; see run details." : null);
  await admin.from("automation_runs").update({
    status,
    logs,
    error_message: summaryError,
    finished_at: finishedAt,
  }).eq("id", runId);
  await admin.from("automation_jobs").update({
    status: status === "failed" ? "failed" : "completed",
    last_error: summaryError,
    updated_at: finishedAt,
  }).eq("id", jobId);

  return { jobId, runId, status, logs, error: summaryError };
}

export async function runRevenueEngineNow(auth: RequestAuth, workspaceId: string) {
  const definition = await getOrCreateRevenueDefinition(auth, workspaceId);
  const queued = await auth.supabase.from("automation_jobs").insert({
    workspace_id: workspaceId,
    app_key: "wealth",
    job_type: "revenue_engine_launch",
    payload: { automation_id: definition.id },
    status: "queued",
    run_at: new Date().toISOString(),
    created_by: auth.user.id,
  }).select("id").single();
  if (queued.error || !queued.data) throw new Error("Could not queue the Revenue Engine job.");
  return runAutomationJob(queued.data.id);
}

export async function setRevenueEngineSchedule(auth: RequestAuth, workspaceId: string, enabled: boolean) {
  const definition = await getOrCreateRevenueDefinition(auth, workspaceId);
  if (enabled) {
    await refreshValuEdgeAccessToken(workspaceId, "market-data");
  }
  const updated = await auth.supabase.from("automation_definitions").update({
    trigger_type: enabled ? "schedule" : "manual",
    is_active: enabled,
    trigger_config: {
      source: "revenue_engine",
      version: 2,
      frequency: "weekdays",
      time: "08:00",
      timezone: "America/Toronto",
      execution: "research_only",
    },
    updated_at: new Date().toISOString(),
  }).eq("id", definition.id).eq("workspace_id", workspaceId).select("*").single();
  if (updated.error || !updated.data) throw new Error("Could not update the Revenue Engine schedule.");
  return updated.data;
}

export async function enqueueScheduledRevenueJobs() {
  const admin = createValuEdgeAdmin();
  const today = new Date();
  if ([0, 6].includes(today.getUTCDay())) return [];
  const utcMinuteOfDay = today.getUTCHours() * 60 + today.getUTCMinutes();
  if (utcMinuteOfDay < 13 * 60 || utcMinuteOfDay >= 13 * 60 + 5) return [];
  const startOfDay = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate())).toISOString();
  const { data: definitions, error } = await admin.from("automation_definitions")
    .select("id,workspace_id,trigger_config")
    .eq("is_active", true).eq("trigger_type", "schedule");
  if (error) throw new Error("Could not load scheduled Revenue Engine workflows.");
  const queuedIds: string[] = [];
  for (const definition of definitions || []) {
    if (definition.trigger_config?.frequency !== "weekdays") continue;
    const existing = await admin.from("automation_jobs").select("id")
      .eq("workspace_id", definition.workspace_id)
      .eq("job_type", "revenue_engine_launch")
      .gte("created_at", startOfDay)
      .contains("payload", { automation_id: definition.id })
      .limit(1);
    if (existing.data?.length) continue;
    const workspace = await admin.from("workspaces").select("owner_id").eq("id", definition.workspace_id).maybeSingle();
    if (workspace.error || !workspace.data?.owner_id) continue;
    const inserted = await admin.from("automation_jobs").insert({
      workspace_id: definition.workspace_id,
      app_key: "wealth",
      job_type: "revenue_engine_launch",
      payload: { automation_id: definition.id, scheduled: true },
      status: "queued",
      run_at: new Date().toISOString(),
      created_by: workspace.data.owner_id,
    }).select("id").single();
    if (!inserted.error && inserted.data?.id) queuedIds.push(inserted.data.id);
  }
  return queuedIds;
}

export async function processQueuedAutomationJobs(limit = 10) {
  const admin = createValuEdgeAdmin();
  const staleAt = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  const stale = await admin.from("automation_jobs").select("id,attempts,max_attempts")
    .eq("status", "running").eq("job_type", "revenue_engine_launch").lt("updated_at", staleAt);
  for (const job of stale.data || []) {
    const attempts = Number(job.attempts || 0);
    const maxAttempts = Number(job.max_attempts || 5);
    await admin.from("automation_jobs").update({
      status: attempts < maxAttempts ? "queued" : "failed",
      last_error: attempts < maxAttempts ? "Previous worker timed out; the job was re-queued." : "Worker timed out after the maximum number of attempts.",
      updated_at: new Date().toISOString(),
    }).eq("id", job.id).eq("status", "running");
  }
  const { data: jobs, error } = await admin.from("automation_jobs").select("id")
    .eq("status", "queued").eq("job_type", "revenue_engine_launch")
    .lte("run_at", new Date().toISOString()).order("run_at", { ascending: true }).limit(limit);
  if (error) throw new Error("Could not load queued Revenue Engine jobs.");
  const results = [];
  for (const job of jobs || []) {
    try { results.push(await runAutomationJob(job.id)); }
    catch (error) { results.push({ jobId: job.id, status: "failed", error: messageOf(error) }); }
  }
  return results;
}
