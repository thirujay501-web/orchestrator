import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "../../_lib/auth";

export async function requireSnapTradeOwner(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return { response: NextResponse.json({ error: "Sign in to access brokerage connections." }, { status: 401 }) };
  const ownerId = process.env.SNAPTRADE_OWNER_USER_ID?.trim();
  if (!ownerId) return { response: NextResponse.json({ error: "SnapTrade personal access is not enabled. Configure the verified owner user ID on the server." }, { status: 503 }) };
  if (auth.user.id !== ownerId) {
    return { response: NextResponse.json({ error: "This personal brokerage connection is restricted to its owner." }, { status: 403 }) };
  }
  return { auth };
}
