import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "../../_lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const prices: Record<string, string | undefined> = {
  creator: process.env.STRIPE_PRICE_CREATOR_PRO_CAD,
  business: process.env.STRIPE_PRICE_BUSINESS_PRO_CAD,
  factory: process.env.STRIPE_PRICE_FACTORY_PRO_CAD,
  wealth: process.env.STRIPE_PRICE_WEALTH_PRO_CAD,
  property: process.env.STRIPE_PRICE_PROPERTY_PRO_CAD,
};

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return NextResponse.json({ error: "Sign in before starting a subscription." }, { status: 401 });
  let body: { appKey?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const appKey = typeof body.appKey === "string" ? body.appKey : "";
  if (!Object.prototype.hasOwnProperty.call(prices, appKey)) return NextResponse.json({ error: "Unknown product." }, { status: 400 });
  const price = prices[appKey];
  if (!price) return NextResponse.json({ error: "This product's CAD subscription price is not configured." }, { status: 503 });

  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Stripe is not configured on the server." }, { status: 503 });
  const liveEnabled = process.env.STRIPE_LIVE_CHARGES_ENABLED === "true";
  if (liveEnabled && !secret.startsWith("sk_live_")) return NextResponse.json({ error: "Live billing is enabled but the Stripe key is not a live-mode key." }, { status: 503 });
  if (!liveEnabled && !secret.startsWith("sk_test_")) return NextResponse.json({ error: "Live charges remain disabled. Configure a Stripe test-mode secret and test-mode price IDs before checkout can be tested." }, { status: 503 });

  let { data: workspace, error } = await auth.supabase.from("workspaces")
    .select("id").eq("owner_id", auth.user.id).limit(1).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load the billing workspace." }, { status: 502 });
  if (!workspace) {
    const slug = "personal-" + auth.user.id.slice(0, 8) + "-" + crypto.randomUUID().slice(0, 8);
    const created = await auth.supabase.from("workspaces")
      .insert({ name: "Personal workspace", slug, owner_id: auth.user.id })
      .select("id").single();
    if (created.error) return NextResponse.json({ error: "Could not create the billing workspace." }, { status: 502 });
    workspace = created.data;
  }

  if (!workspace?.id) return NextResponse.json({ error: "Billing workspace is unavailable." }, { status: 502 });

  const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const form = new URLSearchParams();
  form.set("ui_mode", "hosted_page");
  form.set("mode", "subscription");
  form.set("billing_address_collection", "auto");
  form.set("phone_number_collection[enabled]", "true");
  form.set("automatic_tax[enabled]", "false");
  form.set("allow_promotion_codes", "true");
  form.set("payment_method_collection", "always");
  form.set("submit_type", "auto");
  form.set("saved_payment_method_options[payment_method_save]", "enabled");
  form.set("integration_identifier", "hosted_web_0001");
  form.set("origin_context", "web");
  form.set("line_items[0][price]", price);
  form.set("line_items[0][quantity]", "1");
  form.set("success_url", origin + "/?billing=success&session_id={CHECKOUT_SESSION_ID}");
  form.set("cancel_url", origin + "/?billing=cancelled");
  form.set("client_reference_id", auth.user.id);
  form.set("metadata[user_id]", auth.user.id);
  form.set("metadata[workspace_id]", workspace.id);
  form.set("metadata[app_key]", appKey);
  form.set("subscription_data[metadata][user_id]", auth.user.id);
  form.set("subscription_data[metadata][workspace_id]", workspace.id);
  form.set("subscription_data[metadata][app_key]", appKey);

  try {
    const response = await fetch("https://api.stripe.com/v1/checkout/sessions", {
      method: "POST",
      headers: { Authorization: "Bearer " + secret, "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const data = await response.json();
    if (!response.ok || !data.url) return NextResponse.json({ error: data.error?.message || "Stripe could not create a Checkout session.", providerStatus: response.status }, { status: response.status === 429 ? 429 : 502 });
    return NextResponse.json({ url: data.url, mode: liveEnabled ? "live" : "test" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not reach Stripe Checkout." }, { status: 502 });
  }
}
