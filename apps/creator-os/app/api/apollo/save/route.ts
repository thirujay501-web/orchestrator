import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "../../_lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return NextResponse.json({ error: "Sign in to save a CRM lead." }, { status: 401 });

  let body: { companyName?: string; contactName?: string; website?: string; sourceId?: string };
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 });
  }
  const companyName = typeof body.companyName === "string" ? body.companyName.trim().slice(0, 160) : "";
  if (!companyName) return NextResponse.json({ error: "A company name is required." }, { status: 400 });
  const contactName = typeof body.contactName === "string" ? body.contactName.trim().slice(0, 120) : null;
  const website = typeof body.website === "string" && /^https?:\/\//i.test(body.website) ? body.website.slice(0, 500) : null;

  let { data: workspace, error } = await auth.supabase.from("workspaces")
    .select("id").eq("owner_id", auth.user.id).limit(1).maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load your workspace." }, { status: 502 });
  if (!workspace) {
    const slug = "personal-" + auth.user.id.slice(0, 8) + "-" + crypto.randomUUID().slice(0, 8);
    const created = await auth.supabase.from("workspaces")
      .insert({ name: "Personal workspace", slug, owner_id: auth.user.id })
      .select("id").single();
    if (created.error) return NextResponse.json({ error: "Could not create your workspace." }, { status: 502 });
    workspace = created.data;
  }

  if (!workspace?.id) return NextResponse.json({ error: "Workspace is unavailable." }, { status: 502 });

  const inserted = await auth.supabase.from("crm_leads").insert({
    workspace_id: workspace.id,
    created_by: auth.user.id,
    company_name: companyName,
    contact_name: contactName,
    website,
    source: "apollo",
    stage: "new",
    consent_basis: "unknown",
    notes: body.sourceId ? `Apollo person reference: ${String(body.sourceId).slice(0, 80)}. Verify identity and lawful basis before contacting.` : "Imported from Apollo search. Verify identity and lawful basis before contacting.",
  }).select("id,company_name,contact_name,stage,consent_basis,created_at").single();
  if (inserted.error) return NextResponse.json({ error: "Lead could not be saved. Check workspace access and database policies." }, { status: 502 });
  return NextResponse.json({ lead: inserted.data, outreachEnabled: false }, { status: 201 });
}
