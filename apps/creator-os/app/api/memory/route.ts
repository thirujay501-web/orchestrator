import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const TYPES = ["note", "decision", "preference", "project", "process", "customer", "idea"] as const;
const clean = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";

async function context() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: NextResponse.json({ error: "Sign in to use Memory Vault." }, { status: 401 }) };
  const { data: workspace, error } = await supabase.from("workspaces").select("id")
    .eq("owner_id", user.id).order("created_at", { ascending: true }).limit(1).maybeSingle();
  if (error) return { error: NextResponse.json({ error: error.message }, { status: 500 }) };
  if (!workspace) return { error: NextResponse.json({ error: "Your cloud workspace is not ready yet." }, { status: 409 }) };
  return { supabase, user, workspace };
}

export async function GET(request: Request) {
  const ctx = await context();
  if ("error" in ctx) return ctx.error;
  const url = new URL(request.url);
  const includeArchived = url.searchParams.get("archived") === "true";
  const q = clean(url.searchParams.get("q"), 200).toLowerCase();
  let query = ctx.supabase.from("workspace_memory").select("*")
    .eq("workspace_id", ctx.workspace.id).eq("created_by", ctx.user.id)
    .order("is_pinned", { ascending: false }).order("updated_at", { ascending: false }).limit(200);
  if (!includeArchived) query = query.is("archived_at", null);
  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  const memories = (data ?? []).filter((item) => !q || [item.title, item.content, ...(item.tags ?? [])].join(" ").toLowerCase().includes(q));
  return NextResponse.json({ memories }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const ctx = await context();
  if ("error" in ctx) return ctx.error;
  const body = await request.json().catch(() => ({}));
  const title = clean(body.title, 200);
  const content = clean(body.content, 12000);
  const memoryType = TYPES.includes(body.memoryType) ? body.memoryType : "note";
  const tags = Array.isArray(body.tags) ? body.tags.slice(0, 12).map((tag: unknown) => clean(tag, 40).toLowerCase()).filter(Boolean) : [];
  const importance = Math.min(5, Math.max(1, Number(body.importance) || 3));
  if (!title || !content) return NextResponse.json({ error: "A title and memory content are required." }, { status: 400 });
  const { data, error } = await ctx.supabase.from("workspace_memory").insert({
    workspace_id: ctx.workspace.id, created_by: ctx.user.id, title, content,
    memory_type: memoryType, tags, importance, is_pinned: body.isPinned === true,
  }).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ memory: data }, { status: 201 });
}

export async function PATCH(request: Request) {
  const ctx = await context();
  if ("error" in ctx) return ctx.error;
  const body = await request.json().catch(() => ({}));
  const id = clean(body.id, 64);
  if (!id) return NextResponse.json({ error: "Memory ID is required." }, { status: 400 });
  const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.title !== undefined) updates.title = clean(body.title, 200);
  if (body.content !== undefined) updates.content = clean(body.content, 12000);
  if (body.memoryType !== undefined) {
    if (!TYPES.includes(body.memoryType)) return NextResponse.json({ error: "Invalid memory type." }, { status: 400 });
    updates.memory_type = body.memoryType;
  }
  if (body.isPinned !== undefined) updates.is_pinned = body.isPinned === true;
  if (body.archived === true) updates.archived_at = new Date().toISOString();
  if (body.archived === false) updates.archived_at = null;
  if (body.importance !== undefined) updates.importance = Math.min(5, Math.max(1, Number(body.importance) || 3));
  const { data, error } = await ctx.supabase.from("workspace_memory").update(updates)
    .eq("id", id).eq("workspace_id", ctx.workspace.id).eq("created_by", ctx.user.id).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ memory: data });
}

export async function DELETE(request: Request) {
  const ctx = await context();
  if ("error" in ctx) return ctx.error;
  const id = clean(new URL(request.url).searchParams.get("id"), 64);
  if (!id) return NextResponse.json({ error: "Memory ID is required." }, { status: 400 });
  const { error } = await ctx.supabase.from("workspace_memory").delete()
    .eq("id", id).eq("workspace_id", ctx.workspace.id).eq("created_by", ctx.user.id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ success: true });
}