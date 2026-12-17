"use client";

import { useEffect, useState, type FormEvent } from "react";

type AuditEntry = { id: string; at: string; task: string; outcome: "Completed" | "Failed"; stages: number };
type Agent = { name: string; role: string; brief: string };

const agents: Agent[] = [
  { name: "Strategist", role: "Planning & research", brief: "Find the objective, assumptions, risks, and the highest-value approach." },
  { name: "Operator", role: "Execution design", brief: "Turn the strategy into a practical, ordered plan with concrete deliverables." },
  { name: "Quality reviewer", role: "Verification & risk", brief: "Check the plan for gaps, unsupported claims, safety issues, and measurable completion criteria." },
];

const MODEL = "google/gemini-2.5-flash-lite";
const STORAGE_KEY = "orchestrator.studio-v2.audit.v1";

export default function StudioV2() {
  const [task, setTask] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState("");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");
  const [audit, setAudit] = useState<AuditEntry[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setAudit(JSON.parse(saved) as AuditEntry[]);
    } catch {
      setAudit([]);
    }
  }, []);

  function saveAudit(next: AuditEntry[]) {
    setAudit(next);
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(next.slice(0, 30))); } catch { /* local audit remains session-only if storage is unavailable */ }
  }

  async function askAgent(agent: Agent, input: string) {
    const response = await fetch("/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        messages: [{ role: "user", content: "You are the " + agent.name + " agent in Orchestrator Studio. Role: " + agent.role + ". " + agent.brief + "\n\nUser task and prior stage output:\n" + input.slice(0, 1800) }],
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "The AI Gateway request failed.");
    if (typeof data.answer !== "string" || !data.answer.trim()) throw new Error("The agent returned an empty response.");
    return data.answer.trim();
  }

  async function runPipeline(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanTask = task.trim();
    if (!cleanTask || busy) return;
    setBusy(true);
    setError("");
    setResult("");
    let completed = 0;
    let prior = cleanTask;
    try {
      for (const agent of agents) {
        setStage(agent.name + " is working");
        prior = await askAgent(agent, prior);
        completed += 1;
        setResult((current) => current + (current ? "\n\n" : "") + "## " + agent.name + "\n" + prior);
      }
      saveAudit([{ id: crypto.randomUUID(), at: new Date().toISOString(), task: cleanTask.slice(0, 120), outcome: "Completed" as const, stages: completed }, ...audit].slice(0, 30));
      setStage("Pipeline complete");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Pipeline failed.";
      setError(message);
      saveAudit([{ id: crypto.randomUUID(), at: new Date().toISOString(), task: cleanTask.slice(0, 120), outcome: "Failed" as const, stages: completed }, ...audit].slice(0, 30));
      setStage("Stopped after " + completed + " of " + agents.length + " stages");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="module-page">
      <div className="page-heading">
        <div><div className="eyebrow">AUTOMATION · MULTI-AGENT WORKSPACE</div><h1>Orchestrator Studio v2</h1><p>Coordinate specialist agents through a sequential, reviewable workflow.</p></div>
        <span className="status ready">Studio integrated</span>
      </div>

      <div className="stat-grid" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))" }}>
        <article className="stat-card"><div className="stat-top"><span>Specialist agents</span><span className="stat-icon">✦</span></div><div className="stat-value">3</div><div className="stat-note">Role-based prompts, shared model</div></article>
        <article className="stat-card"><div className="stat-top"><span>Pipeline stages</span><span className="stat-icon">⟳</span></div><div className="stat-value">3</div><div className="stat-note">Strategy → operations → review</div></article>
        <article className="stat-card"><div className="stat-top"><span>Audit entries</span><span className="stat-icon">▤</span></div><div className="stat-value">{audit.length}</div><div className="stat-note">Saved in this browser only</div></article>
        <article className="stat-card"><div className="stat-top"><span>AI model</span><span className="stat-icon">◉</span></div><div className="stat-value" style={{ fontSize: 17 }}>Gemini 2.5</div><div className="stat-note">Vercel AI Gateway · metered</div></article>
      </div>

      <div className="surface" style={{ padding: 20, marginBottom: 16 }}>
        <div className="section-head"><div><h2>Agent roster</h2><p>Each specialist has a distinct responsibility; all currently use the same configured model.</p></div></div>
        <div className="settings-grid">
          {agents.map((agent, index) => <article className="surface" key={agent.name} style={{ padding: 15 }}>
            <div className="stat-top"><span>AGENT 0{index + 1}</span><span className="status ready">Configured</span></div>
            <h3 style={{ margin: "10px 0 5px", fontSize: 14 }}>{agent.name}</h3>
            <p style={{ fontSize: 11, marginBottom: 8 }}>{agent.role}</p>
            <p>{agent.brief}</p>
          </article>)}
        </div>
      </div>

      <div className="surface" style={{ padding: 20 }}>
        <div className="section-head"><div><h2>Pipeline runner</h2><p>Run a task through all three stages in order. Each stage calls the existing secured /api/ai route.</p></div><span className="status pending">Manual start · no background jobs</span></div>
        <form onSubmit={runPipeline} style={{ display: "grid", gap: 10 }}>
          <label htmlFor="studio-task" style={{ fontSize: 12, fontWeight: 600 }}>What should the agents work on?</label>
          <textarea id="studio-task" value={task} onChange={(event) => setTask(event.target.value)} maxLength={1800} rows={4} placeholder="Describe a business objective, product opportunity, workflow, research question, or project…" style={{ width: "100%", resize: "vertical", border: "1px solid var(--border, #d9dee7)", borderRadius: 10, padding: 12, font: "inherit", background: "var(--background, #111827)", color: "inherit" }} />
          <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <small style={{ color: "var(--muted, #87909f)" }}>{task.length}/1,800 · Three sequential AI requests per full run</small>
            <button className="button-primary" type="submit" disabled={busy || !task.trim()}>{busy ? "Pipeline running…" : "Run 3-stage pipeline"}</button>
          </div>
        </form>
        {stage && <p role="status" style={{ margin: "14px 0 0", color: "var(--muted, #87909f)" }}>{stage}</p>}
        {error && <div className="notice" role="alert"><strong>Pipeline stopped</strong><p>{error}</p></div>}
        {result && <div style={{ marginTop: 16, borderTop: "1px solid var(--line)", paddingTop: 14, whiteSpace: "pre-wrap", lineHeight: 1.6 }}>
          <h3 style={{ marginBottom: 12 }}>Pipeline output</h3>{result.split(/(?=## )/g).filter(Boolean).map((part, index) => <article className="surface" key={index} style={{ padding: 14, marginBottom: 9 }}><div style={{ fontSize: 12 }}>{part}</div></article>)}
        </div>}
      </div>

      <div className="surface" style={{ padding: 20, marginTop: 16 }}>
        <div className="section-head"><div><h2>Audit & execution history</h2><p>Recent pipeline outcomes; task text is truncated and stored locally in this browser.</p></div><button type="button" className="button-secondary" onClick={() => saveAudit([])} disabled={!audit.length}>Clear history</button></div>
        {audit.length ? <div className="record-list">{audit.map((entry) => <article className="record-row" key={entry.id} style={{ border: "1px solid var(--line)", borderRadius: 9 }}>
          <div className="record-main"><strong>{entry.task}</strong><p>{new Date(entry.at).toLocaleString()} · {entry.stages}/3 stages completed</p></div>
          <span className={"status " + (entry.outcome === "Completed" ? "ready" : "pending")}>{entry.outcome}</span>
        </article>)}</div> : <div className="empty-state"><strong>No pipeline runs yet</strong><p>Completed and failed runs will appear here.</p></div>}
      </div>

      <div className="notice"><strong>Model and security configuration</strong><p>Studio uses the repository's existing Gemini 2.5 Flash Lite model through Vercel AI Gateway. Model credentials remain server-side. The current API route enforces per-instance request limits of 6 per minute and 20 per day; a full pipeline uses three requests. Audit history is browser-local, not cloud-synced. Agents provide analysis and plans only: they do not purchase products, send messages, publish content, modify marketplaces, or execute background jobs.</p></div>
    </section>
  );
}
