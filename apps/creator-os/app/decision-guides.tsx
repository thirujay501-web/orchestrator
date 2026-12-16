"use client";

import { useMemo, useState } from "react";

type Guide = {
  category: string;
  title: string;
  question: string;
  left: { name: string; best: string; pros: string[]; cons: string[] };
  right: { name: string; best: string; pros: string[]; cons: string[] };
  verdict: string;
  status: string;
};

const guides: Guide[] = [
  {
    category: "Infrastructure",
    title: "Supabase vs Neon",
    question: "Which database should power Orchestrator's live workspace?",
    left: { name: "Supabase", best: "Authentication + user-scoped app records", pros: ["Already used for Orchestrator sign-in and cloud records", "Integrated authentication and row-level security", "Avoids a risky data migration"], cons: ["Database and auth usage share one provider", "Requires correct per-user access policies"] },
    right: { name: "Neon", best: "PostgreSQL for separate services and workloads", pros: ["Serverless PostgreSQL with branching options", "Useful for analytics, background jobs or isolated services", "Can complement rather than replace Supabase"], cons: ["App connection and schema usage are not yet verified", "Does not replace Supabase Auth by itself"] },
    verdict: "Keep Supabase as the live app database and authentication provider for now. Add Neon for a specific workload only after its connection, migrations, access controls and backups are tested.",
    status: "Current architecture: Supabase active; Neon app usage pending verification"
  },
  {
    category: "AI",
    title: "Gemini vs Claude vs DeepSeek",
    question: "How should Orchestrator choose its AI models?",
    left: { name: "Gemini 2.5 Flash Lite", best: "Current low-cost default for everyday tasks", pros: ["Already connected through Vercel AI Gateway", "Low-cost model suitable for summaries and drafts", "Tested successfully in the current setup"], cons: ["Metered usage, even when inexpensive", "Quality varies by task; verify important outputs"] },
    right: { name: "Claude / DeepSeek", best: "Potential specialist alternatives after setup", pros: ["Can be benchmarked against Gemini on the same prompts", "A second provider can improve resilience", "Route complex tasks only when quality justifies cost"], cons: ["Provider credentials are not installed in the app", "No verified app-side fallback yet", "Pricing and availability must be checked before activation"] },
    verdict: "Keep Gemini as the only active model under the existing $5 project cap. Add Claude or DeepSeek only after credentials are secured and quality, latency and cost are compared on the same test set.",
    status: "Gemini active; Claude and DeepSeek inactive"
  },
  {
    category: "Storage",
    title: "Supabase Storage vs Cloudflare R2",
    question: "Where should business files and uploads live?",
    left: { name: "Supabase Storage", best: "Simple files tied to authenticated workspace users", pros: ["Can share Supabase auth and access policies", "Convenient for user-owned documents", "Fewer moving parts in the current app"], cons: ["Storage quotas and egress limits depend on plan", "Must configure private buckets and policies"] },
    right: { name: "Cloudflare R2", best: "Object storage for larger file libraries and exports", pros: ["S3-compatible object storage", "Useful for backups, media and generated exports", "Can separate file storage from relational records"], cons: ["App credentials and upload endpoint are not verified", "Requires signed uploads/downloads and access policies", "Bucket existence alone does not mean app integration is live"] },
    verdict: "Keep current records in Supabase. Use R2 for files only after server-side credentials, signed access, upload limits and restore tests are in place.",
    status: "Supabase records active; R2 bucket exists, app binding pending"
  },
  {
    category: "Operations",
    title: "Manual workflow vs automation",
    question: "When should Orchestrator act without a person?",
    left: { name: "Human-approved workflow", best: "Customer contact, money and irreversible actions", pros: ["Prevents accidental messages or charges", "Allows review of customer context", "Creates a clear approval trail"], cons: ["Requires a person to approve each action", "Slower for repetitive low-risk work"] },
    right: { name: "Automated execution", best: "Low-risk, reversible internal tasks", pros: ["Can run scheduled checks and reminders", "Reduces repetitive administration", "Can flag exceptions for review"], cons: ["Needs reliable backend jobs and monitoring", "Requires retries, audit logs and permission boundaries", "Must not silently contact customers or spend money"] },
    verdict: "Automate internal research, reminders and draft preparation first. Keep customer outreach, publishing, billing and purchases behind explicit approval until safeguards and audit logs are proven.",
    status: "Current automation module is a planner, not a running job scheduler"
  },
  {
    category: "Growth",
    title: "Organic leads vs paid advertising",
    question: "How should a small business acquire customers efficiently?",
    left: { name: "Organic acquisition", best: "Referrals, local search, useful content and partnerships", pros: ["Can start with little or no media spend", "Builds reputation and reusable content", "Good fit for local renovation work"], cons: ["Takes time to build momentum", "Requires consistent follow-up and measurement", "Results are not guaranteed"] },
    right: { name: "Paid acquisition", best: "Controlled tests after a proven offer and conversion path", pros: ["Can test demand and messages quickly", "Budget and audience can be bounded", "Useful once lead quality is measurable"], cons: ["Costs money before revenue is certain", "Poor targeting can waste budget", "Requires conversion tracking and landing-page quality"] },
    verdict: "Start with referrals, a clear service page, project proof and a tracked follow-up pipeline. Test paid ads only with a small, capped budget after measuring lead-to-quote and quote-to-sale rates.",
    status: "Strategic guidance; no campaign or ad spend is active"
  }
];

