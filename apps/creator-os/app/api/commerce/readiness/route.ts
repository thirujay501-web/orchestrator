import { NextResponse } from "next/server";
import Stripe from "stripe";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REQUIRED_CAD_PRICES = [
  "STRIPE_PRICE_CREATOR_PRO_CAD",
  "STRIPE_PRICE_BUSINESS_PRO_CAD",
  "STRIPE_PRICE_FACTORY_PRO_CAD",
  "STRIPE_PRICE_WEALTH_PRO_CAD",
  "STRIPE_PRICE_PROPERTY_PRO_CAD",
] as const;

export async function GET() {
  const blockers: string[] = [];
  let stripeAccount: { chargesEnabled: boolean; payoutsEnabled: boolean; detailsSubmitted: boolean } | null = null;
  const secret = process.env.STRIPE_SECRET_KEY;

  if (!secret) {
    blockers.push("Add STRIPE_SECRET_KEY to the Vercel server environment.");
  } else {
    try {
      const stripe = new Stripe(secret);
      const account = await stripe.accounts.retrieve();
      stripeAccount = {
        chargesEnabled: account.charges_enabled,
        payoutsEnabled: account.payouts_enabled,
        detailsSubmitted: account.details_submitted,
      };
      if (!account.charges_enabled) blockers.push("Stripe has not enabled charges on this account; complete Stripe verification.");
      if (!account.payouts_enabled) blockers.push("Stripe payouts are not enabled; complete payout verification and add a bank account.");
    } catch {
      blockers.push("Stripe account status could not be verified. Check the server key and Stripe account.");
    }
  }

  if (!process.env.STRIPE_WEBHOOK_SECRET) blockers.push("Configure STRIPE_WEBHOOK_SECRET and register the subscription webhook events.");
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) blockers.push("Configure SUPABASE_SERVICE_ROLE_KEY for secure webhook entitlement updates.");
  const missingPrices = REQUIRED_CAD_PRICES.filter((key) => !process.env[key]);
  if (missingPrices.length) blockers.push("Configure the Canadian recurring Price IDs: " + missingPrices.join(", ") + ".");
  blockers.push("Marketplace seller onboarding, destination charges, seller payouts, supplier ordering and public marketplace publishing are separate features and remain disabled until implemented and tested.");

  return NextResponse.json({
    stripeSecretConfigured: Boolean(secret),
    stripeWebhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
    stripeConnectConfigured: Boolean(process.env.STRIPE_CONNECT_CLIENT_ID),
    stripeAccount,
    stripeBillingEnabled: Boolean(stripeAccount?.chargesEnabled && process.env.STRIPE_LIVE_CHARGES_ENABLED === "true"),
    supplierAdapterConfigured: Boolean(process.env.SUPPLIER_ORDER_API_URL && process.env.SUPPLIER_ORDER_API_TOKEN),
    marketplaceAdapterConfigured: Boolean(process.env.MARKETPLACE_API_URL && process.env.MARKETPLACE_API_TOKEN),
    liveExecutionEnabled: false,
    blockers
  }, { headers: { "Cache-Control": "no-store" } });
}
