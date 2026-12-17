import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "../../_lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return NextResponse.json({ error: "Sign in to view billing status." }, { status: 401 });

  const { data, error } = await auth.supabase
    .from("workspace_subscriptions")
    .select("stripe_subscription_id,plan_key,status,current_period_end,cancel_at_period_end,updated_at")
    .eq("user_id", auth.user.id)
    .order("updated_at", { ascending: false })
    .limit(20);

  if (error) return NextResponse.json({ error: "Could not load billing status." }, { status: 502 });
  return NextResponse.json({ subscriptions: data || [] }, {
    headers: { "Cache-Control": "no-store", "Pragma": "no-cache" },
  });
}
