import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StripeObject = Record<string, any>;

function validSignature(raw: string, header: string, secret: string) {
  const parts = header.split(",").map(value => value.trim());
  const timestamp = parts.find(value => value.startsWith("t="))?.slice(2);
  const signatures = parts.filter(value => value.startsWith("v1=")).map(value => value.slice(3));
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;

  const expected = createHmac("sha256", secret)
    .update(timestamp + "." + raw, "utf8")
    .digest("hex");
  return signatures.some(signature => {
    if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
    const expectedBytes = Buffer.from(expected, "hex");
    const suppliedBytes = Buffer.from(signature, "hex");
    return expectedBytes.length === suppliedBytes.length &&
      timingSafeEqual(expectedBytes, suppliedBytes);
  });
}

function stripeId(value: unknown): string | null {
  if (typeof value === "string") return value;
  if (value && typeof value === "object" && typeof (value as StripeObject).id === "string") {
    return (value as StripeObject).id;
  }
  return null;
}

function subscriptionIdForEvent(type: string, object: StripeObject): string | null {
  if (type.startsWith("customer.subscription.")) return stripeId(object.id);
  if (type.startsWith("checkout.session.")) return stripeId(object.subscription);
  if (type.startsWith("invoice.")) {
    return stripeId(object.parent?.subscription_details?.subscription) ||
      stripeId(object.subscription) ||
      stripeId(object.lines?.data?.[0]?.parent?.subscription_item_details?.subscription);
  }
  return null;
}

async function stripeGet(path: string, secret: string, livemode: boolean): Promise<StripeObject> {
  const isLiveKey = secret.startsWith("sk_live_") || secret.startsWith("rk_live_");
  const isTestKey = secret.startsWith("sk_test_") || secret.startsWith("rk_test_");
  if ((!isLiveKey && !isTestKey) || isLiveKey !== livemode) {
    throw new Error("Stripe API key mode does not match the webhook event mode.");
  }
  const response = await fetch("https://api.stripe.com" + path, {
    method: "GET",
    headers: { Authorization: "Bearer " + secret },
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
  });
  const result = await response.json();
  if (!response.ok || !result?.id) {
    throw new Error("Could not retrieve a related Stripe resource (HTTP " + response.status + ").");
  }
  return result as StripeObject;
}

async function retrieveSubscription(id: string, secret: string, livemode: boolean) {
  return stripeGet("/v1/subscriptions/" + encodeURIComponent(id), secret, livemode);
}

async function subscriptionForRiskEvent(type: string, object: StripeObject, secret: string, livemode: boolean) {
  const chargeId = type === "charge.refunded" ? stripeId(object.id) : stripeId(object.charge);
  if (!chargeId) return null;

  const charge = type === "charge.refunded"
    ? object
    : await stripeGet("/v1/charges/" + encodeURIComponent(chargeId), secret, livemode);

  let invoice: StripeObject | null =
    charge.invoice && typeof charge.invoice === "object" ? charge.invoice as StripeObject : null;
  const invoiceId = stripeId(charge.invoice);
  if (!invoice && invoiceId) {
    invoice = await stripeGet("/v1/invoices/" + encodeURIComponent(invoiceId), secret, livemode);
  }
  if (invoice) return subscriptionIdForEvent("invoice.paid", invoice);

  const paymentIntentId = stripeId(charge.payment_intent);
  if (!paymentIntentId) return null;
  const paymentIntent = await stripeGet(
    "/v1/payment_intents/" + encodeURIComponent(paymentIntentId),
    secret,
    livemode,
  );
  const paymentInvoice = paymentIntent.invoice;
  if (paymentInvoice && typeof paymentInvoice === "object") {
    return subscriptionIdForEvent("invoice.paid", paymentInvoice as StripeObject);
  }
  const paymentInvoiceId = stripeId(paymentInvoice);
  if (!paymentInvoiceId) return null;
  const resolvedInvoice = await stripeGet(
    "/v1/invoices/" + encodeURIComponent(paymentInvoiceId),
    secret,
    livemode,
  );
  return subscriptionIdForEvent("invoice.paid", resolvedInvoice);
}

async function syncSubscription(admin: SupabaseClient<any, "public", "public", any, any>, subscription: StripeObject, eventCreated: number) {
  const metadata = subscription.metadata || {};
  const userId = metadata.user_id;
  const workspaceId = metadata.workspace_id;
  const appKey = metadata.app_key;
  const subscriptionId = stripeId(subscription.id);
  const customerId = stripeId(subscription.customer);
  const priceId = stripeId(subscription.items?.data?.[0]?.price);
  const validApps = ["creator", "business", "factory", "wealth", "property"];
  const validStatuses = ["incomplete", "incomplete_expired", "trialing", "active", "past_due", "canceled", "unpaid", "paused"];
  const status = validStatuses.includes(subscription.status) ? subscription.status : "incomplete";

  // This Stripe account can contain subscriptions outside Orchestrator.
  // Ignore those safely rather than making Stripe retry unrelated events forever.
  if (!userId && !workspaceId && !appKey) return { skipped: true };
  if (!userId || !workspaceId || !validApps.includes(appKey)) return { skipped: true };
  if (!subscriptionId || !customerId) {
    throw new Error("Orchestrator subscription is missing its Stripe identifiers.");
  }

  const workspace = await admin.from("workspaces")
    .select("id,owner_id")
    .eq("id", workspaceId)
    .maybeSingle();
  if (workspace.error || !workspace.data || workspace.data.owner_id !== userId) {
    throw new Error("Subscription workspace ownership could not be verified.");
  }

  const previous = await admin.from("workspace_subscriptions")
    .select("stripe_event_created")
    .eq("stripe_subscription_id", subscriptionId)
    .maybeSingle();
  if (previous.error) throw previous.error;
  if (previous.data && Number(eventCreated) < Number(previous.data.stripe_event_created)) {
    return { stale: true };
  }

  const periodEnd = Number(subscription.current_period_end);
  const saved = await admin.from("workspace_subscriptions").upsert({
    workspace_id: workspaceId,
    user_id: userId,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscriptionId,
    plan_key: appKey,
    status,
    price_id: priceId,
    current_period_end: Number.isFinite(periodEnd) && periodEnd > 0
      ? new Date(periodEnd * 1000).toISOString()
      : null,
    cancel_at_period_end: subscription.cancel_at_period_end === true,
    stripe_event_created: Number(eventCreated) || 0,
    updated_at: new Date().toISOString(),
  }, { onConflict: "stripe_subscription_id" });
  if (saved.error) throw saved.error;

  const entitlement = await admin.from("workspace_entitlements").upsert({
    workspace_id: workspaceId,
    user_id: userId,
    app_key: appKey,
    source_subscription_id: subscriptionId,
    status: status === "active" || status === "trialing" ? "active" : "inactive",
    updated_at: new Date().toISOString(),
  }, { onConflict: "workspace_id,app_key,source_subscription_id" });
  if (entitlement.error) throw entitlement.error;

  return { stale: false };
}

