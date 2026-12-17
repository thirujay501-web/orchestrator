"use client";

import { useEffect, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";

type BillingPlan = { key: string; configured: boolean; name?: string; description?: string; currency?: string; unitAmount?: number | null; interval?: string; intervalCount?: number };

export default function PricingClient() {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    return url && key ? createBrowserClient(url, key) : null;
  }, []);
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [checkoutEnabled, setCheckoutEnabled] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [selectedPlan, setSelectedPlan] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setSelectedPlan(params.get("plan") || "");
    fetch("/api/billing/plans", { cache: "no-store" }).then((response) => response.json()).then((data) => {
      setPlans(data.plans ?? []);
      setCheckoutEnabled(Boolean(data.checkoutEnabled));
      if (data.message) setMessage(data.message);
    }).catch(() => setMessage("Subscription pricing is temporarily unavailable."));
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setUser(data.user ?? null));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => setUser(session?.user ?? null));
    return () => subscription.unsubscribe();
  }, [supabase]);

  async function sendSignInLink() {
    if (!supabase || !email.trim() || !selectedPlan || busy) return;
    setBusy(true); setMessage("");
    try {
      const next = `/pricing?plan=${encodeURIComponent(selectedPlan)}`;
      const { error } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
      });
      if (error) throw error;
      setMessage("A secure sign-in link has been sent. Open it on this device, then continue to checkout.");
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not send sign-in link."); }
    finally { setBusy(false); }
  }

  async function checkout(plan: string) {
    if (!user) { setSelectedPlan(plan); return; }
    if (!checkoutEnabled || busy) return;
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/billing/checkout", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ plan }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Checkout is unavailable.");
      window.location.assign(data.url);
    } catch (e) { setMessage(e instanceof Error ? e.message : "Could not open checkout."); }
    finally { setBusy(false); }
  }

  return <main style={{ minHeight: "100vh", padding: "44px 22px", background: "#080d17", color: "#f5f7fb" }}>
    <div style={{ maxWidth: 1080, margin: "0 auto" }}>
      <a href="/" style={{ color: "#8ca8ca", textDecoration: "none", fontSize: 12 }}>← Orchestrator workspace</a>
      <div style={{ marginTop: 34, textAlign: "center" }}>
        <div style={{ color: "#8ca8ca", letterSpacing: 3, fontSize: 10 }}>ORCHESTRATOR · CANADA</div>
        <h1 style={{ font: "600 clamp(30px,5vw,48px) 'Space Grotesk'", margin: "12px 0" }}>One workspace. Five business engines.</h1>
        <p style={{ color: "#9aa7ba", maxWidth: 680, margin: "0 auto", lineHeight: 1.7 }}>Choose the Orchestrator module that fits your operation. Prices are billed monthly in Canadian dollars.</p>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(205px,1fr))", gap: 13, marginTop: 34 }}>
        {plans.map((plan) => <article key={plan.key} style={{ border: "1px solid #263349", background: "#101827", borderRadius: 14, padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
          <div style={{ color: "#8ca8ca", fontSize: 10, letterSpacing: 2 }}>{plan.key.toUpperCase()} PRO</div>
          <h2 style={{ font: "600 18px 'Space Grotesk'", margin: 0 }}>{plan.name || plan.key}</h2>
          <div style={{ font: "600 28px 'Space Grotesk'" }}>
            {plan.configured && plan.unitAmount != null
              ? new Intl.NumberFormat("en-CA", { style: "currency", currency: (plan.currency || "CAD").toUpperCase() }).format(plan.unitAmount / 100)
              : "Unavailable"}
            {plan.configured && plan.interval ? <span style={{ color: "#9aa7ba", fontSize: 11, fontWeight: 400 }}> / {plan.interval}</span> : null}
          </div>
          <p style={{ color: "#9aa7ba", fontSize: 12, lineHeight: 1.6, minHeight: 56 }}>{plan.description || "Orchestrator business software subscription."}</p>
          {plan.configured && checkoutEnabled
            ? <button type="button" onClick={() => void checkout(plan.key)} disabled={busy} style={{ border: 0, borderRadius: 9, padding: "11px 12px", background: "#d8e5f6", color: "#101827", fontWeight: 700, cursor: "pointer" }}>{busy ? "Please wait…" : user ? "Subscribe" : "Sign in to subscribe"}</button>
            : <span style={{ color: "#d4a96a", fontSize: 11 }}>Purchases are not open yet</span>}
        </article>)}
      </div>
      {selectedPlan && !user && checkoutEnabled && <section style={{ maxWidth: 460, margin: "22px auto 0", padding: 18, border: "1px solid #263349", background: "#101827", borderRadius: 14 }}>
        <h2 style={{ font: "600 17px 'Space Grotesk'", marginTop: 0 }}>Sign in to continue</h2>
        <p style={{ color: "#9aa7ba", fontSize: 12 }}>We will email a secure sign-in link. After signing in, return here to confirm the {selectedPlan} subscription.</p>
        <form onSubmit={(event) => { event.preventDefault(); void sendSignInLink(); }} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" style={{ flex: "1 1 210px", minWidth: 0, border: "1px solid #34435a", borderRadius: 8, padding: 11, background: "#080d17", color: "#f5f7fb" }} />
          <button type="submit" disabled={busy} style={{ border: 0, borderRadius: 8, padding: "11px 14px", background: "#d8e5f6", color: "#101827", fontWeight: 700 }}>{busy ? "Sending…" : "Send sign-in link"}</button>
        </form>
      </section>}
      {selectedPlan && user && checkoutEnabled && <section style={{ maxWidth: 460, margin: "22px auto 0", padding: 18, border: "1px solid #263349", background: "#101827", borderRadius: 14 }}>
        <h2 style={{ font: "600 17px 'Space Grotesk'", marginTop: 0 }}>Ready to subscribe?</h2>
        <p style={{ color: "#9aa7ba", fontSize: 12 }}>Signed in as {user.email}. Confirm to open secure Stripe Checkout for {selectedPlan}.</p>
        <button type="button" disabled={busy} onClick={() => void checkout(selectedPlan)} style={{ border: 0, borderRadius: 8, padding: "11px 14px", background: "#d8e5f6", color: "#101827", fontWeight: 700 }}>{busy ? "Opening checkout…" : "Continue to secure checkout"}</button>
      </section>}
      {message && <p role="status" style={{ color: "#d4a96a", fontSize: 12, textAlign: "center", maxWidth: 720, margin: "20px auto" }}>{message}</p>}
      <div style={{ color: "#78869a", fontSize: 10, lineHeight: 1.7, maxWidth: 720, textAlign: "center", margin: "34px auto 0" }}>Subscriptions are processed by Stripe. Access is enabled only after a verified payment/subscription webhook. Review the product scope and billing terms before purchasing. Taxes, cancellation, refunds and service terms must be configured and reviewed before live sales are enabled.</div>
    </div>
  </main>;
}
