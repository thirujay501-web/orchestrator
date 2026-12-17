"use client";

import { useCallback, useEffect, useState } from "react";

type RevenueTask = { title: string; detail: string; status: string; approvalRequired?: boolean };
type RevenueRun = {
  id: string;
  status: string;
  logs: Array<{ msg?: string; tasks?: RevenueTask[]; taskCount?: number; createdAt?: string }>;
  error_message?: string | null;
  started_at: string;
  finished_at?: string | null;
};

export default function RevenueEngine() {
  const [runs, setRuns] = useState<RevenueRun[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/revenue-engine", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load revenue workflow history.");
      setRuns(data.runs ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Revenue workflow status is unavailable.");
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function launch() {
    if (busy) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const response = await fetch("/api/revenue-engine", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: true }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not start the revenue workflow.");
      setNotice("Revenue launch pack queued. Refresh in a moment to see its tasks.");
      window.setTimeout(() => { void refresh(); }, 1800);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Revenue workflow could not start.");
    } finally {
      setBusy(false);
    }
  }

  const latest = runs[0];
  const tasks = latest?.logs?.flatMap((entry) => entry.tasks ?? []) ?? [];

  return <section className="surface" style={{ padding: 18, marginBottom: 18 }}>
    <div className="eyebrow">BUSINESS AUTOMATION · GAME EXCLUDED</div>
    <div style={{ display: "flex", justifyContent: "space-between", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
      <div style={{ minWidth: 220, flex: 1 }}>
        <h2 style={{ font: "600 19px 'Space Grotesk'", margin: "7px 0" }}>One-click Revenue Engine</h2>
        <p style={{ color: "var(--muted)", fontSize: 12, lineHeight: 1.6, maxWidth: 720 }}>
          Start a tracked launch workflow for offer validation, pricing, sales setup, lead pipeline, approved outreach, onboarding and profit measurement. This first release creates an actionable work plan; it does not invent leads, send messages, spend money or claim sales.
        </p>
      </div>
      <button className="button-primary" type="button" onClick={launch} disabled={busy}>
        {busy ? "Starting workflow…" : "▶ Launch revenue workflow"}
      </button>
    </div>
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", marginTop: 10 }}>
      <span className="status ready">Approval-gated</span>
      <span className="status pending">{latest ? "Latest run: " + latest.status : "No runs yet"}</span>
      <button type="button" className="button-secondary" onClick={() => void refresh()}>Refresh status</button>
    </div>
    {notice && <p role="status" style={{ color: "var(--green)", fontSize: 12, marginTop: 10 }}>{notice}</p>}
    {error && <p role="alert" style={{ color: "#e6a4b0", fontSize: 12, marginTop: 10 }}>{error}</p>}
    {latest?.error_message && <p role="alert" style={{ color: "#e6a4b0", fontSize: 12 }}>{latest.error_message}</p>}
    {tasks.length > 0 && <div style={{ display: "grid", gap: 8, marginTop: 14 }}>
      <strong style={{ fontSize: 13 }}>Latest launch checklist</strong>
      {tasks.map((task, index) => <article key={index} style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start", border: "1px solid var(--line)", borderRadius: 9, padding: 11 }}>
        <div><strong style={{ fontSize: 12 }}>{task.title}</strong><p style={{ color: "var(--muted)", fontSize: 11, margin: "4px 0 0" }}>{task.detail}</p></div>
        <span className="status pending">{task.approvalRequired ? "Approval needed" : task.status}</span>
      </article>)}
    </div>}
    <p style={{ color: "var(--muted)", fontSize: 10, lineHeight: 1.6, marginTop: 12 }}>
      External execution stays off until each integration is verified and separately enabled. Customer outreach must follow applicable Canadian anti-spam and privacy rules; checkout must be verified by Stripe webhooks; financial results must come from reconciled records.
    </p>
  </section>;
}
