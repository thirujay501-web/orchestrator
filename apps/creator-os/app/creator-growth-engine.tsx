"use client";

import { useState } from "react";

type Item = { title: string; url: string; detail: string };
type Source = { id: string; name: string; free: boolean; items: Item[] };
type Result = { topic: string; generatedAt: string; summary: string; sources: Source[]; limitations: string[] };

export default function CreatorGrowthEngine() {
  const [topic, setTopic] = useState("Yu-Gi-Oh Master Duel");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function research(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || topic.trim().length < 2) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/growth-research?topic=${encodeURIComponent(topic.trim())}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Research request failed.");
      setResult(data);
    } catch (e) { setError(e instanceof Error ? e.message : "Research unavailable."); }
    finally { setBusy(false); }
  }
  return <section className="surface" style={{ padding: 18, marginTop: 18 }}>
    <div className="eyebrow">FREE CREATOR INTELLIGENCE</div>
    <h2 style={{ font: "600 17px 'Space Grotesk'", margin: "7px 0" }}>Creator Growth Engine</h2>
    <p style={{ color: "var(--muted)", fontSize: 11, lineHeight: 1.6 }}>Discover conversations, news coverage, background topics and Canada-wide search trends. Research only: this does not access private channel analytics or publish content.</p>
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
      <div className="notice"><strong>Research guardrails</strong><p>{result.limitations.join(" ")}</p></div>
    </div>}
  </section>;
}
