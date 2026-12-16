"use client";

import { useState } from "react";

type Suggestion = { module: string; title: string; detail: string; reason: string; priority: string };
type Props = { active: string; onApply: (module: string, title: string, detail: string) => void };

const overview: Suggestion[] = [
  { module: "business", title: "Validate your next opportunity", detail: "Compare customer pain, demand signals, competitors, pricing and startup costs before committing.", reason: "Evidence of demand should come before spending.", priority: "High" },
  { module: "business", title: "Build a qualified sales pipeline", detail: "Track lead source, customer need, next action, quote value, follow-up date and outcome.", reason: "Connect marketing activity to actual revenue.", priority: "High" },
  { module: "automations", title: "Automate one safe internal task", detail: "Start with a reminder or report. Define its trigger, owner, audit log and failure handling.", reason: "Prove reliability before automating customer-facing actions.", priority: "Medium" }
];

const plans: Record<string, Suggestion[]> = {
  creator: [
    { module: "creator", title: "Build a three-part content series", detail: "Create a hook, educational follow-up and audience question around one proven topic.", reason: "A repeatable series makes production easier to measure.", priority: "High" },
    { module: "video", title: "Turn an idea into a short video", detail: "Draft a 30–45 second script with a strong hook, one takeaway and a call to action.", reason: "Repurpose one idea into another format.", priority: "Medium" },
    { module: "social", title: "Prepare cross-platform posts", detail: "Adapt one idea into a YouTube community post, Instagram caption and TikTok description.", reason: "Reuse research while tailoring each format.", priority: "Medium" }
  ],
  market: [
    { module: "business", title: "Map a target customer segment", detail: "Define buyer profile, urgent problem, current workaround, buying trigger and budget owner.", reason: "A narrow customer segment makes demand research actionable.", priority: "High" },
    { module: "business", title: "Turn research into customer interviews", detail: "Create five interview questions about current pain, existing solutions, purchase criteria and willingness to pay.", reason: "Validate assumptions with real prospects.", priority: "High" }
  ],
  business: [
    { module: "business", title: "Create a lead follow-up plan", detail: "Record the prospect, need, budget range, next contact date and agreed next step.", reason: "A dated next step keeps warm leads moving.", priority: "High" },
    { module: "business", title: "Validate customer demand", detail: "List competing solutions, customer pain points and evidence of willingness to pay.", reason: "Validate demand before spending on delivery or ads.", priority: "High" },
    { module: "automations", title: "Draft a lead-response workflow", detail: "New lead → acknowledge → qualify → schedule follow-up → log outcome. Keep sending behind approval.", reason: "Standardize work without sending messages automatically.", priority: "Medium" }
  ],
  wealth: [
    { module: "wealth", title: "Create an investment research brief", detail: "Record thesis, valuation, catalysts, risks, time horizon and evidence that would invalidate the thesis.", reason: "Separate a researched thesis from a buy decision.", priority: "High" },
    { module: "wealth", title: "Compare two watchlist assets", detail: "Compare business quality, valuation, cash flow, debt, growth assumptions and downside risks.", reason: "Use consistent criteria instead of headlines.", priority: "Medium" }
  ],
  hr: [
    { module: "hr", title: "Build an evidence-led essay outline", detail: "Define the research question, thesis, section claims, academic sources and counterargument.", reason: "Create a defensible structure before drafting.", priority: "High" },
    { module: "hr", title: "Check citations and evidence", detail: "Verify source credibility, publication date, page reference and citation style for each claim.", reason: "Reduce unsupported claims and citation errors.", priority: "Medium" }
  ],
  property: [
    { module: "property", title: "Review property operating costs", detail: "Record rent, vacancy, maintenance, insurance, taxes, utilities and financing costs.", reason: "Measure net operating performance, not gross rent.", priority: "High" },
    { module: "automations", title: "Create a maintenance reminder", detail: "Prepare a task before the maintenance date; require approval before contacting tenants or vendors.", reason: "Catch recurring maintenance before it becomes urgent.", priority: "Medium" }
  ],
  airbnb: [
    { module: "airbnb", title: "Create a turnover checklist", detail: "List cleaning, linen, supplies, safety checks, photos and ready-by time for each stay.", reason: "Make guest-ready standards repeatable.", priority: "High" },
    { module: "airbnb", title: "Review listing quality", detail: "Check photo order, title clarity, amenity accuracy, house rules and response-time process.", reason: "Improve listing quality before changing prices.", priority: "Medium" }
  ],
  turo: [
    { module: "turo", title: "Create a vehicle readiness checklist", detail: "Track inspection, cleaning, fuel or charge, photos, documents and maintenance due date.", reason: "Reduce avoidable trip handoff issues.", priority: "High" },
    { module: "turo", title: "Review fleet utilization", detail: "Record available days, booked days, revenue, cleaning, maintenance and downtime per vehicle.", reason: "Understand contribution per vehicle before expanding.", priority: "Medium" }
  ],
  factory: [
    { module: "factory", title: "Write a one-page product brief", detail: "Define the user, painful problem, core promise, smallest useful feature set and success metric.", reason: "Keep the build focused on a testable outcome.", priority: "High" },
    { module: "business", title: "Check competitor gaps", detail: "Compare three alternatives on target user, pricing, onboarding, strongest feature and unmet need.", reason: "Find a reason to build beyond copying features.", priority: "Medium" }
  ],
  automations: [
    { module: "automations", title: "Map a repeatable workflow", detail: "Write trigger, inputs, steps, owner, expected result, failure path and approval checkpoint.", reason: "A clear process is safer to automate.", priority: "High" },
    { module: "automations", title: "Add exception handling", detail: "Define retry limits, duplicate prevention, audit log, alert owner and manual recovery steps.", reason: "Make automation observable and recoverable.", priority: "Medium" }
  ],
  video: [
    { module: "video", title: "Create a short-form production brief", detail: "Specify opening hook, key visual, three beats, captions, target duration and call to action.", reason: "Turn an idea into an editor-ready brief.", priority: "High" },
    { module: "creator", title: "Research the next video topic", detail: "Collect audience questions, competitor coverage and one original angle before scripting.", reason: "Ground the next video in audience demand.", priority: "Medium" }
  ],
  social: [
    { module: "social", title: "Draft a five-post content week", detail: "Plan one educational post, one opinion, one behind-the-scenes post, one question and one offer.", reason: "Build consistency without repeating the same message.", priority: "High" },
    { module: "creator", title: "Repurpose an existing video", detail: "Extract three standalone insights and adapt each to a platform-native post.", reason: "Get more value from existing production work.", priority: "Medium" }
  ]
};

