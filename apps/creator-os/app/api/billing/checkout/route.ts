import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Orchestrator is intentionally free. Keep the endpoint closed server-side,
// even if an old client or direct API caller attempts to create a paid session.
export async function POST() {
  return NextResponse.json(
    { error: "Orchestrator is free. Paid subscriptions are disabled." },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}
