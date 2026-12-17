import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in to view product access." }, { status: 401 });

  const { data, error } = await supabase.from("workspace_entitlements")
    .select("workspace_id,app_key,status,source_subscription_id,updated_at")
    .eq("user_id", user.id)
    .order("updated_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const entitlements = Object.fromEntries(
    ["creator", "business", "factory", "wealth", "property"].map((key) => [
      key,
      (data ?? []).some((row) => row.app_key === key && row.status === "active"),
    ]),
  );
  return NextResponse.json({ entitlements, subscriptions: data ?? [] }, {
    headers: { "Cache-Control": "no-store" },
  });
}
