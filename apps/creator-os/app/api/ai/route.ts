import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "../_lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MODELS = {
  "google/gemini-2.5-flash-lite": { label: "Gemini 2.5 Flash Lite", paid: true },
} as const;
type ModelId = keyof typeof MODELS;

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 6;
const MAX_PER_DAY = 20;
// Per-instance, per-user throttling is a best-effort abuse guard. It is not a
// substitute for a durable shared rate limiter across serverless instances.
const usage = new Map<string, { minuteStart: number; minuteCount: number; dayStart: number; dayCount: number }>();

function allowRequest(userId: string) {
  const now = Date.now();
  const day = Math.floor(now / 86_400_000) * 86_400_000;
  const current = usage.get(userId) ?? { minuteStart: now, minuteCount: 0, dayStart: day, dayCount: 0 };
  if (now - current.minuteStart >= WINDOW_MS) {
    current.minuteStart = now;
    current.minuteCount = 0;
  }
  if (current.dayStart !== day) {
    current.dayStart = day;
    current.dayCount = 0;
  }
  if (current.minuteCount >= MAX_PER_WINDOW || current.dayCount >= MAX_PER_DAY) {
    usage.set(userId, current);
    return false;
  }
  current.minuteCount += 1;
  current.dayCount += 1;
  usage.set(userId, current);
  // Bound memory growth on long-lived instances.
  if (usage.size > 5_000) {
    for (const [key, value] of usage) {
      if (now - value.dayStart >= 2 * 86_400_000) usage.delete(key);
      if (usage.size <= 4_000) break;
    }
  }
  return true;
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) {
    return NextResponse.json({ error: "Sign in to use Orchestrator AI." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const token = request.headers.get("x-vercel-oidc-token") || process.env.VERCEL_OIDC_TOKEN || process.env.AI_GATEWAY_API_KEY;
  if (!token) {
    return NextResponse.json(
      { error: "AI Gateway is not configured. Enable Vercel OIDC for this project or add AI_GATEWAY_API_KEY." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!allowRequest(auth.user.id)) {
    return NextResponse.json(
      { error: "AI request limit reached. Please try again later." },
      { status: 429, headers: { "Cache-Control": "no-store" } }
    );
  }

  let body: { model?: string; messages?: Array<{ role?: string; content?: string }> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const model = body.model && Object.prototype.hasOwnProperty.call(MODELS, body.model)
    ? body.model as ModelId
    : "google/gemini-2.5-flash-lite";
  const selected = MODELS[model];
  const messages = Array.isArray(body.messages) ? body.messages.slice(-6) : [];
  if (!messages.length) {
    return NextResponse.json({ error: "Send at least one message." }, { status: 400 });
  }
  if (messages.some((message) =>
    !["user", "assistant"].includes(message.role || "") ||
    typeof message.content !== "string" ||
    message.content.length > 2_000
  )) {
    return NextResponse.json({ error: "Messages must be plain text under 2,000 characters each." }, { status: 400 });
  }

  try {
    const requestBody: Record<string, unknown> = {
      model,
      messages: [
        {
          role: "system",
          content: "You are Orchestrator's practical business operations copilot. Help with planning, writing, analysis, and workflow design. You cannot see the user's private workspace records or connected accounts, and you cannot execute external actions. Never claim an action was completed. For investing, do not promise profits or a net-positive result; discuss downside, liquidity, fees, FX, taxes, uncertainty and position sizing, and recommend no trade when evidence is inadequate. Ask for approval before consequential external actions. Be concise, specific, and honest. Do not ask for passwords, API keys, payment details, or sensitive personal information. Return the user-facing answer directly; do not output private reasoning.",
        },
        ...messages,
      ],
      max_tokens: 900,
      temperature: 0.2,
      stream: false,
    };
    const upstream = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
      cache: "no-store",
      signal: AbortSignal.timeout(25_000),
    });

    if (!upstream.ok) {
      const detail = await upstream.text().catch(() => "");
      const status = upstream.status === 429 ? 429 : upstream.status === 401 || upstream.status === 403 ? 503 : 502;
      return NextResponse.json(
        {
          error: status === 429
            ? "This model is temporarily rate-limited. Try again later."
            : status === 503
              ? "Vercel AI Gateway denied access to Gemini. Check your AI Gateway credits and model access; no fallback model was used."
              : "The selected AI model is temporarily unavailable. No fallback model was used.",
          providerStatus: upstream.status,
          detail: detail.slice(0, 300),
        },
        { status, headers: { "Cache-Control": "no-store" } }
      );
    }

    const data = await upstream.json();
    const message = data?.choices?.[0]?.message;
    const content = message?.content ?? message?.output_text;
    const answer = typeof content === "string"
      ? content
      : Array.isArray(content)
        ? content.map((part: { text?: string }) => part?.text || "").join("")
        : "";
    if (!answer.trim()) {
      return NextResponse.json(
        { error: "The selected model returned no visible answer. Try a shorter prompt.", finishReason: data?.choices?.[0]?.finish_reason ?? null },
        { status: 502, headers: { "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      { answer: answer.trim(), model, modelLabel: selected.label, paid: selected.paid, paidFallback: false },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Could not reach Vercel AI Gateway. No fallback model was used." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
