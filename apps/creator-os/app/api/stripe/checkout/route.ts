import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PRICE_ENV: Record<string, string> = {
  creator_pro: "STRIPE_PRICE_CREATOR_PRO_CAD",
  business_pro: "STRIPE_PRICE_BUSINESS_PRO_CAD",
  factory_pro: "STRIPE_PRICE_FACTORY_PRO_CAD",
  wealth_pro: "STRIPE_PRICE_WEALTH_PRO_CAD",
  property_pro: "STRIPE_PRICE_PROPERTY_PRO_CAD",
};

export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_SECRET_KEY;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!secret || !supabaseUrl || !supabaseKey || !serviceKey || !webhookSecret) {
    return NextResponse.json({ error: "Stripe billing is not fully configured on this deployment." }, { status: 503 });
  }

  const idempotencyKey = request.headers.get("idempotency-key") || "";
  if (!/^[a-zA-Z0-9_-]{8,255}$/.test(idempotencyKey)) {
    return NextResponse.json({ error: "A valid checkout idempotency key is required." }, { status: 400 });
  }

  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return NextResponse.json({ error: "Sign in to Orchestrator before starting checkout." }, { status: 401 });

  const supabase = createClient(supabaseUrl, supabaseKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) {
    return NextResponse.json({ error: "Your sign-in session is invalid or expired." }, { status: 401 });
  }

  let body: { plan?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid checkout request." }, { status: 400 });
  }

  const plan = typeof body.plan === "string" ? body.plan : "";
  const priceEnv = PRICE_ENV[plan];
  const priceId = priceEnv ? process.env[priceEnv] : undefined;
  if (!priceEnv || !priceId) {
    return NextResponse.json({ error: "That Orchestrator CAD subscription plan is not configured." }, { status: 400 });
  }

  const existing = await supabase.from("billing_subscriptions")
    .select("stripe_customer_id,status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (existing.error) {
    return NextResponse.json({ error: "Could not verify your current subscription. Please try again." }, { status: 503 });
  }
  if (existing.data && ["active", "trialing", "past_due", "unpaid", "incomplete"].includes(existing.data.status)) {
    return NextResponse.json({
      error: "You already have a subscription on this account. Manage or cancel the current plan before starting another.",
    }, { status: 409 });
  }

  try {
    const stripe = new Stripe(secret);
    const account = await stripe.accounts.retrieve();
    const isLiveKey = secret.startsWith("sk_live_") || secret.startsWith("rk_live_");
    const isTestKey = secret.startsWith("sk_test_") || secret.startsWith("rk_test_");

    if (isLiveKey && (!account.charges_enabled || process.env.STRIPE_LIVE_CHARGES_ENABLED !== "true")) {
      return NextResponse.json({ error: "Live checkout is locked until the owner enables it after successful testing." }, { status: 403 });
    }
    if (!isLiveKey && (!isTestKey || process.env.STRIPE_TEST_CHECKOUT_ENABLED !== "true")) {
      return NextResponse.json({ error: "Test checkout is disabled until test credentials and the test flag are configured." }, { status: 403 });
    }

    const price = await stripe.prices.retrieve(priceId, { expand: ["product"] });
    const product = typeof price.product === "string"
      ? await stripe.products.retrieve(price.product)
      : price.product;
    if ("deleted" in product) {
      return NextResponse.json({ error: "The configured Stripe product is no longer active." }, { status: 409 });
    }
    if (
      !price.active ||
      price.currency !== "cad" ||
      price.recurring?.interval !== "month" ||
      product.metadata.orchestrator_plan !== plan
    ) {
      return NextResponse.json({ error: "The configured Stripe price does not match this active Canadian monthly plan." }, { status: 409 });
    }

    const configuredOrigin = process.env.VERCEL_ENV === "production" || !process.env.VERCEL_ENV
      ? process.env.NEXT_PUBLIC_APP_URL
      : process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : undefined;
    const origin = configuredOrigin ? new URL(configuredOrigin).origin : new URL(request.url).origin;
    const webhookEndpoints = await stripe.webhookEndpoints.list({ limit: 100 });
    const webhookEndpoint = webhookEndpoints.data.find(
      (endpoint) => endpoint.url === origin + "/api/stripe/webhook" && endpoint.status === "enabled"
    );
    const requiredWebhookEvents = [
      "checkout.session.completed",
      "customer.subscription.created",
      "customer.subscription.updated",
      "customer.subscription.deleted",
    ] as const;
    const enabledEvents = new Set<string>(webhookEndpoint?.enabled_events || []);
    const missingWebhookEvents = requiredWebhookEvents.filter((event) => !enabledEvents.has(event));
    if (!webhookEndpoint || missingWebhookEvents.length) {
      return NextResponse.json({
        error: "The Stripe webhook endpoint is not ready. Deploy the handler and enable all four subscription events before accepting subscriptions.",
      }, { status: 503 });
    }

    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      ...(existing.data?.stripe_customer_id
        ? { customer: existing.data.stripe_customer_id }
        : { customer_email: user.email || undefined }),
      client_reference_id: user.id,
      metadata: { orchestrator_user_id: user.id, plan, currency: "cad" },
      subscription_data: { metadata: { orchestrator_user_id: user.id, plan, currency: "cad" } },
      automatic_tax: { enabled: true },
      billing_address_collection: "required",
      tax_id_collection: { enabled: true },
      success_url: origin + "/?billing=success&session_id={CHECKOUT_SESSION_ID}",
      cancel_url: origin + "/?billing=cancelled",
      allow_promotion_codes: true,
    }, { idempotencyKey });

    if (!session.url) return NextResponse.json({ error: "Stripe did not return a checkout URL." }, { status: 502 });
    return NextResponse.json({ url: session.url }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({
      error: "Stripe could not create checkout. Verify the server key, CAD price, tax setup and account configuration.",
    }, { status: 502 });
  }
}
