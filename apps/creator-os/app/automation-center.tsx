"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Candidate = { symbol?: string; name?: string | null; price?: number | null; currency?: string | null; opportunityScore?: number | null; discountPercent?: number | null; riskFlags?: string[] };
type Run = { id: string; status: string; logs?: Array<{ step?: string; status?: string; candidateCount?: number; candidates?: Candidate[]; errors?: Array<{ message?: string }>; message?: string }>; error_message?: string | null; started_at?: string; finished_at?: string | null };
type Dashboard = { definition: { id: string; name: string; trigger_type: string; trigger_config?: { frequency?: string; time?: string; timezone?: string }; is_active: boolean; steps?: unknown[] }; jobs: Array<{ id: string; status: string; created_at?: string; last_error?: string | null }>; runs: Run[] };

export default function AutomationCenter({ getAccessToken, onNavigate }: { getAccessToken: () => Promise<string | null>; onNavigate: (id: string) => void }) {
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [marketDataConnected, setMarketDataConnected] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const token = await getAccessToken();
    if (!token) {
      setDashboard(null);
      setMarketDataConnected(false);
      setMessage("Sign in to load your Revenue Engine workflow and run history.");
      setLoading(false);
      return;
    }
    const headers = { Authorization: "Bearer " + token };
    const [automationResponse, statusResponse] = await Promise.all([
      fetch("/api/automations", { headers, cache: "no-store" }),
      fetch("/api/valuedge/status", { headers, cache: "no-store" }),
    ]);
    const automationData = await automationResponse.json().catch(() => ({}));
    const statusData = await statusResponse.json().catch(() => ({}));
    if (!automationResponse.ok) throw new Error(automationData.error || "Could not load automations.");
    setDashboard(automationData);
    setMarketDataConnected(statusData.marketDataConnected === true);
    if (statusResponse.ok && statusData.marketDataConnected) setMessage("");
    else if (statusResponse.ok) setMessage("Connect ValuEdge market-data research before running or scheduling automated scans.");
    else setMessage(statusData.error || "ValuEdge connection status is unavailable.");
  }, [getAccessToken]);

  useEffect(() => {
    let alive = true;
    load().catch((error) => { if (alive) setMessage(error instanceof Error ? error.message : "Automation dashboard failed."); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [load]);

  const scheduleEnabled = dashboard?.definition?.trigger_type === "schedule" && dashboard.definition.is_active;
  const latestRun = dashboard?.runs?.[0] ?? null;
  const latestScan = latestRun?.logs?.find((item) => Array.isArray(item.candidates)) ?? null;
  const candidateCount = latestScan?.candidateCount ?? 0;
  const candidates = latestScan?.candidates ?? [];
  const scheduleLabel = useMemo(() => scheduleEnabled ? "Weekday premarket scan enabled" : "Manual runs only", [scheduleEnabled]);

  async function postAction(body: { action: "run" | "schedule"; enabled?: boolean }) {
    const token = await getAccessToken();
    if (!token) throw new Error("Sign in to manage Revenue Engine automations.");
    const response = await fetch("/api/automations", {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Automation request failed.");
    return data;
  }

  async function runNow() {
    setBusy(true); setMessage("Running the read-only ValuEdge market scan…");
    try {
      const data = await postAction({ action: "run" });
      setMessage(data.result?.status === "failed" ? data.result.error || "The Revenue Engine run failed." : "Revenue Engine run finished. Review the results below.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not run the Revenue Engine."); }
    finally { setBusy(false); }
  }

  async function toggleSchedule() {
    setBusy(true); setMessage(scheduleEnabled ? "Pausing the weekday schedule…" : "Enabling weekday premarket scans…");
    try {
      await postAction({ action: "schedule", enabled: !scheduleEnabled });
      setMessage(scheduleEnabled ? "Weekday schedule paused. Manual runs remain available." : "Weekday premarket schedule enabled.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not update the schedule."); }
    finally { setBusy(false); }
  }

  function formatDate(value?: string | null) {
    if (!value) return "—";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short" });
  }

  return <section className="module-page automation-center">
    <div className="automation-hero"><div><div className="eyebrow">AUTOMATION · REVENUE ENGINE</div><h1>Revenue Engine</h1><p>Automated, read-only market research with a durable job queue, run history and weekday premarket scheduling.</p></div><div className="automation-hero-status"><span className={marketDataConnected ? "automation-dot ready" : "automation-dot"} />{marketDataConnected ? "ValuEdge connected" : "ValuEdge authorization required"}</div></div>
    <div className="automation-grid">
      <article className="surface automation-card"><div className="automation-card-head"><div><span className="eyebrow">WORKFLOW</span><h2>{dashboard?.definition?.name || "Revenue Engine · Launch workflow"}</h2></div><span className={scheduleEnabled ? "status ready" : "status pending"}>{scheduleEnabled ? "Scheduled" : "Manual"}</span></div>
        <p>Scan TSX and US opportunities, rank candidates and save a run record. The workflow never submits orders or moves money.</p>
        <div className="automation-schedule-row"><div><strong>{scheduleLabel}</strong><small>Weekdays · premarket · America/Toronto</small></div><button className="button-secondary" type="button" disabled={busy || (!scheduleEnabled && !marketDataConnected)} onClick={toggleSchedule}>{scheduleEnabled ? "Pause schedule" : "Enable schedule"}</button></div>
        <div className="automation-actions"><button className="button-primary" type="button" disabled={busy || loading || !marketDataConnected} onClick={runNow}>{busy ? "Working…" : "Run Revenue Engine now"}</button>{!marketDataConnected && <button className="button-secondary" type="button" onClick={() => onNavigate("integrations")}>Connect ValuEdge ↗</button>}</div>
        {message && <p className="automation-message" role="status">{message}</p>}
      </article>
      <article className="surface automation-card"><span className="eyebrow">LATEST RUN</span><div className="automation-latest"><strong>{latestRun?.status || (loading ? "Loading…" : "Not run yet")}</strong><span>{formatDate(latestRun?.started_at)}</span></div><div className="automation-mini-stats"><div><b>{candidateCount}</b><small>Ranked candidates</small></div><div><b>{dashboard?.jobs?.length ?? 0}</b><small>Recent jobs</small></div><div><b>{dashboard?.runs?.length ?? 0}</b><small>Recorded runs</small></div></div>{latestRun?.error_message && <p className="automation-error">{latestRun.error_message}</p>}</article>
    </div>
    <section className="surface automation-history"><div className="section-head"><div><h2>Opportunity results</h2><p>Top candidates from the latest completed scan. Data freshness and provider errors remain visible.</p></div><span className="muted-tag">{candidateCount} candidates</span></div>
      {candidates.length ? <div className="automation-candidates">{candidates.slice(0,8).map((candidate,index)=><article key={(candidate.symbol||"candidate")+"-"+index}><div><strong>{candidate.symbol || "—"}</strong><small>{candidate.name || "Market candidate"}</small></div><div><b>{candidate.opportunityScore == null ? "—" : candidate.opportunityScore.toFixed(1)}</b><small>Opportunity score</small></div><div><b>{candidate.discountPercent == null ? "—" : candidate.discountPercent.toFixed(1)+"%"}</b><small>Fair-value discount</small></div><div><b>{candidate.price == null ? "—" : new Intl.NumberFormat("en-CA",{style:"currency",currency:candidate.currency||"CAD",maximumFractionDigits:2}).format(candidate.price)}</b><small>Last price</small></div><div className="automation-risk">{(candidate.riskFlags||[]).length ? (candidate.riskFlags||[]).slice(0,2).join(" · ") : "No risk flags returned"}</div></article>)}</div> : <div className="empty-state"><strong>No scan results yet</strong><p>Connect ValuEdge market-data research, then run the Revenue Engine to populate ranked opportunities.</p></div>}
    </section>
    <section className="surface automation-history"><div className="section-head"><div><h2>Run history</h2><p>Each run is stored in the Supabase automation ledger.</p></div></div>
      {dashboard?.runs?.length ? <div className="automation-run-list">{dashboard.runs.map((run)=><article key={run.id}><div><strong>{run.status}</strong><small>{formatDate(run.started_at)}</small></div><p>{run.error_message || run.logs?.map((log)=>log.step).filter(Boolean).join(" · ") || "Revenue Engine workflow"}</p></article>)}</div> : <div className="empty-state"><strong>No automation runs</strong><p>Run the workflow once to create its first durable job and run record.</p></div>}
    </section>
    <div className="notice"><strong>Research-only safeguards</strong><p>ValuEdge scans rank research candidates only. SnapTrade access remains read-only. Paper trading and the 50/50 profit-allocation ledger are separate planning tools; no live orders, automatic purchases or BMO transfers are performed.</p></div>
  </section>;
}
