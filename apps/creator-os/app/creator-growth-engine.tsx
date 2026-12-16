"use client";

import { useState } from "react";

type Item = { title: string; url: string; detail: string };
type Source = { id: string; name: string; free: boolean; items: Item[] };
type Result = { topic: string; generatedAt: string; summary: string; sources: Source[]; limitations: string[] };

export default function CreatorGrowthEngine() {
  const [topic, setTopic] = useState("Yu-Gi-Oh Master Duel");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [plan, setPlan] = useState("");
  const [error, setError] = useState("");
  async function research(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || topic.trim().length < 2) return;
    setBusy(true); setError(""); setPlan("");
    try {
      const response = await fetch(`/api/growth-research?topic=${encodeURIComponent(topic.trim())}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Research request failed.");
      setResult(data);
    } catch (e) { setError(e instanceof Error ? e.message : "Research unavailable."); }
    finally { setBusy(false); }
  }
  async function createPlan() {
    if (!result || aiBusy) return;
    setAiBusy(true); setError("");
    try {
      const signals = result.sources.flatMap(source => source.items.slice(0, 5).map(item => `[${source.name}] ${item.title} — ${item.detail} — ${item.url}`)).slice(0, 18).join("\n");
      const response = await fetch("/api/ai", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: "google/gemini-2.5-flash-lite", messages: [{ role: "user", content:
          `Create a practical YouTube growth pack for this channel topic: "${result.topic}". Use the public research signals below as inspiration, not proof of demand. Do not invent analytics, search volumes or audience statistics. Tailor examples to Yu-Gi-Oh! TCG / Master Duel when relevant. Provide: (1) 5 clickable but honest video titles, (2) 5 opening hooks, (3) one 45–60 second short-form script, (4) 3 thumbnail concepts described in words, (5) a 7-day publishing calendar, (6) one community post and CTA, (7) what to validate before production. Keep it specific and actionable.\n\nResearch signals:\n${signals}`
        }] })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Gemini could not create the plan.");
      setPlan(data.answer);
    } catch (e) { setError(e instanceof Error ? e.message : "AI plan unavailable."); }
    finally { setAiBusy(false); }
  }
  return <section className="surface" style={{ padding: 18, marginTop: 18 }}>
    <div className="eyebrow">FREE CREATOR INTELLIGENCE</div>
    <h2 style={{ font: "600 17px 'Space Grotesk'", margin: "7px 0" }}>Creator Growth Engine</h2>
    <p style={{ color: "var(--muted)", fontSize: 11, lineHeight: 1.6 }}>Find public conversations, news coverage, background topics and Canada-wide search trends, then ask Gemini to turn those signals into a practical content plan.</p>
    <form onSubmit={research} style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 13 }}>
      <input value={topic} onChange={e => setTopic(e.target.value)} maxLength={100} aria-label="Research topic" placeholder="Enter a niche or video topic" style={{ flex: "1 1 220px", minWidth: 0, border: "1px solid var(--line)", borderRadius: 8, padding: 11, background: "var(--bg)", color: "var(--text)" }} />
      <button className="button-primary" disabled={busy || topic.trim().length < 2}>{busy ? "Researching…" : "Find content opportunities"}</button>
    </form>
    {error && <p role="alert" style={{ color: "#e6a4b0", fontSize: 11, marginTop: 10 }}>{error}</p>}
    {result && <div style={{ marginTop: 16 }}>
      <p style={{ color: "var(--green)", fontSize: 11 }}>{result.summary}</p>
      <div className="integration-grid">
        {result.sources.map(source => <article key={source.id} className="integration-card" style={{ alignItems: "flex-start", flexDirection: "column" }}>
          <div style={{ display: "flex", justifyContent: "space-between", width: "100%", gap: 8 }}><strong style={{ fontSize: 11 }}>{source.name}</strong><span className="status ready">Free · public</span></div>
          {source.items.length ? source.items.map((item,i) => <div key={item.url + i} style={{ borderTop: "1px solid var(--line)", paddingTop: 8, width: "100%" }}>
            <a href={item.url} target="_blank" rel="noreferrer" style={{ color: "#c6b4f5", fontSize: 11, lineHeight: 1.45 }}>{item.title}</a>
            <p style={{ color: "var(--muted)", fontSize: 9, marginTop: 4 }}>{item.detail}</p>
          </div>) : <p style={{ color: "var(--muted)", fontSize: 10 }}>No results returned by this source right now.</p>}
        </article>)}
      </div>
      <button className="button-primary" onClick={createPlan} disabled={aiBusy} style={{ marginTop: 14 }}>{aiBusy ? "Creating with Gemini…" : "Turn research into a content plan"}</button>
      {plan && <article className="surface" style={{ marginTop: 14, padding: 16, whiteSpace: "pre-wrap", lineHeight: 1.6 }}><strong>Gemini content plan</strong><p style={{ fontSize: 12, marginTop: 10 }}>{plan}</p></article>}
      <div className="notice"><strong>Research guardrails</strong><p>{result.limitations.join(" ")} AI generation is metered through the existing project spend cap; no automatic publishing occurs.</p></div>
    </div>}
  </section>;
}
