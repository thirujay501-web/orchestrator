"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";

type Readiness = {
  stripeSecretConfigured: boolean;
  stripeWebhookConfigured: boolean;
  stripeConnectConfigured: boolean;
  supplierAdapterConfigured: boolean;
  marketplaceAdapterConfigured: boolean;
  liveExecutionEnabled: false;
  blockers: string[];
};

const money = (value: number) => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number.isFinite(value) ? value : 0);
const Flag = ({ ok, children }: { ok: boolean; children: ReactNode }) => <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", padding: "9px 0", borderBottom: "1px solid var(--line)" }}><span>{children}</span><span className={`status ${ok ? "ready" : "pending"}`}>{ok ? "Configured" : "Not verified"}</span></div>;

export default function CommerceControlCenter() {
  const [mode, setMode] = useState<"live" | "simulation">("live");
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState("");
  const [price, setPrice] = useState("49.99");
  const [landed, setLanded] = useState("20");
  const [fees, setFees] = useState("8");
  const [fulfilment, setFulfilment] = useState("5");
  const [ads, setAds] = useState("2");
  const [returns, setReturns] = useState("1.5");

  const refresh = useCallback(async () => {
    setChecking(true);
    setError("");
    try {
      const response = await fetch("/api/commerce/readiness", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not check commerce readiness.");
      setReadiness(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Readiness check failed.");
      setReadiness(null);
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const simulation = useMemo(() => {
    const p = Math.max(0, Number(price) || 0);
    const variableCosts = Math.max(0, Number(landed) || 0) + Math.max(0, Number(fulfilment) || 0) + Math.max(0, Number(ads) || 0) + Math.max(0, Number(returns) || 0);
    const feeCost = p * Math.min(90, Math.max(0, Number(fees) || 0)) / 100;
    const profit = p - variableCosts - feeCost;
    const margin = p > 0 ? profit / p * 100 : 0;
    return { profit, margin, passes: p > 0 && margin >= 10 };
  }, [price, landed, fees, fulfilment, ads, returns]);

  return <section className="surface" style={{ padding: 18, display: "grid", gap: 14 }}>
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
      <div><div className="eyebrow">COMMERCE CONTROL PLANE</div><h3 style={{ margin: "5px 0" }}>Live Commerce & Simulation Lab</h3><p className="page-subtitle">Live operations and optional simulations are separate. This panel never charges, purchases, publishes or transfers funds.</p></div>
      <span className="status pending">Live execution locked</span>
    </div>
    <div className="record-fields">
      <label>Operating view<select value={mode} onChange={(e) => setMode(e.target.value as "live" | "simulation")}><option value="live">Live Commerce</option><option value="simulation">Simulation Lab (optional)</option></select></label>
      <button type="button" className="button-secondary" onClick={() => void refresh()} disabled={checking}>{checking ? "Checking…" : "Refresh connection checks"}</button>
    </div>
    {mode === "live" ? <>
      <div className="notice"><strong>Live mode is real, but not yet armed.</strong><p>Orchestrator can prepare for real commerce, but this codebase does not yet contain verified payment webhooks, seller onboarding and transfers, supplier order adapters or marketplace publishing adapters. Real-money actions stay disabled until those are implemented, tested and explicitly authorized.</p></div>
      <div>
        <Flag ok={Boolean(readiness?.stripeSecretConfigured)}>Website Stripe secret key</Flag>
        <Flag ok={Boolean(readiness?.stripeWebhookConfigured)}>Stripe webhook signing secret</Flag>
        <Flag ok={Boolean(readiness?.stripeConnectConfigured)}>Stripe Connect platform configuration</Flag>
        <Flag ok={Boolean(readiness?.supplierAdapterConfigured)}>Supplier ordering API adapter</Flag>
        <Flag ok={Boolean(readiness?.marketplaceAdapterConfigured)}>Marketplace publishing / inventory adapter</Flag>
      </div>
      {error && <p role="alert" className="page-subtitle">{error}</p>}
      {readiness?.blockers?.length ? <div className="notice"><strong>Live launch blockers</strong><ul>{readiness.blockers.map((item) => <li key={item}>{item}</li>)}</ul></div> : null}
      <div className="settings-grid">
        <div className="stat-card"><div className="stat-top"><span>Net margin floor</span></div><div className="stat-value">10%</div></div>
        <div className="stat-card"><div className="stat-top"><span>Per supplier order</span></div><div className="stat-value">{money(200)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Daily purchase cap</span></div><div className="stat-value">{money(500)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Cash reserve floor</span></div><div className="stat-value">{money(2000)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Unsold inventory cap</span></div><div className="stat-value">{money(2000)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Emergency stop</span></div><div className="stat-value" style={{ fontSize: 18 }}>Armed by default</div></div>
      </div>
      <p className="page-subtitle">The limits above are the owner's requested policy values, not proof that funds, inventory or provider balances are currently measured. Supplier card/bank payments and the $2,000 reserve need verified business-account data before enforcement can be trusted.</p>
    </> : <>
      <div className="notice"><strong>Optional simulation only</strong><p>Test a product's unit economics without contacting a supplier, creating a listing, charging a buyer or moving money. Results are estimates, not market evidence.</p></div>
      <div className="settings-grid">
        <label>Expected selling price (CAD)<input type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} /></label>
        <label>Landed product cost (CAD)<input type="number" min="0" step="0.01" value={landed} onChange={(e) => setLanded(e.target.value)} /></label>
        <label>Payment + marketplace fees (%)<input type="number" min="0" max="90" step="0.1" value={fees} onChange={(e) => setFees(e.target.value)} /></label>
        <label>Fulfilment / shipping (CAD)<input type="number" min="0" step="0.01" value={fulfilment} onChange={(e) => setFulfilment(e.target.value)} /></label>
        <label>Advertising per sale (CAD)<input type="number" min="0" step="0.01" value={ads} onChange={(e) => setAds(e.target.value)} /></label>
        <label>Returns / loss allowance (CAD)<input type="number" min="0" step="0.01" value={returns} onChange={(e) => setReturns(e.target.value)} /></label>
      </div>
      <div className="settings-grid">
        <div className="stat-card"><div className="stat-top"><span>Estimated net profit / unit</span></div><div className="stat-value">{money(simulation.profit)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Estimated net margin</span></div><div className="stat-value">{simulation.margin.toFixed(1)}%</div></div>
        <div className="stat-card"><div className="stat-top"><span>10% margin screen</span></div><div className="stat-value" style={{ fontSize: 18 }}>{simulation.passes ? "Passes estimate" : "Fails estimate"}</div></div>
      </div>
    </>}
  </section>;
}
