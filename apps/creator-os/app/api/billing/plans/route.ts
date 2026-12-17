import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PLAN_ENV = {
  creator: "STRIPE_PRICE_CREATOR_PRO_CAD",
  business: "STRIPE_PRICE_BUSINESS_PRO_CAD",
  factory: "STRIPE_PRICE_FACTORY_PRO_CAD",
  wealth: "STRIPE_PRICE_WEALTH_PRO_CAD",
  property: "STRIPE_PRICE_PROPERTY_PRO_CAD",
} as const;

export async function GET() {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return NextResponse.json({ plans: [], configured: false, checkoutEnabled: false, message: "Stripe server credentials are not configured." });
  const plans = await Promise.all(Object.entries(PLAN_ENV).map(async ([key, envName]) => {
    const priceId = process.env[envName];
    if (!priceId) return { key, configured: false };
    const response = await fetch(`https://api.stripe.com/v1/prices/${encodeURIComponent(priceId)}?expand[]=product`, {
      headers: { Authorization: `Bearer ${secret}` }, cache: "no-store",
    });
    const price = await response.json().catch(() => ({}));
    if (!response.ok || !price.active || !price.recurring || price.currency !== "cad") return { key, configured: false, message: "Price must be active, recurring and denominated in CAD." };
    const product = typeof price.product === "object" ? price.product : null;
    return {
      key,
      configured: true,
      name: product?.name || (key[0].toUpperCase() + key.slice(1)),
      description: product?.description || "",
      currency: price.currency,
      unitAmount: price.unit_amount ?? null,
      interval: price.recurring.interval,
      intervalCount: price.recurring.interval_count,
    };
  }));
  const checkoutEnabled = secret.startsWith("sk_test_") || (secret.startsWith("sk_live_") && process.env.STRIPE_LIVE_CHARGES_ENABLED === "true");
  return NextResponse.json({ plans, configured: plans.some((plan) => plan.configured), checkoutEnabled, message: checkoutEnabled ? null : "Live checkout is disabled until test-mode checkout, webhook reconciliation, tax settings, cancellation and refund flows are verified." }, { headers: { "Cache-Control": "no-store" } });
}
