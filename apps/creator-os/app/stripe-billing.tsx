"use client";

import { useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";

type Readiness = {
  stripeSecretConfigured: boolean;
  stripeWebhookConfigured: boolean;
  stripeWebhookEventsConfigured: boolean;
  supabaseServiceRoleConfigured: boolean;
  canadianPricesConfigured: boolean;
  stripeAccount: { chargesEnabled: boolean; payoutsEnabled: boolean; detailsSubmitted: boolean } | null;
  stripeBillingEnabled: boolean;
  blockers: string[];
  commerceLimitations: string[];
};

const PLANS = [
  { id: "creator_pro", name: "Creator Pro", price: "$14.99", description: "Creator tools and content workflows." },
  { id: "business_pro", name: "Business Pro", price: "$24.99", description: "Business operations and storefront management." },
  { id: "factory_pro", name: "Factory Pro", price: "$39.99", description: "App and product factory tools." },
  { id: "wealth_pro", name: "Wealth Pro", price: "$19.99", description: "Wealth research and portfolio tools." },
  { id: "property_pro", name: "Property Pro", price: "$29.99", description: "Property operations and management tools." },
] as const;

export default function StripeBilling() {
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [message, setMessage] = useState("Checking Stripe setup…");
  const [demoPlan, setDemoPlan] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/commerce/readiness", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not check Stripe.");
        if (active) {
          setReadiness(data);
          setMessage(data.stripeBillingEnabled
            ? "Canadian subscriptions are ready for checkout."
            : "Subscription checkout is safely locked until the remaining setup and tests are complete.");
        }
      })
      .catch((error) => {
        if (active) setMessage(error instanceof Error ? error.message : "Stripe status unavailable.");
      });
    return () => { active = false; };
  }, []);

  async function startCheckout(plan: string) {
    setBusyPlan(plan);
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
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + session.access_token,
          "Idempotency-Key": crypto.randomUUID(),
        },
        body: JSON.stringify({ plan }),
      });
      const data = await response.json();
      if (!response.ok || !data.url) throw new Error(data.error || "Stripe checkout is unavailable.");
      window.location.assign(data.url);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start Stripe checkout.");
      setBusyPlan(null);
    }
  }

  return <article className="surface" style={{ padding: 18, display: "grid", gap: 16 }}>
    <div>
      <div className="eyebrow">PAYMENTS & SUBSCRIPTIONS</div>
      <h3>Orchestrator plans</h3>
      <p className="page-subtitle">Canadian-dollar monthly subscriptions, processed through Stripe. Applicable tax is calculated at checkout.</p>
    </div>

    <div className="settings-grid">
      <div className="stat-card">
        <div className="stat-top"><span>Stripe server key</span></div>
        <div className="stat-value" style={{ fontSize: 16 }}>{readiness?.stripeSecretConfigured ? "Configured" : "Not configured"}</div>
      </div>
      <div className="stat-card">
        <div className="stat-top"><span>Charges enabled</span></div>
        <div className="stat-value" style={{ fontSize: 16 }}>{readiness?.stripeAccount ? (readiness.stripeAccount.chargesEnabled ? "Yes" : "No") : "Unverified"}</div>
      </div>
      <div className="stat-card">
        <div className="stat-top"><span>Account payouts</span></div>
        <div className="stat-value" style={{ fontSize: 16 }}>{readiness?.stripeAccount ? (readiness.stripeAccount.payoutsEnabled ? "Yes" : "No") : "Unverified"}</div>
      </div>
      <div className="stat-card">
        <div className="stat-top"><span>Webhook events</span></div>
        <div className="stat-value" style={{ fontSize: 16 }}>{readiness?.stripeWebhookEventsConfigured ? "Configured" : "Not ready"}</div>
      </div>
      <div className="stat-card">
        <div className="stat-top"><span>Supabase server key</span></div>
        <div className="stat-value" style={{ fontSize: 16 }}>{readiness?.supabaseServiceRoleConfigured ? "Configured" : "Missing"}</div>
      </div>
    </div>

    <div className="notice">
      <strong>{message}</strong>
      <p>Checkout requires a signed-in account, verified CAD subscription price, a working webhook and secure Supabase server access. Live payments remain disabled until all checks pass and the owner enables them.</p>
    </div>

    {readiness?.blockers?.length ? <details open>
      <summary>Subscription setup requirements ({readiness.blockers.length})</summary>
      <ul>{readiness.blockers.map((item) => <li key={item}>{item}</li>)}</ul>
    </details> : null}

    <div className="settings-grid">
      {PLANS.map((plan) => <section className="stat-card" key={plan.id} style={{ display: "grid", gap: 10, alignContent: "start" }}>
        <div className="stat-top"><span>{plan.name}</span><span>CAD / month</span></div>
        <div className="stat-value" style={{ fontSize: 26 }}>{plan.price}</div>
        <p className="page-subtitle">{plan.description}</p>
        <button className="button-primary" type="button" onClick={() => void startCheckout(plan.id)} disabled={!!busyPlan || !readiness?.stripeBillingEnabled}>
          {busyPlan === plan.id ? "Opening Stripe…" : "Choose " + plan.name}
        </button>
        <button className="button-secondary" type="button" onClick={() => { setDemoPlan(plan.id); setMessage(plan.name + " demo selected. No checkout was created and no payment was taken."); }}>
          Preview plan (demo only)
        </button>
      </section>)}
    </div>

    {demoPlan ? <div className="notice" role="status"><strong>Demo mode — {PLANS.find((plan) => plan.id === demoPlan)?.name}</strong><p>This is a local interface preview only. It does not contact Stripe, create a subscription, change account access, or record a payment. Real checkout remains separately locked until server credentials and webhook verification are complete.</p><button className="button-secondary" type="button" onClick={() => setDemoPlan(null)}>Close demo</button></div> : null}

    {readiness?.commerceLimitations?.length ? <details>
      <summary>Other commerce features not yet live</summary>
      <ul>{readiness.commerceLimitations.map((item) => <li key={item}>{item}</li>)}</ul>
    </details> : null}
  </article>;
}
