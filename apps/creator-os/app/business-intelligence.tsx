"use client";

import { useState } from "react";

type Data = {
  generatedAt: string;
  location: { name: string; region?: string; country?: string; unavailable?: boolean };
  weather: Array<{ date: string; highC: number; lowC: number; precipitationChance: number | null }>;
  currency: { base: string; date: string; rates: Record<string, number> } | null;
  canadianHolidays: Array<{ date: string; localName: string; name: string }>;
  repository: { name: string; url: string; stars: number; openIssues: number; lastPush: string; branch: string } | null;
  notes: string[];
};

export default function BusinessIntelligence() {
  const [location, setLocation] = useState("Toronto");
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function refresh(event?: React.FormEvent) {
    event?.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/business-intel?location=${encodeURIComponent(location.trim() || "Toronto")}&base=CAD`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Business intelligence is unavailable.");
      setData(result);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load public business data."); }
    finally { setBusy(false); }
  }

  return <section className="surface" style={{ padding: 18, marginTop: 18 }}>
    <div className="eyebrow">FREE BUSINESS DATA</div>
    <h2 style={{ font: "600 17px 'Space Grotesk'", margin: "7px 0" }}>Business Intelligence</h2>
    <p style={{ color: "var(--muted)", fontSize: 11, lineHeight: 1.6 }}>Weather planning for site work, CAD exchange references, Canadian statutory holiday dates and public repository health. Uses free public APIs without provider keys.</p>
    <form onSubmit={refresh} style={{ display: "flex", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
      <input aria-label="City for weather forecast" value={location} onChange={e => setLocation(e.target.value)} maxLength={80} placeholder="City or town" style={{ flex: "1 1 180px", minWidth: 0, border: "1px solid var(--line)", borderRadius: 8, padding: 10, background: "var(--bg)", color: "var(--text)" }} />
      <button className="button-primary" disabled={busy}>{busy ? "Refreshing…" : "Load free business data"}</button>
    </form>
    {error && <p role="alert" style={{ color: "#e6a4b0", fontSize: 11, marginTop: 10 }}>{error}</p>}
    {!data && !busy && <p style={{ color: "var(--muted)", fontSize: 11, marginTop: 12 }}>Load the latest public data when you need it.</p>}
    {data && <div style={{ display: "grid", gap: 12, marginTop: 16 }}>
      <div className="integration-grid">
        <article className="integration-card" style={{ alignItems: "flex-start", flexDirection: "column" }}>
          <strong>5-day weather · {data.location.name}</strong>
          {data.weather.length ? data.weather.map(day => <p key={day.date} style={{ fontSize: 11, borderTop: "1px solid var(--line)", paddingTop: 7, width: "100%" }}>{day.date}: {day.highC}° / {day.lowC}°C · rain chance {day.precipitationChance == null ? "n/a" : day.precipitationChance + "%"}</p>) : <p style={{ fontSize: 11 }}>Forecast unavailable for this location.</p>}
        </article>
        <article className="integration-card" style={{ alignItems: "flex-start", flexDirection: "column" }}>
          <strong>Reference FX · CAD base</strong>
          {data.currency ? <><p style={{ fontSize: 11 }}>As of {data.currency.date}</p>{Object.entries(data.currency.rates).map(([code,rate]) => <p key={code} style={{ fontSize: 12 }}>1 CAD = {rate} {code}</p>)}</> : <p style={{ fontSize: 11 }}>Exchange-rate feed unavailable.</p>}
        </article>
        <article className="integration-card" style={{ alignItems: "flex-start", flexDirection: "column" }}>
          <strong>Upcoming Canadian holidays</strong>
          {data.canadianHolidays.length ? data.canadianHolidays.slice(0,6).map(day => <p key={day.date} style={{ fontSize: 11, borderTop: "1px solid var(--line)", paddingTop: 7, width: "100%" }}>{day.date} · {day.localName || day.name}</p>) : <p style={{ fontSize: 11 }}>Holiday feed unavailable.</p>}
        </article>
        <article className="integration-card" style={{ alignItems: "flex-start", flexDirection: "column" }}>
          <strong>Orchestrator repository</strong>
          {data.repository ? <><p style={{ fontSize: 11 }}>{data.repository.stars} stars · {data.repository.openIssues} open issues</p><p style={{ fontSize: 11 }}>Last push: {new Date(data.repository.lastPush).toLocaleDateString()} · {data.repository.branch}</p><a href={data.repository.url} target="_blank" rel="noreferrer" style={{ color: "#c6b4f5", fontSize: 11 }}>View public repository ↗</a></> : <p style={{ fontSize: 11 }}>GitHub metadata unavailable.</p>}
        </article>
      </div>
      <div className="notice"><strong>Data limitations</strong><p>{data.notes.join(" ")}</p></div>
    </div>}
  </section>;
}
