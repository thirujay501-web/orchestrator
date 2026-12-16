import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Fixed to a model currently listed at $0 input and output on Vercel AI Gateway.
// No client-supplied model and no paid-model fallback are permitted.
const FREE_MODEL = "nvidia/nemotron-3.5-lightning-free";
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 8;
const MAX_PER_DAY = 40;
const usage = new Map<string, { minuteStart: number; minuteCount: number; dayStart: number; dayCount: number }>();

function getClientKey(request: NextRequest) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

function allowRequest(key: string) {
  const now = Date.now();
  const day = Math.floor(now / 86_400_000) * 86_400_000;
  const current = usage.get(key) ?? { minuteStart: now, minuteCount: 0, dayStart: day, dayCount: 0 };
  if (now - current.minuteStart >= WINDOW_MS) {
    current.minuteStart = now;
    current.minuteCount = 0;
  }
  if (current.dayStart !== day) {
    current.dayStart = day;
    current.dayCount = 0;
  }
  if (current.minuteCount >= MAX_PER_WINDOW || current.dayCount >= MAX_PER_DAY) {
    usage.set(key, current);
    return false;
  }
  current.minuteCount += 1;
  current.dayCount += 1;
  usage.set(key, current);
  return true;
}

export async function POST(request: NextRequest) {
  const token = request.headers.get("x-vercel-oidc-token") || process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY;
  if (!token) {
    return NextResponse.json(
      { error: "AI Gateway is not configured. Enable Vercel OIDC for this project or add AI_GATEWAY_API_KEY." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!allowRequest(getClientKey(request))) {
    return NextResponse.json(
      { error: "Free AI request limit reached for now. Please try again later." },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: { messages?: Array<{ role?: string; content?: string }> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const messages = Array.isArray(body.messages) ? body.messages.slice(-6) : [];
  if (!messages.length || messages.length > 6) {
    return NextResponse.json({ error: "Send between 1 and 6 recent messages." }, { status: 400 });
  }
  if (messages.some((message) =>
    !["user", "assistant"].includes(message.role || "") ||
    typeof message.content !== "string" ||
    message.content.length > 2_000
  )) {
    return NextResponse.json({ error: "Messages must be plain text under 2,000 characters each." }, { status: 400 });
  }

  try {
    const upstream = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: FREE_MODEL,
        messages: [
          {
            role: "system",
            content: "You are Orchestrator's practical business operations copilot. Help with planning, writing, analysis, and workflow design. You cannot see the user's private workspace records or connected accounts, and you cannot execute external actions. Never claim an action was completed. Ask for approval before recommending consequential external actions. Be concise, specific, and honest. Do not ask for passwords, API keys, payment details, or sensitive personal information.",
          },
          ...messages,
        ],
        max_tokens: 500,
        temperature: 0.3,
        stream: false,
      }),
      cache: "no-store",
    });

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => "");
      const status = upstream.status === 429 ? 429 : upstream.status === 401 || upstream.status === 403 ? 503 : 502;
      return NextResponse.json(
        { error: status === 429
          ? "The free model is temporarily rate-limited. Try again later."
          : status === 503
            ? "Vercel AI Gateway authentication or free-model access is unavailable. No paid fallback was attempted."
            : "The free AI model is temporarily unavailable. No paid fallback was attempted.",
          providerStatus: upstream.status,
          detail: detail.slice(0, 300),
        },
        { status, headers: { "Cache-Control": "no-store" } }
      );
    }

    const data = await upstream.json();
    const content = data?.choices?.[0]?.message?.content;
    const answer = typeof content === "string"
      ? content
      : Array.isArray(content)
        ? content.map((part: { text?: string }) => part?.text || "").join("")
        : "";
    if (!answer) {
      return NextResponse.json({ error: "The free model returned an empty response." }, { status: 502 });
    }

    return NextResponse.json(
      { answer, model: FREE_MODEL, paidFallback: false },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not reach Vercel AI Gateway. No paid fallback was attempted." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
