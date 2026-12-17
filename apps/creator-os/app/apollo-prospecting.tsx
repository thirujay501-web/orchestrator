"use client";

import { useEffect, useState } from "react";

type Prospect = { id: string; firstName: string; lastNameObfuscated: string; title: string; organizationName: string; organizationWebsite: string; city: string; state: string; country: string; hasEmail: boolean; hasDirectPhone: string };
export default function ApolloProspecting() {
  const [connected, setConnected] = useState(false);
  const [titles, setTitles] = useState("Owner, Founder, CEO, Managing Director");
  const [location, setLocation] = useState("Ontario, Canada");
  const [people, setPeople] = useState<Prospect[]>([]);
  const [total, setTotal] = useState(0);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const [message, setMessage] = useState("Checking Apollo connection…");

  useEffect(() => {
    fetch("/api/apollo/status", { cache: "no-store" }).then(async (r) => {
      const data = await r.json();
      setConnected(Boolean(data.connected));
      setMessage(data.connected ? "Apollo API connected. Prospect search is ready." : data.error || "Add APOLLO_API_KEY to Vercel to connect Apollo.");
    }).catch(() => setMessage("Apollo connection status could not be checked."));
  }, []);

  async function search() {
    setBusy(true); setMessage("Searching Apollo…"); setPeople([]); setSaved([]);
    try {
      const response = await fetch("/api/apollo/people", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ titles: titles.split(",").map((v) => v.trim()).filter(Boolean), location, perPage: 15 }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Apollo search failed.");
      setPeople(data.people ?? []); setTotal(data.total ?? 0);
      setMessage((data.people ?? []).length ? `Found ${data.total} matches. Search results do not reveal emails or phone numbers; enrich separately if needed.` : "No matching prospects found. Broaden the titles or location.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Apollo search failed."); }
    finally { setBusy(false); }
  }

  async function saveToCrm(person: Prospect) {
    setBusy(true);
    try {
      const response = await fetch("/api/crm/leads", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
        companyName: person.organizationName,
        contactName: [person.firstName, person.lastNameObfuscated].filter(Boolean).join(" "),
        website: person.organizationWebsite,
        source: "Apollo",
        stage: "new",
        consentBasis: "unknown",
        notes: `Apollo person ID: ${person.id}. Role: ${person.title || "Not supplied"}. Location: ${[person.city, person.state, person.country].filter(Boolean).join(", ")}. Not contacted. Confirm a lawful CASL basis before any commercial electronic message.`,
      }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save prospect to CRM.");
      setSaved((current) => [...current, person.id]);
      setMessage(`Saved ${person.firstName} at ${person.organizationName} to CRM. No outreach was sent.`);
    } catch (error) { setMessage(error instanceof Error ? error.message : "CRM save failed."); }
    finally { setBusy(false); }
  }

  return <section className="module-page">
    <div className="page-heading"><div><div className="eyebrow">SALES INTELLIGENCE</div><h1>Apollo Prospecting</h1><p>Find business decision-makers and move selected prospects into your Orchestrator CRM.</p></div><span className="muted-tag">{connected ? "Apollo connected" : "Setup required"}</span></div>
    <div className="surface" style={{ padding: 20, marginBottom: 18 }}>
      <div className="section-head"><div><h2>Find qualified prospects</h2><p>People API search is a no-credit search endpoint. Enrichment can use credits and is a separate step.</p></div><a href="https://app.apollo.io/#/settings/integrations/api" target="_blank" rel="noreferrer">Apollo API settings ↗</a></div>
      {!connected && <p role="status">Set <code>APOLLO_API_KEY</code> in Vercel Project Settings → Environment Variables, then redeploy. Keep it server-side; never use a NEXT_PUBLIC_ prefix.</p>}
      <label style={{ display: "block", margin: "12px 0 6px" }}>Target job titles</label>
      <input value={titles} onChange={(e) => setTitles(e.target.value)} style={{ width: "100%" }} placeholder="Owner, Founder, CEO" />
      <label style={{ display: "block", margin: "12px 0 6px" }}>Company headquarters location</label>
      <input value={location} onChange={(e) => setLocation(e.target.value)} style={{ width: "100%" }} placeholder="Ontario, Canada" />
      <button className="button-primary" disabled={!connected || busy || !titles.trim() || !location.trim()} onClick={() => void search()} style={{ marginTop: 12 }}>Search Apollo</button>
      <p role="status" style={{ marginBottom: 0 }}>{message}</p>
    </div>
    {people.length > 0 && <div className="surface" style={{ padding: 18 }}>
      <div className="section-head"><div><h2>Prospect matches</h2><p>{people.length} displayed · {total} total matching records</p></div><span className="muted-tag">Review before outreach</span></div>
      {people.map((person) => <article key={person.id} style={{ borderTop: "1px solid var(--border, #293241)", padding: "14px 0", display: "flex", gap: 12, justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
        <div><strong>{person.firstName} {person.lastNameObfuscated}</strong><p style={{ margin: "4px 0" }}>{person.title || "Role not listed"} · {person.organizationName}</p><small style={{ color: "var(--muted, #87909f)" }}>{[person.city, person.state, person.country].filter(Boolean).join(", ")} · {person.hasEmail ? "Email available for enrichment" : "No email indicated"}</small></div>
        <button disabled={busy || saved.includes(person.id)} onClick={() => void saveToCrm(person)}>{saved.includes(person.id) ? "Saved to CRM" : "Save to CRM"}</button>
      </article>)}
    </div>}
    <p style={{ color: "var(--muted, #87909f)", fontSize: 12, marginTop: 12 }}>Apollo search results do not include email addresses or phone numbers. Saving a prospect does not establish consent. Keep outreach disabled until the applicable Canadian CASL basis, sender identification, and unsubscribe handling are recorded.</p>
  </section>;
}