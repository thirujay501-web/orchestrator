import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const backend = process.env.ORCHESTRATOR_BACKEND_URL;
  const authorization = request.headers.get("authorization");
  if (!backend) return NextResponse.json({ error: "Cloudflare AI backend is not configured yet." }, { status: 503, headers: { "Cache-Control": "no-store" } });
  if (!authorization?.startsWith("Bearer ")) return NextResponse.json({ error: "Sign in to use Orchestrator AI." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  let body: unknown;
  try { body = await request.json(); } catch { return NextResponse.json({ error: "Invalid request body." }, { status: 400 }); }
  try {
    const response = await fetch(new URL("/api/ai", backend), { method: "POST", headers: { "Content-Type": "application/json", Authorization: authorization }, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(25000) });
    const data = await response.json().catch(() => ({ error: "The AI backend returned an invalid response." }));
    return NextResponse.json(data, { status: response.status, headers: { "Cache-Control": "no-store" } });
  } catch { return NextResponse.json({ error: "The free AI backend is unavailable. No paid provider fallback is enabled." }, { status: 503, headers: { "Cache-Control": "no-store" } }); }
}
