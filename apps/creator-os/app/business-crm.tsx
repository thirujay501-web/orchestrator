"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Lead = {
  id: string;
  company_name: string;
  contact_name: string | null;
  email: string | null;
  website: string | null;
  source: string;
  stage: "new" | "qualified" | "proposal" | "won" | "lost";
  consent_basis: string;
  consent_evidence: string | null;
  unsubscribed_at: string | null;
  next_action: string | null;
  next_action_at: string | null;
  estimated_value_cad: number | null;
  created_at: string;
};

const stages = ["new", "qualified", "proposal", "won", "lost"] as const;
const consentOptions = [
  { value: "unknown", label: "Not confirmed — no marketing send" },
  { value: "express", label: "Express consent documented" },
  { value: "implied_business", label: "Implied business consent — verify conditions" },
  { value: "existing_relationship", label: "Existing relationship — verify eligibility" },
  { value: "inquiry_response", label: "Response to customer inquiry only" },
  { value: "not_applicable", label: "No electronic marketing planned" },
];

export default function BusinessCRM() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [company, setCompany] = useState("");
  const [contact, setContact] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [source, setSource] = useState("Manual research");
  const [consentBasis, setConsentBasis] = useState("unknown");
  const [consentEvidence, setConsentEvidence] = useState("");
  const [estimatedValue, setEstimatedValue] = useState("");
  const [nextAction, setNextAction] = useState("");

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/crm/leads", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "CRM is unavailable.");
      setLeads(data.leads ?? []);
    } catch (e) { setError(e instanceof Error ? e.message : "Could not load CRM leads."); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const counts = useMemo(() => Object.fromEntries(stages.map((stage) => [stage, leads.filter((lead) => lead.stage === stage).length])), [leads]);
  const pipelineValue = useMemo(() => leads.filter((lead) => !["won", "lost"].includes(lead.stage)).reduce((sum, lead) => sum + Number(lead.estimated_value_cad ?? 0), 0), [leads]);

  async function addLead(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/crm/leads", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ companyName: company, contactName: contact, email, website, source, consentBasis, consentEvidence, estimatedValueCad: estimatedValue, nextAction }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not add this lead.");
      setCompany(""); setContact(""); setEmail(""); setWebsite(""); setConsentBasis("unknown"); setConsentEvidence(""); setEstimatedValue(""); setNextAction("");
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : "Could not add this lead."); }
    finally { setBusy(false); }
  }

  async function updateLead(id: string, updates: Record<string, unknown>) {
    setError("");
    try {
      const response = await fetch("/api/crm/leads", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...updates }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not update lead.");
      setLeads((current) => current.map((lead) => lead.id === id ? data.lead : lead));
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update lead."); }
  }

  return <section className="surface" style={{ padding: 18, marginTop: 18 }}>
    <div className="eyebrow">CUSTOMER ACQUISITION</div>
    <h2 style={{ font: "600 18px 'Space Grotesk'", margin: "7px 0" }}>Business CRM & Sales Pipeline</h2>
    <p style={{ color: "var(--muted)", fontSize: 11, lineHeight: 1.6 }}>Track prospects, deal stages, next actions and documented contact permissions. Leads are private to your workspace owner. No marketing messages are sent from this CRM.</p>
    <div className="stat-grid" style={{ marginTop: 13 }}>
      {stages.map((stage) => <article className="stat-card" key={stage}><div className="stat-top"><span>{stage[0].toUpperCase() + stage.slice(1)}</span></div><div className="stat-value">{counts[stage] ?? 0}</div></article>)}
      <article className="stat-card"><div className="stat-top"><span>Open pipeline value</span></div><div className="stat-value">{new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 0 }).format(pipelineValue)}</div></article>
    </div>
    <form onSubmit={addLead} style={{ display: "grid", gap: 9, marginTop: 15 }}>
      <strong style={{ fontSize: 13 }}>Add a prospect</strong>
      <div className="record-fields">
        <input required value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Company name" aria-label="Company name" />
        <input value={contact} onChange={(e) => setContact(e.target.value)} placeholder="Contact name" aria-label="Contact name" />
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Business email (optional)" aria-label="Business email" />
        <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="Website (optional)" aria-label="Website" />
        <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Lead source" aria-label="Lead source" />
        <input type="number" min="0" step="0.01" value={estimatedValue} onChange={(e) => setEstimatedValue(e.target.value)} placeholder="Estimated value · CAD" aria-label="Estimated value CAD" />
        <input value={nextAction} onChange={(e) => setNextAction(e.target.value)} placeholder="Next action / follow-up" aria-label="Next action" />
        <select value={consentBasis} onChange={(e) => setConsentBasis(e.target.value)} aria-label="Contact consent basis">{consentOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>
      </div>
      {!["unknown", "not_applicable"].includes(consentBasis) && <textarea required value={consentEvidence} onChange={(e) => setConsentEvidence(e.target.value)} placeholder="Record the consent evidence, source, date or reason this message is permitted." aria-label="Consent evidence" rows={2} />}
      <div style={{ display: "flex", justifyContent: "flex-end" }}><button className="button-primary" type="submit" disabled={busy}>{busy ? "Saving…" : "＋ Add prospect"}</button></div>
    </form>
    {error && <p role="alert" style={{ color: "#e6a4b0", fontSize: 11, marginTop: 10 }}>{error}</p>}
    <div style={{ display: "grid", gap: 8, marginTop: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}><strong style={{ fontSize: 13 }}>Prospect pipeline</strong><span style={{ color: "var(--muted)", fontSize: 10 }}>{leads.length} records</span></div>
      {leads.length === 0 ? <div className="empty-state"><strong>No prospects yet</strong><p>Add a verified business prospect to start the pipeline.</p></div> : leads.map((lead) => <article key={lead.id} className="record-row surface" style={{ alignItems: "flex-start" }}>
        <div className="record-main" style={{ minWidth: 0 }}>
          <strong>{lead.company_name}</strong>
          <p>{[lead.contact_name, lead.email, lead.website].filter(Boolean).join(" · ") || "No contact details"}</p>
          <small>Source: {lead.source} · {lead.estimated_value_cad == null ? "Value not estimated" : new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number(lead.estimated_value_cad))}</small>
          {lead.next_action && <p style={{ marginTop: 5 }}>Next: {lead.next_action}{lead.next_action_at ? " · " + new Date(lead.next_action_at).toLocaleDateString("en-CA") : ""}</p>}
          <small>Contact basis: {consentOptions.find((item) => item.value === lead.consent_basis)?.label ?? lead.consent_basis}{lead.unsubscribed_at ? " · Unsubscribed" : ""}</small>
        </div>
        <div style={{ display: "grid", gap: 6, minWidth: 130 }}>
          <select value={lead.stage} onChange={(e) => void updateLead(lead.id, { stage: e.target.value })} aria-label={"Pipeline stage for " + lead.company_name}>{stages.map((stage) => <option key={stage} value={stage}>{stage}</option>)}</select>
          {lead.email && <button type="button" className="button-secondary" disabled={!!lead.unsubscribed_at} onClick={() => void updateLead(lead.id, { unsubscribed: true })}>{lead.unsubscribed_at ? "Unsubscribed" : "Mark unsubscribed"}</button>}
        </div>
      </article>)}
    </div>
    <p style={{ color: "var(--muted)", fontSize: 10, lineHeight: 1.6, marginTop: 12 }}>Canadian anti-spam rules generally require consent, sender identification and a working unsubscribe mechanism for commercial electronic messages. A public business email is not blanket consent. Verify the legal basis for each contact before sending anything.</p>
  </section>;
}
