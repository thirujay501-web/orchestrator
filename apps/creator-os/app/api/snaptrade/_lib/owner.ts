import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "../../_lib/auth";

export async function requireSnapTradeOwner(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return { response: NextResponse.json({ error: "Sign in to access brokerage connections." }, { status: 401 }) };
  const ownerEmail = process.env.SNAPTRADE_OWNER_EMAIL?.trim().toLowerCase();
  if (!ownerEmail) return { response: NextResponse.json({ error: "SnapTrade is not enabled for this Orchestrator account yet. Configure SNAPTRADE_OWNER_EMAIL with the verified account email before enabling personal brokerage access." }, { status: 503 }) };
  if ((auth.user.email || "").toLowerCase() !== ownerEmail) {
    return { response: NextResponse.json({ error: "This personal brokerage connection is restricted to its owner." }, { status: 403 }) };
  }
  return { auth };
}
