import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const secret = process.env.STRIPE_SECRET_KEY;
  if (!secret) return NextResponse.json({ error: "Stripe billing is not configured on the server." }, { status: 503 });
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to manage billing." }, { status: 401 });
  const { data: subscriptions, error } = await supabase.from("workspace_subscriptions")
    .select("stripe_customer_id").eq("user_id", user.id)
    .order("updated_at", { ascending: false }).limit(1);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  let customerId = subscriptions?.[0]?.stripe_customer_id ?? null;
  if (!customerId) {
    const legacy = await supabase.from("billing_subscriptions").select("stripe_customer_id")
      .eq("user_id", user.id).maybeSingle();
    if (legacy.error) return NextResponse.json({ error: legacy.error.message }, { status: 500 });
    customerId = legacy.data?.stripe_customer_id ?? null;
  }
  if (!customerId) return NextResponse.json({ error: "No Stripe customer is linked to this account yet." }, { status: 404 });
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  const form = new URLSearchParams({ customer: customerId, return_url: siteUrl });
  const response = await fetch("https://api.stripe.com/v1/billing_portal/sessions", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: form,
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.url !== "string") {
    return NextResponse.json({ error: result.error?.message || "Stripe billing portal is unavailable." }, { status: 502 });
  }
  return NextResponse.json({ url: result.url }, { headers: { "Cache-Control": "no-store" } });
}
