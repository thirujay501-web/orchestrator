import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "../../_lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return NextResponse.json({ error: "Sign in to check Apollo." }, { status: 401 });
  const configured = Boolean(process.env.APOLLO_API_KEY || process.env.Apollo_Master_Key || process.env.MasterKeyApollo);
  return NextResponse.json({
    provider: "Apollo",
    configured,
    apiKeySource: configured ? "Vercel server environment" : null,
    searchEndpoint: "/api/apollo/search",
    crmSaveEndpoint: "/api/apollo/save",
    note: "Key presence is not proof of provider authorization. Run a prospect search to test live API permissions.",
  }, { headers: { "Cache-Control": "no-store" } });
}