export default function AppSuggestions({ active, onApply }: Props) {
  const [open, setOpen] = useState(false);
  const [applied, setApplied] = useState<string[]>([]);
  const suggestions = active === "overview" ? overview : (plans[active] || []);
  return <section className="surface" style={{ padding: 16, margin: "14px 0" }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div><div className="eyebrow">ORCHESTRATOR COPILOT</div><h3 style={{ margin: "5px 0", fontSize: 16 }}>Suggested next actions</h3><p style={{ margin: 0, color: "var(--muted)", fontSize: 12 }}>App-specific ideas you can apply directly to your workspace.</p></div>
      <button type="button" className="button-primary" onClick={() => setOpen(!open)}>{open ? "Hide suggestions" : "✦ Generate suggestions"}</button>
    </div>
    {open && <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
      {suggestions.length === 0 ? <p>No suggestions are configured for this app yet.</p> : suggestions.map((item) => {
        const key = active + ":" + item.title;
        const done = applied.includes(key);
        return <article key={key} style={{ border: "1px solid var(--line)", borderRadius: 10, padding: 12, display: "grid", gap: 7 }}>
          <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}><strong style={{ fontSize: 13 }}>{item.title}</strong><span className={item.priority === "High" ? "status pending" : "muted-tag"}>{item.priority} priority · {item.module}</span></div>
          <p style={{ margin: 0, fontSize: 12 }}>{item.detail}</p><small style={{ color: "var(--muted)" }}>{item.reason}</small>
          <div><button type="button" className="button-secondary" disabled={done} onClick={() => { onApply(item.module, item.title, item.detail); setApplied((previous) => [...previous, key]); }}>{done ? "Added to workspace ✓" : "Apply suggestion → " + item.module}</button></div>
        </article>;
      })}
    </div>}
  </section>;
}
