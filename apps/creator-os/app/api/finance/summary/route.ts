import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function context() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { response: NextResponse.json({ error: "Sign in to view financial reporting." }, { status: 401 }) };
  const { data: workspace, error } = await supabase.from("workspaces").select("id")
    .eq("owner_id", user.id).order("created_at", { ascending: true }).limit(1).maybeSingle();
  if (error) return { response: NextResponse.json({ error: error.message }, { status: 500 }) };
  if (!workspace) return { response: NextResponse.json({ error: "Workspace not found." }, { status: 409 }) };
  return { supabase, user, workspace };
}

export async function GET() {
  const ctx = await context();
  if ("response" in ctx) return ctx.response;
  const [subscriptions, expenses, leads] = await Promise.all([
    ctx.supabase.from("workspace_subscriptions").select("status,price_id,plan_key")
      .eq("workspace_id", ctx.workspace.id).in("status", ["active", "trialing"]),
    ctx.supabase.from("workspace_financial_entries").select("entry_type,amount_cad,category,occurred_on")
      .eq("workspace_id", ctx.workspace.id).order("occurred_on", { ascending: false }).limit(1000),
    ctx.supabase.from("crm_leads").select("stage,estimated_value_cad")
      .eq("workspace_id", ctx.workspace.id).eq("created_by", ctx.user.id).limit(1000),
  ]);
  for (const result of [subscriptions, expenses, leads]) {
    if (result.error) return NextResponse.json({ error: result.error.message }, { status: 500 });
  }

  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  const priceIds = [...new Set((subscriptions.data ?? []).map((s) => s.price_id).filter((v): v is string => Boolean(v)))];
  let mrrCad = 0;
  let pricingComplete = priceIds.length > 0;
  if (stripeSecret) {
    const prices = await Promise.all(priceIds.map(async (id) => {
      const response = await fetch(`https://api.stripe.com/v1/prices/${encodeURIComponent(id)}`, {
        headers: { Authorization: `Bearer ${stripeSecret}` }, cache: "no-store",
      });
      if (!response.ok) return null;
      return response.json();
    }));
    pricingComplete = prices.every(Boolean);
    const byId = new Map(prices.filter(Boolean).map((p: any) => [p.id, p]));
    for (const sub of subscriptions.data ?? []) {
      const price: any = sub.price_id ? byId.get(sub.price_id) : null;
      if (!price?.unit_amount || price.currency !== "cad" || !price.recurring) { pricingComplete = false; continue; }
      const monthlyFactor = price.recurring.interval === "year" ? 1 / 12 :
        price.recurring.interval === "week" ? 52 / 12 :
        price.recurring.interval === "day" ? 365 / 12 : 1 / Math.max(1, price.recurring.interval_count || 1);
      mrrCad += (price.unit_amount / 100) * monthlyFactor;
    }
  } else pricingComplete = false;

  const entries = expenses.data ?? [];
  const expenseCad = entries.filter((e) => e.entry_type === "expense").reduce((sum, e) => sum + Number(e.amount_cad), 0);
  const otherRevenueCad = entries.filter((e) => e.entry_type === "other_revenue").reduce((sum, e) => sum + Number(e.amount_cad), 0);
  const pipelineCad = (leads.data ?? []).filter((l) => !["won", "lost"].includes(l.stage))
    .reduce((sum, l) => sum + Number(l.estimated_value_cad ?? 0), 0);
  return NextResponse.json({
    currency: "CAD",
    activeSubscriptions: subscriptions.data?.length ?? 0,
    mrrCad: Number(mrrCad.toFixed(2)),
    arrRunRateCad: Number((mrrCad * 12).toFixed(2)),
    recordedExpensesCad: Number(expenseCad.toFixed(2)),
    recordedOtherRevenueCad: Number(otherRevenueCad.toFixed(2)),
    recordedContributionCad: Number((otherRevenueCad - expenseCad).toFixed(2)),
    openPipelineCad: Number(pipelineCad.toFixed(2)),
    pricingComplete,
    note: "MRR/ARR are run-rate estimates from active Stripe subscriptions. Expenses and other revenue are manually recorded entries; this is not audited net profit. Stripe fees, taxes, refunds, payroll and unrecorded costs are excluded.",
    entries,
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const ctx = await context();
  if ("response" in ctx) return ctx.response;
  const body = await request.json().catch(() => ({}));
  const entryType = body.entryType;
  const category = typeof body.category === "string" ? body.category.trim().slice(0, 80) : "";
  const description = typeof body.description === "string" ? body.description.trim().slice(0, 500) : "";
  const amount = Number(body.amountCad);
  const occurredOn = typeof body.occurredOn === "string" ? body.occurredOn : new Date().toISOString().slice(0, 10);
  if (!["expense", "other_revenue"].includes(entryType) || !category || !description ||
      !Number.isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(occurredOn)) {
    return NextResponse.json({ error: "Provide a valid entry type, category, description, positive CAD amount and date." }, { status: 400 });
  }
  const { data, error } = await ctx.supabase.from("workspace_financial_entries").insert({
    workspace_id: ctx.workspace.id, user_id: ctx.user.id, entry_type: entryType,
    category, description, amount_cad: amount, occurred_on: occurredOn,
  }).select("*").single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ entry: data }, { status: 201 });
}
