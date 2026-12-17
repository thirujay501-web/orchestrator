import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "../../_lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return NextResponse.json({ error: "Sign in before managing a subscription." }, { status: 401 });

  const { data: subscription, error } = await auth.supabase
    .from("workspace_subscriptions")
    .select("stripe_customer_id,status")
    .eq("user_id", auth.user.id)
    .in("status", ["active", "trialing", "past_due", "unpaid"])
    .order("updated_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) return NextResponse.json({ error: "Could not load your subscription." }, { status: 502 });
  if (!subscription?.stripe_customer_id) {
    return NextResponse.json({ error: "No Stripe customer subscription was found for this account yet." }, { status: 404 });
  }

  const secret = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secret || !/^(sk|rk)_(live|test)_/.test(secret)) {
    return NextResponse.json({ error: "A valid server-side Stripe API key is not configured." }, { status: 503 });
  }

  const origin = process.env.NEXT_PUBLIC_APP_URL || request.nextUrl.origin;
  const form = new URLSearchParams();
  form.set("customer", subscription.stripe_customer_id);
  form.set("return_url", origin + "/?billing=portal-return");
  if (process.env.STRIPE_PORTAL_CONFIGURATION_ID) {
    form.set("configuration", process.env.STRIPE_PORTAL_CONFIGURATION_ID);
  }

  try {
    const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + secret,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: form,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const data = await response.json();
    if (!response.ok || typeof data.url !== "string") {
      return NextResponse.json({
        error: data.error?.message || "Stripe could not create a customer portal session. Check the portal configuration in Stripe.",
      }, { status: response.status === 429 ? 429 : 502 });
    }
    return NextResponse.json({ url: data.url }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not reach Stripe Billing Portal." }, { status: 502 });
  }
}
