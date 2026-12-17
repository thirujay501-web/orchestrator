import { NextRequest, NextResponse } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function validSignature(raw: string, header: string, secret: string) {
  const parts = header.split(",").map(value => value.trim());
  const timestamp = parts.find(value => value.startsWith("t="))?.slice(2);
  const signatures = parts.filter(value => value.startsWith("v1=")).map(value => value.slice(3));
  if (!timestamp || !/^\d+$/.test(timestamp) || !signatures.length) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", secret).update(timestamp + "." + raw, "utf8").digest("hex");
  return signatures.some(signature => {
    if (!/^[a-f0-9]{64}$/i.test(signature)) return false;
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(signature, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

export async function POST(request: NextRequest) {
  const signingSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!signingSecret || !url || !serviceKey) return NextResponse.json({ error: "Billing webhook is not configured." }, { status: 503 });
  const raw = await request.text();
  const signature = request.headers.get("stripe-signature") || "";
  if (!validSignature(raw, signature, signingSecret)) return NextResponse.json({ error: "Invalid Stripe signature." }, { status: 400 });

  let event: any;
  try { event = JSON.parse(raw); } catch { return NextResponse.json({ error: "Invalid event body." }, { status: 400 }); }
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const inserted = await admin.from("stripe_webhook_events").insert({ id: event.id, type: event.type, processed_at: null });
  if (inserted.error) {
    if (inserted.error.code === "23505") return NextResponse.json({ received: true, duplicate: true });
    return NextResponse.json({ error: "Could not record webhook event." }, { status: 500 });
  }

  try {
    if (["customer.subscription.created","customer.subscription.updated","customer.subscription.deleted"].includes(event.type)) {
      const subscription = event.data?.object;
      const metadata = subscription?.metadata || {};
      const userId = metadata.user_id;
      const workspaceId = metadata.workspace_id;
      const appKey = metadata.app_key;
      const subscriptionId = subscription?.id;
      const customerId = typeof subscription?.customer === "string" ? subscription.customer : subscription?.customer?.id;
      const priceId = subscription?.items?.data?.[0]?.price?.id || null;
      const validApps = ["creator","business","factory","wealth","property"];
      const validStatuses = ["incomplete","incomplete_expired","trialing","active","past_due","canceled","unpaid","paused"];
      const status = validStatuses.includes(subscription?.status) ? subscription.status : "incomplete";
      if (!userId || !workspaceId || !validApps.includes(appKey) || !subscriptionId || !customerId) {
        throw new Error("Subscription event is missing required Orchestrator metadata.");
      }
      const workspace = await admin.from("workspaces").select("id,owner_id").eq("id", workspaceId).maybeSingle();
      if (workspace.error || !workspace.data || workspace.data.owner_id !== userId) throw new Error("Subscription workspace ownership could not be verified.");
      const periodEnd = Number(subscription.current_period_end);
      const previous = await admin.from("workspace_subscriptions")
        .select("stripe_event_created")
        .eq("stripe_subscription_id", subscriptionId)
        .maybeSingle();
      if (previous.error) throw previous.error;
      const isStaleEvent = previous.data && Number(event.created) < Number(previous.data.stripe_event_created);

      if (!isStaleEvent) {
      const saved = await admin.from("workspace_subscriptions").upsert({
        workspace_id: workspaceId,
        user_id: userId,
        stripe_customer_id: customerId,
        stripe_subscription_id: subscriptionId,
        plan_key: appKey,
        status,
        price_id: priceId,
        current_period_end: Number.isFinite(periodEnd) && periodEnd > 0 ? new Date(periodEnd * 1000).toISOString() : null,
        cancel_at_period_end: subscription.cancel_at_period_end === true,
        stripe_event_created: Number(event.created) || 0,
        updated_at: new Date().toISOString(),
      }, { onConflict: "stripe_subscription_id" });
      if (saved.error) throw saved.error;

      const entitlementStatus = status === "active" || status === "trialing" ? "active" : "inactive";
      const entitlement = await admin.from("workspace_entitlements").upsert({
        workspace_id: workspaceId,
        user_id: userId,
        app_key: appKey,
        source_subscription_id: subscriptionId,
        status: entitlementStatus,
        updated_at: new Date().toISOString(),
      }, { onConflict: "workspace_id,app_key,source_subscription_id" });
      if (entitlement.error) throw entitlement.error;
      }
    }
    const marked = await admin.from("stripe_webhook_events").update({ processed_at: new Date().toISOString() }).eq("id", event.id);
    if (marked.error) throw marked.error;
    return NextResponse.json({ received: true });
  } catch (error) {
    await admin.from("stripe_webhook_events").delete().eq("id", event.id);
    return NextResponse.json({ error: error instanceof Error ? error.message : "Webhook processing failed." }, { status: 500 });
  }
}
