import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRICE_ENV: Record<string, string> = {
  creator: "STRIPE_PRICE_CREATOR_PRO_CAD",
  business: "STRIPE_PRICE_BUSINESS_PRO_CAD",
  factory: "STRIPE_PRICE_FACTORY_PRO_CAD",
  wealth: "STRIPE_PRICE_WEALTH_PRO_CAD",
  property: "STRIPE_PRICE_PROPERTY_PRO_CAD",
};

export async function POST(request: Request) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Stripe billing is not configured on the server." }, { status: 503 });
  if (!secret.startsWith("sk_test_") && !secret.startsWith("sk_live_")) return NextResponse.json({ error: "Stripe secret key format is invalid." }, { status: 503 });
  if (secret.startsWith("sk_live_") && process.env.STRIPE_LIVE_CHARGES_ENABLED !== "true") return NextResponse.json({ error: "Live charges are disabled. Verify test-mode checkout, webhooks, tax settings, cancellations and refunds before enabling live payments." }, { status: 503 });
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in before starting checkout." }, { status: 401 });

  const body = await request.json().catch(() => ({}));
  const plan = typeof body.plan === "string" ? body.plan.toLowerCase() : "";
  const envName = PRICE_ENV[plan];
  if (!envName) return NextResponse.json({ error: "Choose a supported plan." }, { status: 400 });
  const priceId = process.env[envName];
  if (!priceId) return NextResponse.json({ error: `The ${plan} plan is not configured in Stripe yet.` }, { status: 503 });

  const priceResponse = await fetch(`https://api.stripe.com/v1/prices/${encodeURIComponent(priceId)}`, {
    headers: { Authorization: `Bearer ${secret}` }, cache: "no-store",
  });
  const configuredPrice = await priceResponse.json().catch(() => ({}));
  if (!priceResponse.ok || !configuredPrice.active || !configuredPrice.recurring || configuredPrice.currency !== "cad") {
    return NextResponse.json({ error: "The selected Stripe price must be active, recurring and denominated in CAD." }, { status: 409 });
  }

  const { data: workspace, error: workspaceError } = await supabase.from("workspaces")
    .select("id").eq("owner_id", user.id).order("created_at", { ascending: true }).limit(1).maybeSingle();
  if (workspaceError) return NextResponse.json({ error: workspaceError.message }, { status: 500 });
  if (!workspace) return NextResponse.json({ error: "Your cloud workspace is not ready. Sign in and retry after workspace sync." }, { status: 409 });

  const { data: currentSubscriptions, error: billingError } = await supabase.from("workspace_subscriptions")
    .select("stripe_customer_id,status,price_id").eq("user_id", user.id)
    .in("status", ["active", "trialing", "past_due"])
    .order("updated_at", { ascending: false }).limit(50);
  if (billingError) return NextResponse.json({ error: billingError.message }, { status: 500 });
  if ((currentSubscriptions ?? []).some((subscription) => subscription.price_id === priceId)) {
    return NextResponse.json({ error: "This account already has an active subscription for that product. Use Manage billing to change or cancel it." }, { status: 409 });
  }
  const { data: legacySubscription, error: legacyError } = await supabase.from("billing_subscriptions")
    .select("stripe_customer_id,status").eq("user_id", user.id).maybeSingle();
  if (legacyError) return NextResponse.json({ error: legacyError.message }, { status: 500 });
  const existingCustomerId = currentSubscriptions?.[0]?.stripe_customer_id || legacySubscription?.stripe_customer_id || null;

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  const form = new URLSearchParams();
  form.set("mode", "subscription");
  form.set("line_items[0][price]", priceId);
  form.set("line_items[0][quantity]", "1");
  form.set("client_reference_id", user.id);
  form.set("metadata[user_id]", user.id);
  form.set("metadata[workspace_id]", workspace.id);
  form.set("metadata[plan]", plan);
  form.set("subscription_data[metadata][user_id]", user.id);
  form.set("subscription_data[metadata][workspace_id]", workspace.id);
  form.set("subscription_data[metadata][plan]", plan);
  form.set("allow_promotion_codes", "true");
  form.set("billing_address_collection", "auto");
  form.set("success_url", `${siteUrl}/?billing=success&session_id={CHECKOUT_SESSION_ID}`);
  form.set("cancel_url", `${siteUrl}/?billing=cancelled`);
  if (existingCustomerId) form.set("customer", existingCustomerId);
  else if (user.email) form.set("customer_email", user.email);

  const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.url !== "string") {
    return NextResponse.json({ error: result.error?.message || "Stripe could not create the checkout session." }, { status: response.status === 429 ? 429 : 502 });
  }
  return NextResponse.json({ url: result.url }, { headers: { "Cache-Control": "no-store" } });
}
