import { NextRequest } from "next/server";
import { POST as billingWebhookPOST } from "../../billing/webhook/route";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  return billingWebhookPOST(request);
}
