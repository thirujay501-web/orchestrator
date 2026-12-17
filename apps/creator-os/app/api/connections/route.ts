import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

export const runtime = "nodejs";

export async function GET() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: workspace, error: workspaceError } = await supabase
    .from("workspaces").select("id").eq("owner_id", user.id).limit(1).maybeSingle();
  if (workspaceError) return NextResponse.json({ error: workspaceError.message }, { status: 500 });
  if (!workspace) return NextResponse.json({ count: 0, connections: [] });

  const { data, error } = await supabase.from("oauth_connections")
    .select("id,provider,account_handle,status,expires_at")
    .eq("workspace_id", workspace.id)
    .order("created_at", { ascending: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  return NextResponse.json({ count: data.length, connections: data });
}
