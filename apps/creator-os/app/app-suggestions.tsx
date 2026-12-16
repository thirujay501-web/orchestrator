"use client";

import { useMemo, useState } from "react";
import type { Store } from "./cloud-sync";

type Suggestion = { module: string; title: string; detail: string; reason: string; priority: string };
type Props = { active: string; records: Store; onApply: (module: string, title: string, detail: string) => void };

const allowed = new Set(["creator","video","social","business","wealth","hr","property","airbnb","turo","factory","automations","supplier"]);
const base: Record<string, Suggestion[]> = {
  overview: [
    { module: "business", title: "Validate your next opportunity", detail: "Compare customer pain, demand signals, competitors, pricing and startup costs before committing.", reason: "Evidence of demand should come before spending.", priority: "High" },
    { module: "business", title: "Build a qualified sales pipeline", detail: "Track lead source, customer need, next action, quote value, follow-up date and outcome.", reason: "Connect marketing activity to actual revenue.", priority: "High" },
    { module: "automations", title: "Automate one safe internal task", detail: "Start with a reminder or report. Define its trigger, owner, audit log and failure handling.", reason: "Prove reliability before automating customer-facing actions.", priority: "Medium" }
  ],
  creator: [
    { module: "creator", title: "Build a three-part content series", detail: "Create a hook, educational follow-up and audience question around one proven topic.", reason: "A repeatable series makes production easier to measure.", priority: "High" },
    { module: "video", title: "Turn an idea into a short video", detail: "Draft a 30–45 second script with a strong hook, one takeaway and a call to action.", reason: "Repurpose one idea into another format.", priority: "Medium" }
  ],
  market: [
    { module: "business", title: "Map a target customer segment", detail: "Define buyer profile, urgent problem, current workaround, buying trigger and budget owner.", reason: "A narrow customer segment makes demand research actionable.", priority: "High" },
    { module: "business", title: "Turn research into customer interviews", detail: "Create five interview questions about current pain, existing solutions, purchase criteria and willingness to pay.", reason: "Validate assumptions with real prospects.", priority: "High" }
  ],
  business: [
    { module: "business", title: "Create a lead follow-up plan", detail: "Record the prospect, need, budget range, next contact date and agreed next step.", reason: "A dated next step keeps warm leads moving.", priority: "High" },
    { module: "business", title: "Validate customer demand", detail: "List competing solutions, customer pain points and evidence of willingness to pay.", reason: "Validate demand before spending on delivery or ads.", priority: "High" }
  ],
  wealth: [
    { module: "wealth", title: "Create an investment research brief", detail: "Record thesis, valuation, catalysts, risks, time horizon and evidence that would invalidate the thesis.", reason: "Separate a researched thesis from a buy decision.", priority: "High" }
  ],
  hr: [
    { module: "hr", title: "Build an evidence-led essay outline", detail: "Define the research question, thesis, section claims, academic sources and counterargument.", reason: "Create a defensible structure before drafting.", priority: "High" }
  ],
  property: [
    { module: "property", title: "Review property operating costs", detail: "Record rent, vacancy, maintenance, insurance, taxes, utilities and financing costs.", reason: "Measure net operating performance, not gross rent.", priority: "High" }
  ],
  airbnb: [
    { module: "airbnb", title: "Create a turnover checklist", detail: "List cleaning, linen, supplies, safety checks, photos and ready-by time for each stay.", reason: "Make guest-ready standards repeatable.", priority: "High" }
  ],
  turo: [
    { module: "turo", title: "Create a vehicle readiness checklist", detail: "Track inspection, cleaning, fuel or charge, photos, documents and maintenance due date.", reason: "Reduce avoidable trip handoff issues.", priority: "High" }
  ],
  factory: [
    { module: "factory", title: "Write a one-page product brief", detail: "Define the user, painful problem, core promise, smallest useful feature set and success metric.", reason: "Keep the build focused on a testable outcome.", priority: "High" }
  ],
  automations: [
    { module: "automations", title: "Map a repeatable workflow", detail: "Write trigger, inputs, steps, owner, expected result, failure path and approval checkpoint.", reason: "A clear process is safer to automate.", priority: "High" }
  ],
  video: [
    { module: "video", title: "Create a short-form production brief", detail: "Specify opening hook, key visual, three beats, captions, target duration and call to action.", reason: "Turn an idea into an editor-ready brief.", priority: "High" }
  ],
  social: [
    { module: "social", title: "Draft a five-post content week", detail: "Plan one educational post, one opinion, one behind-the-scenes post, one question and one offer.", reason: "Build consistency without repeating the same message.", priority: "High" }
  ],
  supplier: [
    { module: "supplier", title: "Validate a small-batch product", detail: "Compare landed cost, demand, supplier evidence, sample quality and realistic selling price before ordering.", reason: "Test demand with a small reversible commitment.", priority: "High" }
  ]
};

