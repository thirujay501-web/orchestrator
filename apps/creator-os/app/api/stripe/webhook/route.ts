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
    const payload = await request.text();
    event = stripe.webhooks.constructEvent(payload, signature, signingSecret);
  } catch {
    return NextResponse.json({ error: "Invalid Stripe webhook signature." }, { status: 400 });
  }

  const admin = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const seen = await admin.from("stripe_webhook_events").select("id").eq("id", event.id).maybeSingle();
  if (seen.error) return NextResponse.json({ error: "Webhook event ledger is unavailable." }, { status: 500 });
  if (seen.data) return NextResponse.json({ received: true, duplicate: true });

  try {
    let subscription: Stripe.Subscription | null = null;
    let userId: string | null = null;

    if (event.type === "checkout.session.completed") {
      const session = event.data.object as Stripe.Checkout.Session;
      userId = session.metadata?.orchestrator_user_id || session.client_reference_id || null;
      if (session.mode === "subscription" && session.subscription) {
        const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription.id;
        subscription = await stripe.subscriptions.retrieve(subscriptionId);
      }
    } else if (event.type.startsWith("customer.subscription.")) {
      subscription = event.data.object as Stripe.Subscription;
      userId = subscription.metadata?.orchestrator_user_id || null;
      if (!userId) {
        const existing = await admin.from("billing_subscriptions").select("user_id").eq("stripe_subscription_id", subscription.id).maybeSingle();
        if (existing.error) throw existing.error;
        userId = existing.data?.user_id || null;
      }
    }

    if (subscription && userId) {
      const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
      const subscriptionItem = subscription.items.data[0];
      const priceId = subscriptionItem?.price.id || null;
      const currentPeriodEnd = subscriptionItem?.current_period_end;
      const saved = await admin.from("billing_subscriptions").upsert({
        user_id: userId,
        stripe_customer_id: customerId,
        stripe_subscription_id: subscription.id,
        status: subscription.status,
        price_id: priceId,
        current_period_end: currentPeriodEnd ? new Date(currentPeriodEnd * 1000).toISOString() : null,
        cancel_at_period_end: subscription.cancel_at_period_end,
        updated_at: new Date().toISOString(),
      }, { onConflict: "user_id" });
      if (saved.error) throw saved.error;
    }

    const receipt = await admin.from("stripe_webhook_events").insert({ id: event.id, type: event.type });
    if (receipt.error && receipt.error.code !== "23505") throw receipt.error;
    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Webhook processing failed; Stripe can retry this event." }, { status: 500 });
  }
}
