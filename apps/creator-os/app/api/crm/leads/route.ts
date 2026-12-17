import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STAGES = ["new", "qualified", "proposal", "won", "lost"] as const;
const CONSENT_BASES = ["unknown", "express", "implied_business", "existing_relationship", "inquiry_response", "not_applicable"] as const;

function clean(value: unknown, max: number) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

async function authenticatedWorkspace() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: NextResponse.json({ error: "Sign in to access the CRM." }, { status: 401 }) };
  const { data: workspace, error } = await supabase.from("workspaces").select("id")
    .eq("owner_id", user.id).order("created_at", { ascending: true }).limit(1).maybeSingle();
  if (error) return { error: NextResponse.json({ error: error.message }, { status: 500 }) };
  if (!workspace) return { error: NextResponse.json({ error: "Your cloud workspace is not ready. Sign in and retry after workspace sync." }, { status: 409 }) };
  return { supabase, user, workspace };
}

export async function GET() {
  const auth = await authenticatedWorkspace();
  if ("error" in auth) return auth.error;
  const { data, error } = await auth.supabase.from("crm_leads").select("*")
    .eq("workspace_id", auth.workspace.id).eq("created_by", auth.user.id)
    .order("created_at", { ascending: false }).limit(200);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ leads: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const auth = await authenticatedWorkspace();
  if ("error" in auth) return auth.error;
  const body = await request.json().catch(() => ({}));
  const companyName = clean(body.companyName, 200);
  const contactName = clean(body.contactName, 200);
  const email = clean(body.email, 320).toLowerCase();
  const website = clean(body.website, 500);
  const source = clean(body.source, 120) || "manual";
  const consentBasis = CONSENT_BASES.includes(body.consentBasis) ? body.consentBasis : "unknown";
  const consentEvidence = clean(body.consentEvidence, 2000);
  const stage = STAGES.includes(body.stage) ? body.stage : "new";
  const estimatedValue = body.estimatedValueCad === "" || body.estimatedValueCad == null ? null : Number(body.estimatedValueCad);
  const nextActionDate = body.nextActionAt ? new Date(body.nextActionAt) : null;
  if (!companyName) return NextResponse.json({ error: "Company name is required." }, { status: 400 });
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email address." }, { status: 400 });
  if (estimatedValue !== null && (!Number.isFinite(estimatedValue) || estimatedValue < 0)) return NextResponse.json({ error: "Estimated value must be a non-negative CAD amount." }, { status: 400 });
  if (nextActionDate && !Number.isFinite(nextActionDate.getTime())) return NextResponse.json({ error: "Next action date is invalid." }, { status: 400 });
  if (!["unknown", "not_applicable"].includes(consentBasis) && !consentEvidence) {
    return NextResponse.json({ error: "Record the evidence or reason for the selected consent basis." }, { status: 400 });
  }
  const { data, error } = await auth.supabase.from("crm_leads").insert({
    workspace_id: auth.workspace.id,
    created_by: auth.user.id,
    company_name: companyName,
    contact_name: contactName || null,
    email: email || null,
    website: website || null,
    source,
    stage,
    consent_basis: consentBasis,
    consent_evidence: consentEvidence || null,
    consent_recorded_at: ["unknown", "not_applicable"].includes(consentBasis) ? null : new Date().toISOString(),
    next_action: clean(body.nextAction, 500) || null,
    next_action_at: nextActionDate ? nextActionDate.toISOString() : null,
    estimated_value_cad: estimatedValue,
    notes: clean(body.notes, 5000) || null,
  }).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ lead: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const auth = await authenticatedWorkspace();
  if ("error" in auth) return auth.error;
  const body = await request.json().catch(() => ({}));
  const id = clean(body.id, 64);
  if (!id) return NextResponse.json({ error: "Lead ID is required." }, { status: 400 });
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.stage !== undefined) {
    if (!STAGES.includes(body.stage)) return NextResponse.json({ error: "Invalid pipeline stage." }, { status: 400 });
    updates.stage = body.stage;
  }
  if (body.nextAction !== undefined) updates.next_action = clean(body.nextAction, 500) || null;
  if (body.nextActionAt !== undefined) {
    const nextActionDate = body.nextActionAt ? new Date(body.nextActionAt) : null;
    if (nextActionDate && !Number.isFinite(nextActionDate.getTime())) return NextResponse.json({ error: "Next action date is invalid." }, { status: 400 });
    updates.next_action_at = nextActionDate ? nextActionDate.toISOString() : null;
  }
  if (body.unsubscribed === true) updates.unsubscribed_at = new Date().toISOString();
  if (body.unsubscribed === false) updates.unsubscribed_at = null;
  const { data, error } = await auth.supabase.from("crm_leads").update(updates)
    .eq("id", id).eq("workspace_id", auth.workspace.id).eq("created_by", auth.user.id)
    .select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ lead: data });
}
