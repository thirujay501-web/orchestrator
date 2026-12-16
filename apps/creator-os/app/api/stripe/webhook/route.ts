import { NextRequest, NextResponse } from "next/server";
import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const secret = process.env.STRIPE_SECRET_KEY;
  const signingSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const signature = request.headers.get("stripe-signature");

  if (!secret || !signingSecret || !supabaseUrl || !serviceKey || !signature) {
    return NextResponse.json({ error: "Stripe webhook is not fully configured." }, { status: 503 });
  }

  const stripe = new Stripe(secret);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await request.text(), signature, signingSecret);
  } catch {
    return NextResponse.json({ error: "Invalid Stripe webhook signature." }, { status: 400 });
  }

  const admin = createClient(supabaseUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Claim the event before processing. A null processed_at means a previous
  // attempt may have crashed; Stripe retries are allowed to resume it.
  const claimed = await admin.from("stripe_webhook_events").insert({
    id: event.id,
    type: event.type,
    processed_at: null,
  });
  if (claimed.error && claimed.error.code !== "23505") {
    return NextResponse.json({ error: "Could not claim Stripe webhook event." }, { status: 500 });
  }
  if (claimed.error?.code === "23505") {
    const prior = await admin.from("stripe_webhook_events")
      .select("processed_at")
      .eq("id", event.id)
      .maybeSingle();
    if (prior.error) return NextResponse.json({ error: "Could not read Stripe webhook event state." }, { status: 500 });
    if (prior.data?.processed_at) return NextResponse.json({ received: true, duplicate: true });
  }

  try {
    let subscription: Stripe.Subscription | null = null;
    let userId: string | null = null;

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      userId = session.metadata?.orchestrator_user_id || session.client_reference_id || null;
      if (session.mode === "subscription" && session.subscription) {
        const subscriptionId = typeof session.subscription === "string"
          ? session.subscription
          : session.subscription.id;
        subscription = await stripe.subscriptions.retrieve(subscriptionId);
      }
    } else if (event.type.startsWith("customer.subscription.")) {
      subscription = event.data.object as Stripe.Subscription;
      userId = subscription.metadata?.orchestrator_user_id || null;
    }

    if (subscription) {
      if (!userId) {
        const existing = await admin.from("billing_subscriptions")
          .select("user_id")
          .eq("stripe_subscription_id", subscription.id)
          .maybeSingle();
        if (existing.error) throw existing.error;
        userId = existing.data?.user_id || null;
      }

      if (userId) {
        const customerId = typeof subscription.customer === "string"
          ? subscription.customer
          : subscription.customer.id;
        const firstItem = subscription.items.data[0];
        const currentPeriodEnd = firstItem?.current_period_end;
        const saved = await admin.rpc("upsert_billing_subscription_from_stripe", {
          p_user_id: userId,
          p_stripe_customer_id: customerId,
          p_stripe_subscription_id: subscription.id,
          p_status: subscription.status,
          p_price_id: firstItem?.price.id || null,
          p_current_period_end: currentPeriodEnd
            ? new Date(currentPeriodEnd * 1000).toISOString()
            : null,
          p_cancel_at_period_end: subscription.cancel_at_period_end,
          p_event_created: event.created,
        });
        if (saved.error) throw saved.error;
      }
    }

    const completed = await admin.from("stripe_webhook_events")
      .update({ processed_at: new Date().toISOString() })
      .eq("id", event.id);
    if (completed.error) throw completed.error;

    return NextResponse.json({ received: true });
  } catch {
    // Leave processed_at null so Stripe can safely retry this event.
    return NextResponse.json({ error: "Webhook processing failed; Stripe can retry this event." }, { status: 500 });
  }
}
