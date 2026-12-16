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

const REQUIRED_WEBHOOK_EVENTS = [
  "checkout.session.completed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
] as const;

export async function GET() {
  const blockers: string[] = [];
  let stripeAccount: { chargesEnabled: boolean; payoutsEnabled: boolean; detailsSubmitted: boolean } | null = null;
  let webhookEventsConfigured = false;
  const secret = process.env.STRIPE_SECRET_KEY;
  const webhookSecretConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET);
  const serviceRoleConfigured = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const missingPrices = REQUIRED_CAD_PRICES.filter((key) => !process.env[key]);

  if (!secret) {
    blockers.push("Add STRIPE_SECRET_KEY as a server-only Vercel environment variable.");
  } else {
    try {
      const stripe = new Stripe(secret);
      const account = await stripe.accounts.retrieve();
      stripeAccount = {
        chargesEnabled: account.charges_enabled,
        payoutsEnabled: account.payouts_enabled,
        detailsSubmitted: account.details_submitted,
      };
      if (!account.charges_enabled) blockers.push("Stripe has not enabled charges on this account.");
      if (!account.details_submitted) blockers.push("Complete Stripe account verification.");

      const configuredOrigin = process.env.VERCEL_ENV === "production" || !process.env.VERCEL_ENV
        ? process.env.NEXT_PUBLIC_APP_URL
        : process.env.VERCEL_URL ? "https://" + process.env.VERCEL_URL : undefined;
      if (configuredOrigin) {
        const origin = new URL(configuredOrigin).origin;
        const endpoints = await stripe.webhookEndpoints.list({ limit: 100 });
        const endpoint = endpoints.data.find(
          (item) => item.url === origin + "/api/stripe/webhook" && item.status === "enabled"
        );
        const enabledEvents = new Set<string>(endpoint?.enabled_events || []);
        webhookEventsConfigured = Boolean(
          endpoint && REQUIRED_WEBHOOK_EVENTS.every((event) => enabledEvents.has(event))
        );
      }
    } catch {
      blockers.push("Stripe account or webhook endpoint status could not be verified; check the server key and app URL.");
    }
  }

  if (!webhookSecretConfigured) blockers.push("Configure STRIPE_WEBHOOK_SECRET.");
  if (!webhookEventsConfigured) blockers.push("Register all four subscription webhook events on the enabled Stripe endpoint for this app URL.");
  if (!serviceRoleConfigured) blockers.push("Configure SUPABASE_SERVICE_ROLE_KEY as an encrypted, server-only Vercel variable.");
  if (missingPrices.length) blockers.push("Configure all five Canadian monthly Price IDs: " + missingPrices.join(", ") + ".");
  if (process.env.STRIPE_LIVE_CHARGES_ENABLED !== "true") blockers.push("Live checkout remains intentionally disabled until the owner enables it after testing.");

  const stripeBillingEnabled = Boolean(
    stripeAccount?.chargesEnabled &&
    stripeAccount.detailsSubmitted &&
    webhookSecretConfigured &&
    webhookEventsConfigured &&
    serviceRoleConfigured &&
    missingPrices.length === 0 &&
    process.env.STRIPE_LIVE_CHARGES_ENABLED === "true"
  );

  return NextResponse.json({
    stripeSecretConfigured: Boolean(secret),
    stripeWebhookConfigured: webhookSecretConfigured,
    stripeWebhookEventsConfigured: webhookEventsConfigured,
    supabaseServiceRoleConfigured: serviceRoleConfigured,
    canadianPricesConfigured: missingPrices.length === 0,
    stripeAccount,
    stripeBillingEnabled,
    liveExecutionEnabled: false,
    blockers,
    commerceLimitations: [
      "Marketplace seller onboarding and seller payouts are not implemented.",
      "Supplier ordering and automated purchases are not implemented.",
      "External marketplace publishing is not implemented.",
    ],
  }, { headers: { "Cache-Control": "no-store" } });
}