export default function AppSuggestions({ active, records, onApply }: Props) {
  const [open, setOpen] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState("");
  const [generated, setGenerated] = useState<Suggestion[] | null>(null);
  const [applied, setApplied] = useState<string[]>([]);
  const allRecords = useMemo(() => Object.entries(records).flatMap(([module, items]) => (items || []).map((item) => ({ module, title: item.title, detail: item.detail, status: item.status }))), [records]);
  const completed = allRecords.filter((item) => /done|complete|completed/i.test(item.status)).length;
  const activeItems = allRecords.filter((item) => !/done|complete|completed|archived/i.test(item.status)).length;
  const suggestions = generated || base[active] || [];
  async function generate() {
    setOpen(true);
    setGenerating(true);
    setError("");
    const recent = allRecords.slice(-18).map((item) => ({ app: item.module, task: item.title.slice(0, 90), status: item.status, notes: item.detail.slice(0, 110) }));
    const prompt = "Act as Orchestrator's venture operations copilot. Analyze this saved workspace activity, including completed work as evidence of progress and open work as possible blockers. Return ONLY a JSON array of 3 to 5 practical next-step suggestions, no markdown. Each object must have module (one of creator, video, social, business, wealth, hr, property, airbnb, turo, factory, automations, supplier), title (max 70 chars), detail (one concrete action, max 220 chars), reason (why it matters, max 140 chars), priority (High, Medium, or Low). Prioritize revenue potential, customer validation, low cost, and unfinished dependencies. Do not invent results, market data, supplier prices, or completed actions. Do not suggest guaranteed returns. Current app: " + active + ". Completed records: " + completed + ". Open records: " + activeItems + ". Recent records: " + JSON.stringify(recent);
    try {
      const response = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: prompt.slice(0, 1950) }] }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI suggestions are unavailable.");
      const raw = String(data.answer || "").replace(/^\u0060\u0060\u0060(?:json)?/i, "").replace(/\u0060\u0060\u0060$/i, "").trim();
      const parsed = JSON.parse(raw);
      const valid = Array.isArray(parsed) ? parsed.filter((item) => item && allowed.has(item.module) && typeof item.title === "string" && typeof item.detail === "string").slice(0, 5).map((item) => ({ module: item.module, title: item.title.slice(0, 90), detail: item.detail.slice(0, 260), reason: String(item.reason || "Supports the next measurable milestone.").slice(0, 160), priority: ["High","Medium","Low"].includes(item.priority) ? item.priority : "Medium" })) : [];
      if (!valid.length) throw new Error("The AI response did not contain usable suggestions. Showing the built-in playbook instead.");
      setGenerated(valid);
    } catch (err) {
      setGenerated(null);
      setError(err instanceof Error ? err.message : "AI suggestions unavailable. Showing the built-in playbook.");
    } finally { setGenerating(false); }
  }
  return <section className="surface" style={{ padding: 16, margin: "14px 0" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div><div className="eyebrow">ORCHESTRATOR COPILOT</div><h3 style={{ margin: "5px 0", fontSize: 16 }}>Suggested next actions</h3><p style={{ margin: 0, color: "var(--muted)", fontSize: 12 }}>AI recommendations use the saved task titles, notes and completion statuses supplied from this workspace.</p></div>
      <div style={{ display: "flex", gap: 8 }}><button type="button" className="button-secondary" onClick={() => setOpen(!open)}>{open ? "Hide" : "Show playbook"}</button><button type="button" className="button-primary" disabled={generating} onClick={() => void generate()}>{generating ? "Analyzing workspace…" : "✦ Generate with AI"}</button></div>
    </div>
    <div style={{ display: "flex", gap: 14, marginTop: 10, color: "var(--muted)", fontSize: 11 }}><span>{completed} completed</span><span>{activeItems} open</span><span>{allRecords.length} records analyzed</span></div>
    {error && <p role="status" style={{ color: "var(--muted)", fontSize: 12 }}>{error}</p>}
    {open && <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
      {suggestions.length ? suggestions.map((item) => {
        const key = active + ":" + item.title;
        const done = applied.includes(key);
        return <article key={key} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 12, display: "grid", gap: 7 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><strong style={{ fontSize: 13 }}>{item.title}</strong><span className={item.priority === "High" ? "status pending" : "muted-tag"}>{item.priority} priority · {item.module}</span></div>
          <p style={{ margin: 0, fontSize: 12 }}>{item.detail}</p><small style={{ color: "var(--muted)" }}>{item.reason}</small>
          <div><button type="button" className="button-secondary" disabled={done} onClick={() => { onApply(item.module, item.title, item.detail); setApplied((previous) => [...previous, key]); }}>{done ? "Added to workspace ✓" : "Apply suggestion → " + item.module}</button></div>
        </article>;
      }) : <p>No suggestions are configured for this app yet.</p>}
    </div>}
  </section>;
}
