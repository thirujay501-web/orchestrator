import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../../lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) return NextResponse.json({ connected: false, error: "Sign in to check Apollo." }, { status: 401 });
  return NextResponse.json({
    connected: Boolean(process.env.APOLLO_API_KEY),
    provider: "Apollo.io",
    mode: "server_api_key",
    capabilities: ["people_search", "save_to_crm"],
  }, { headers: { "Cache-Control": "no-store" } });
}