export default function DecisionGuides() {
  const [category, setCategory] = useState("All");
  const [expanded, setExpanded] = useState<string>("Supabase vs Neon");
  const categories = ["All", ...Array.from(new Set(guides.map((g) => g.category)))];
  const visible = useMemo(() => category === "All" ? guides : guides.filter((g) => g.category === category), [category]);
  return <section className="module-page">
    <div className="page-heading"><div><div className="eyebrow">WORKSPACE · RESEARCH & DECISIONS</div><h1>Guides & Intelligence</h1><p>Compare options side by side, understand trade-offs and choose the next practical step.</p></div><span className="status ready">5 decision guides</span></div>
    <div className="notice"><strong>How to read these guides</strong><p>Recommendations use the current Orchestrator setup and clearly marked implementation status. Cost and feature details can change; verify provider pricing and terms before purchasing or switching. These are decision aids, not live vendor quotes.</p></div>
    <div className="records-heading"><div><h2>Decision library</h2><p>Compare alternatives without losing sight of what is actually connected.</p></div><select aria-label="Filter guides" value={category} onChange={(e) => setCategory(e.target.value)}>{categories.map((c) => <option key={c}>{c}</option>)}</select></div>
    <div style={{ display: "grid", gap: 14 }}>
      {visible.map((g) => <article className="surface" key={g.title} style={{ padding: 18 }}>
        <button type="button" onClick={() => setExpanded(expanded === g.title ? "" : g.title)} aria-expanded={expanded === g.title} style={{ display: "flex", width: "100%", justifyContent: "space-between", gap: 12, textAlign: "left", border: 0, background: "transparent", color: "inherit", cursor: "pointer", padding: 0 }}>
          <span><span className="eyebrow">{g.category}</span><strong style={{ display: "block", fontSize: 17, marginTop: 5 }}>{g.title}</strong><span style={{ display: "block", color: "var(--muted)", fontSize: 12, marginTop: 5 }}>{g.question}</span></span><span aria-hidden="true">{expanded === g.title ? "−" : "+"}</span>
        </button>
        {expanded === g.title && <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(min(100%,260px),1fr))", gap: 12, marginTop: 16 }}>
            {[g.left, g.right].map((option) => <div key={option.name} style={{ border: "1px solid var(--line, var(--border))", borderRadius: 12, padding: 14, minWidth: 0 }}>
              <h3 style={{ margin: "0 0 5px", fontSize: 15 }}>{option.name}</h3><p style={{ color: "var(--muted)", fontSize: 12, margin: "0 0 12px" }}>Best for: {option.best}</p>
              <strong style={{ fontSize: 12 }}>Advantages</strong><ul style={{ margin: "6px 0 12px", paddingLeft: 18, fontSize: 12, lineHeight: 1.65 }}>{option.pros.map((p) => <li key={p}>{p}</li>)}</ul>
              <strong style={{ fontSize: 12 }}>Trade-offs</strong><ul style={{ margin: "6px 0 0", paddingLeft: 18, fontSize: 12, lineHeight: 1.65 }}>{option.cons.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>)}
          </div>
          <div className="notice" style={{ marginTop: 12 }}><strong>Orchestrator recommendation</strong><p>{g.verdict}</p><small style={{ color: "var(--muted)" }}>{g.status}</small></div>
        </>}
      </article>)}
    </div>
  </section>;
}
