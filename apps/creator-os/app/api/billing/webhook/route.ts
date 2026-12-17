import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PlanKey = "creator" | "business" | "factory" | "wealth" | "property";
type StripeSubscription = {
  id: string; customer: string | { id: string }; status: string;
  current_period_end?: number; cancel_at_period_end?: boolean;
  metadata?: Record<string, string>;
  items?: { data?: Array<{ price?: { id?: string } }> };
};
type StripeEvent = { id: string; type: string; created: number; data: { object: Record<string, unknown> } };

const PRICE_ENV: Record<PlanKey, string> = {
  creator: "STRIPE_PRICE_CREATOR_PRO_CAD",
  business: "STRIPE_PRICE_BUSINESS_PRO_CAD",
  factory: "STRIPE_PRICE_FACTORY_PRO_CAD",
  wealth: "STRIPE_PRICE_WEALTH_PRO_CAD",
  property: "STRIPE_PRICE_PROPERTY_PRO_CAD",
};

function adminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Server-side Supabase service credentials are not configured.");
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function validSignature(raw: string, signature: string, secret: string) {
  const parts = signature.split(",").map((part) => part.split("="));
  const timestamp = parts.find(([key]) => key === "t")?.[1];
  const signatures = parts.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex");
  return signatures.some((value) => {
    if (!/^[a-f0-9]{64}$/i.test(value)) return false;
    const a = Buffer.from(expected, "hex"), b = Buffer.from(value, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

async function retrieveSubscription(id: string, secret: string): Promise<StripeSubscription> {
  const response = await fetch(`https://api.stripe.com/v1/subscriptions/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${secret}` }, cache: "no-store",
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error?.message || "Could not retrieve Stripe subscription.");
  return result as StripeSubscription;
}

function resolvePlanKey(metadataPlan: string | undefined, priceId: string | null): PlanKey {
  const allowed: PlanKey[] = ["creator", "business", "factory", "wealth", "property"];
  if (metadataPlan && allowed.includes(metadataPlan as PlanKey)) return metadataPlan as PlanKey;
  const match = (Object.entries(PRICE_ENV) as Array<[PlanKey, string]>)
    .find(([, envName]) => priceId && process.env[envName] === priceId);
  if (match) return match[0];
  throw new Error("Stripe subscription could not be mapped to a configured Orchestrator plan.");
}

export async function POST(request: Request) {
  const signingSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  if (!signingSecret || !stripeSecret) return NextResponse.json({ error: "Stripe webhook is not configured." }, { status: 503 });
  const raw = await request.text();
  const signature = request.headers.get("stripe-signature") || "";
  if (!validSignature(raw, signature, signingSecret)) return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });

  let event: StripeEvent;
  try { event = JSON.parse(raw) as StripeEvent; }
  catch { return NextResponse.json({ error: "Invalid event payload." }, { status: 400 }); }

  const db = adminClient();
  const { data: seen, error: seenError } = await db.from("stripe_webhook_events").select("id").eq("id", event.id).maybeSingle();
  if (seenError) return NextResponse.json({ error: "Could not check webhook idempotency." }, { status: 500 });
  if (seen) return NextResponse.json({ received: true, duplicate: true });

  try {
    let subscription: StripeSubscription | null = null;
    if (event.type.startsWith("customer.subscription.")) {
      subscription = event.data.object as unknown as StripeSubscription;
    } else if (event.type === "checkout.session.completed") {
      const session = event.data.object as { mode?: string; subscription?: string | { id: string } };
      const subscriptionId = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
      if (session.mode === "subscription" && subscriptionId) subscription = await retrieveSubscription(subscriptionId, stripeSecret);
    }

    if (subscription) {
      const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer.id;
      const priceId = subscription.items?.data?.[0]?.price?.id ?? null;
      let userId = subscription.metadata?.user_id;
      let workspaceId = subscription.metadata?.workspace_id;
      let planKey: PlanKey | null = null;

      const { data: existing, error: existingError } = await db.from("workspace_subscriptions")
        .select("user_id,workspace_id,plan_key,stripe_event_created")
        .eq("stripe_subscription_id", subscription.id).maybeSingle();
      if (existingError) throw existingError;
      if (!userId) userId = existing?.user_id;
      if (!workspaceId) workspaceId = existing?.workspace_id;
      planKey = resolvePlanKey(subscription.metadata?.plan || existing?.plan_key, priceId);

      if (!userId) throw new Error("Stripe subscription metadata is missing the Orchestrator user ID.");
      if (!workspaceId) {
        const { data: workspace, error } = await db.from("workspaces").select("id")
          .eq("owner_id", userId).order("created_at", { ascending: true }).limit(1).maybeSingle();
        if (error) throw error;
        workspaceId = workspace?.id;
      }
      if (!workspaceId) throw new Error("No Orchestrator workspace could be matched to this Stripe subscription.");

      if (!existing || Number(existing.stripe_event_created ?? 0) <= event.created) {
        const { error } = await db.from("workspace_subscriptions").upsert({
          workspace_id: workspaceId,
          user_id: userId,
          stripe_customer_id: customerId,
          stripe_subscription_id: subscription.id,
          plan_key: planKey,
          status: subscription.status,
          price_id: priceId,
          current_period_end: subscription.current_period_end ? new Date(subscription.current_period_end * 1000).toISOString() : null,
          cancel_at_period_end: Boolean(subscription.cancel_at_period_end),
          stripe_event_created: event.created,
          updated_at: new Date().toISOString(),
        }, { onConflict: "stripe_subscription_id" });
        if (error) throw error;
      }

      // A verified Stripe subscription is the source of truth for product access.
      const entitlementStatus = ["active", "trialing"].includes(subscription.status) ? "active" : "inactive";
      const { error: entitlementError } = await db.from("workspace_entitlements").upsert({
        workspace_id: workspaceId,
        user_id: userId,
        app_key: planKey,
        source_subscription_id: subscription.id,
        status: entitlementStatus,
        updated_at: new Date().toISOString(),
      }, { onConflict: "workspace_id,app_key,source_subscription_id" });
      if (entitlementError) throw entitlementError;
    }

    const { error: eventError } = await db.from("stripe_webhook_events")
      .insert({ id: event.id, type: event.type, processed_at: new Date().toISOString() });
    if (eventError && eventError.code !== "23505") throw eventError;
    return NextResponse.json({ received: true });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Webhook processing failed." }, { status: 500 });
  }
}
