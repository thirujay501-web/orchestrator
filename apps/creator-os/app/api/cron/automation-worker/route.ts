import { NextResponse } from "next/server";
import { enqueueScheduledRevenueJobs, processQueuedAutomationJobs } from "../../automations/_lib";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "Automation worker secret is not configured." }, { status: 503 });
  if (request.headers.get("authorization") !== "Bearer " + secret) {
    return NextResponse.json({ error: "Unauthorized automation worker request." }, { status: 401 });
  }
  try {
    const scheduled = await enqueueScheduledRevenueJobs();
    const results = await processQueuedAutomationJobs(10);
    return NextResponse.json({
      ok: true,
      scheduledJobs: scheduled.length,
      processedJobs: results.length,
      results,
      executedAt: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Automation worker failed." }, { status: 500 });
  }
}
