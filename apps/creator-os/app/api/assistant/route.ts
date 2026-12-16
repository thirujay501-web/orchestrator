import { NextResponse } from "next/server";

// This deployment intentionally does not call a metered AI API.
// Enable the assistant only after an authenticated, quota-limited free provider is connected.
export const runtime = "nodejs";

export async function POST() {
  return NextResponse.json(
    { error: "The assistant is paused to protect your free budget. Connect the authenticated Cloudflare Workers AI backend to enable it. No paid AI provider is being called." },
    { status: 503, headers: { "Cache-Control": "no-store" } },
  );
}