const SUPPORTED_EVENTS = new Set([
  "checkout.session.completed",
  "checkout.session.async_payment_succeeded",
  "checkout.session.async_payment_failed",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "customer.subscription.paused",
  "customer.subscription.resumed",
  "invoice.paid",
  "invoice.payment_failed",
  "invoice.payment_action_required",
  "charge.refunded",
  "charge.dispute.created",
  "radar.early_fraud_warning.created",
]);

export async function POST(request: NextRequest) {
  const signingSecret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!signingSecret || !url || !serviceKey) {
    return NextResponse.json({ error: "Billing webhook is not configured." }, { status: 503 });
  }

  const raw = await request.text();
  const signature = request.headers.get("stripe-signature") || "";
  if (!validSignature(raw, signature, signingSecret)) {
    return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });
  }

  let event: StripeObject;
  try {
    event = JSON.parse(raw);
  } catch {
    return NextResponse.json({ error: "Invalid event body." }, { status: 400 });
  }
  if (typeof event.id !== "string" || typeof event.type !== "string" ||
      !event.data?.object || typeof event.livemode !== "boolean") {
    return NextResponse.json({ error: "Malformed Stripe event." }, { status: 400 });
  }

  const object = event.data.object as StripeObject;
  const objectId = stripeId(object.id);
  const admin = createClient<any>(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const inserted = await admin.from("stripe_webhook_events").insert({
    id: event.id,
    type: event.type,
    object_id: objectId,
    event_created: Number(event.created) || 0,
    livemode: event.livemode,
    processed_at: null,
    last_error: null,
  });

  if (inserted.error && inserted.error.code !== "23505") {
    return NextResponse.json({ error: "Could not record Stripe event." }, { status: 500 });
  }
  if (inserted.error?.code === "23505") {
    const prior = await admin.from("stripe_webhook_events")
      .select("processed_at")
      .eq("id", event.id)
      .maybeSingle();
    if (prior.error) return NextResponse.json({ error: "Could not inspect Stripe event status." }, { status: 500 });
    if (prior.data?.processed_at) return NextResponse.json({ received: true, duplicate: true });
    // An earlier attempt failed before completion. Re-run the idempotent upserts below.
  }

  try {
    if (SUPPORTED_EVENTS.has(event.type)) {
      let subscription: StripeObject | null = null;
      if (event.type.startsWith("customer.subscription.")) {
        subscription = object;
      } else {
        const subscriptionId = subscriptionIdForEvent(event.type, object);
        if (subscriptionId) {
          const secret = process.env.STRIPE_SECRET_KEY?.trim();
          if (!secret) throw new Error("STRIPE_SECRET_KEY is required to reconcile Checkout and invoice events.");
          subscription = await retrieveSubscription(subscriptionId, secret, event.livemode);
        }
      }

      if (subscription) await syncSubscription(admin, subscription, Number(event.created) || 0);

      if (["charge.refunded", "charge.dispute.created", "radar.early_fraud_warning.created"].includes(event.type)) {
        const secret = process.env.STRIPE_SECRET_KEY?.trim();
        if (!secret) throw new Error("STRIPE_SECRET_KEY is required to resolve the subscription behind a risk event.");
        const relatedSubscriptionId = await subscriptionForRiskEvent(event.type, object, secret, event.livemode);
        if (relatedSubscriptionId) {
          // Resolve the canonical Subscription, but keep risk events audit-only:
          // no automatic entitlement revocation, refund, or payout is performed.
          await retrieveSubscription(relatedSubscriptionId, secret, event.livemode);
          const linked = await admin.from("stripe_webhook_events")
            .update({ related_subscription_id: relatedSubscriptionId })
            .eq("id", event.id);
          if (linked.error) throw linked.error;
        }
      }
    }

    const marked = await admin.from("stripe_webhook_events")
      .update({ processed_at: new Date().toISOString(), last_error: null })
      .eq("id", event.id);
    if (marked.error) throw marked.error;
    return NextResponse.json({ received: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Webhook processing failed.";
    await admin.from("stripe_webhook_events")
      .update({ last_error: message.slice(0, 1000) })
      .eq("id", event.id);
    return NextResponse.json({ error: "Stripe event processing failed. Stripe can retry delivery." }, { status: 500 });
  }
}
