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
  if (!secret || !supabaseUrl || !supabaseKey) {
    return NextResponse.json({ error: "Stripe billing is not configured on this deployment." }, { status: 503 });
  }

  const idempotencyKey = request.headers.get("idempotency-key") || "";
  if (!/^[a-zA-Z0-9_-]{8,255}$/.test(idempotencyKey)) {
    return NextResponse.json({ error: "A valid checkout idempotency key is required." }, { status: 400 });
  }

  const authorization = request.headers.get("authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!token) return NextResponse.json({ error: "Sign in to Orchestrator before starting checkout." }, { status: 401 });

  const supabase = createClient(supabaseUrl, supabaseKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user }, error: authError } = await supabase.auth.getUser(token);
  if (authError || !user) return NextResponse.json({ error: "Your sign-in session is invalid or expired." }, { status: 401 });

  let body: { plan?: string };
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid checkout request." }, { status: 400 }); }
  const priceEnv = body.plan ? PRICE_ENV[body.plan] : undefined;
  const priceId = priceEnv ? process.env[priceEnv] : undefined;
  if (!priceEnv || !priceId) return NextResponse.json({ error: "That Orchestrator CAD subscription plan is not configured yet." }, { status: 400 });

  try {
    const stripe = new Stripe(secret);
    const account = await stripe.accounts.retrieve();
    const isLiveKey = secret.startsWith("sk_live_") || secret.startsWith("rk_live_");
    const isTestKey = secret.startsWith("sk_test_") || secret.startsWith("rk_test_");
    if (isLiveKey && (!account.charges_enabled || process.env.STRIPE_LIVE_CHARGES_ENABLED !== "true")) {
      return NextResponse.json({ error: "Live checkout is locked. Test the billing flow and explicitly enable live billing when ready." }, { status: 403 });
    }
    if (!isLiveKey && (!isTestKey || process.env.STRIPE_TEST_CHECKOUT_ENABLED !== "true")) {
      return NextResponse.json({ error: "Test checkout is disabled until STRIPE_TEST_CHECKOUT_ENABLED is enabled." }, { status: 403 });
    }

    const configuredOrigin = process.env.NEXT_PUBLIC_APP_URL;
    const origin = configuredOrigin ? new URL(configuredOrigin).origin : new URL(request.url).origin;
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: priceId, quantity: 1 }],
      customer_email: user.email || undefined,
      client_reference_id: user.id,
      metadata: { orchestrator_user_id: user.id, plan: body.plan!, currency: "cad" },
      subscription_data: { metadata: { orchestrator_user_id: user.id, plan: body.plan!, currency: "cad" } },
      automatic_tax: { enabled: true },
      billing_address_collection: "required",
      success_url: origin + "/?billing=success&session_id={CHECKOUT_SESSION_ID}",
      cancel_url: origin + "/?billing=cancelled",
      allow_promotion_codes: true,
    }, { idempotencyKey });
    if (!session.url) return NextResponse.json({ error: "Stripe did not return a checkout URL." }, { status: 502 });
    return NextResponse.json({ url: session.url }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Stripe could not create checkout. Check the Stripe key, CAD Price ID, tax configuration and account settings." }, { status: 502 });
  }
}
