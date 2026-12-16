"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

type Readiness = {
  stripeSecretConfigured: boolean;
  stripeWebhookConfigured: boolean;
  stripeAccount: { chargesEnabled: boolean; payoutsEnabled: boolean; detailsSubmitted: boolean } | null;
  stripeBillingEnabled: boolean;
  blockers: string[];
};

export default function StripeBilling() {
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Checking Stripe setup…");

  useEffect(() => {
    let active = true;
    fetch("/api/commerce/readiness", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not check Stripe.");
        if (active) {
          setReadiness(data);
          setMessage(data.stripeBillingEnabled ? "Stripe billing is enabled." : "Stripe is installed; live billing remains locked.");
        }
      })
      .catch((error) => { if (active) setMessage(error instanceof Error ? error.message : "Stripe status unavailable."); });
    return () => { active = false; };
  }, []);

  async function startCheckout() {
    setBusy(true);
    setMessage("");
    try {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (!url || !key) throw new Error("Sign-in is not configured for this deployment.");
      const supabase = createClient(url, key);
      const { data: { session }, error } = await supabase.auth.getSession();
      if (error || !session?.access_token) throw new Error("Sign in to Orchestrator before starting checkout.");
      const response = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + session.access_token, "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ plan: "creator_pro" }),
      });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Stripe checkout is unavailable.");
      window.location.assign(data.url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start Stripe checkout.");
      setBusy(false);
    }
  }

  return <article className="surface" style={{ padding: 18, display: "grid", gap: 12 }}>
    <div><div className="eyebrow">PAYMENTS & SUBSCRIPTIONS</div><h3>Stripe billing</h3><p className="page-subtitle">Secure hosted checkout for Orchestrator subscriptions. Payment details stay on Stripe.</p></div>
    <div className="settings-grid">
      <div className="stat-card"><div className="stat-top"><span>Stripe server key</span></div><div className="stat-value" style={{ fontSize: 16 }}>{readiness?.stripeSecretConfigured ? "Configured" : "Not configured"}</div></div>
      <div className="stat-card"><div className="stat-top"><span>Charges enabled</span></div><div className="stat-value" style={{ fontSize: 16 }}>{readiness?.stripeAccount ? (readiness.stripeAccount.chargesEnabled ? "Yes" : "No") : "Unverified"}</div></div>
      <div className="stat-card"><div className="stat-top"><span>Seller payouts</span></div><div className="stat-value" style={{ fontSize: 16 }}>{readiness?.stripeAccount ? (readiness.stripeAccount.payoutsEnabled ? "Yes" : "No") : "Unverified"}</div></div>
    </div>
    <div className="notice"><strong>{message}</strong><p>Checkout is available only when a recurring Stripe Price ID is configured, the customer is signed in, and the account passes the server-side safety checks. Live mode also requires explicit owner enablement.</p></div>
    {readiness?.blockers?.length ? <details><summary>Setup requirements ({readiness.blockers.length})</summary><ul>{readiness.blockers.map((item) => <li key={item}>{item}</li>)}</ul></details> : null}
    <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
      <button className="button-primary" type="button" onClick={() => void startCheckout()} disabled={busy || !readiness?.stripeBillingEnabled}>{busy ? "Opening Stripe…" : "Upgrade to Pro with Stripe"}</button>
      <span className="page-subtitle">Checkout stays locked until Stripe and the deployment are configured.</span>
    </div>
  </article>;
}
