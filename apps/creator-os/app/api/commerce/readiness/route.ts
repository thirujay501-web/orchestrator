import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const blockers = [
    "A production Stripe Checkout + Connect implementation with verified webhook processing is not yet installed.",
    "Seller onboarding, destination-charge transfers, refund and dispute workflows are not yet implemented.",
    "No supplier ordering adapter is connected to place and track real purchase orders.",
    "No external marketplace publishing and inventory synchronization adapter is connected.",
    "Owner authentication, explicit live-mode authorization, spending-ledger enforcement and emergency-stop persistence must be completed before background execution."
  ];

  return NextResponse.json({
    stripeSecretConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
    stripeWebhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
    stripeConnectConfigured: Boolean(process.env.STRIPE_CONNECT_CLIENT_ID),
    supplierAdapterConfigured: Boolean(process.env.SUPPLIER_ORDER_API_URL && process.env.SUPPLIER_ORDER_API_TOKEN),
    marketplaceAdapterConfigured: Boolean(process.env.MARKETPLACE_API_URL && process.env.MARKETPLACE_API_TOKEN),
    liveExecutionEnabled: false,
    blockers
  }, { headers: { "Cache-Control": "no-store" } });
}
