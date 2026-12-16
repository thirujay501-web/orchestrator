import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const fail = (message: string, status: number) =>
  NextResponse.json({ error: message }, { status, headers: { "Cache-Control": "no-store" } });

const instructions = `You are Orchestrator AI, the operations and product-building copilot inside Orchestrator, a unified workspace for creators, small businesses, app projects, wealth research notes, property operations and workflow automation.

Help users turn goals into clear plans, useful product improvements, customer value and measurable business outcomes. Prefer practical next actions, concise explanations and reusable deliverables.

Product boundaries:
- Orchestrator currently has creator, business, app factory, wealth, property, Airbnb-host and Turo-fleet workspaces, plus an assistant and background job console.
- A ChatGPT-connected plugin does not automatically grant this website access to that provider account. Only claim live access when the website's own OAuth/API integration has been configured and verified.
- Never claim an email was sent, a post was published, a lead was enriched, an investment was traded, a booking was changed, or a background job completed unless the relevant integration confirms the action.
- Treat external actions, spending, publishing, sending messages, changing customer records and financial transactions as requiring explicit user approval.
- Never ask users to paste passwords, API keys, recovery codes or banking credentials.
- For financial topics, provide general education and calculations, not personalized buy/sell instructions.
- If asked to improve the software, prioritize security, reliability, user value, measurable activation/retention and low operating cost. Distinguish implemented features from recommendations.`;

export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return fail("Cloud authentication is not configured.", 503);

  const sessionToken = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!sessionToken) return fail("Sign in to use the assistant.", 401);

  const supabase = createClient(url, key, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${sessionToken}` } },
  });
  const { data: auth, error: authError } = await supabase.auth.getUser(sessionToken);
  if (authError || !auth.user) return fail("Your session is invalid or expired.", 401);

  let body: { messages?: Array<{ role?: string; content?: string }> };
  try {
    body = await request.json();
  } catch {
    return fail("Invalid request body.", 400);
  }

  const rawMessages = Array.isArray(body.messages) ? body.messages.slice(-10) : [];
  const messages = rawMessages
    .filter((message) =>
      (message.role === "user" || message.role === "assistant") &&
      typeof message.content === "string" &&
      message.content.trim().length > 0
    )
    .map((message) => ({
      role: message.role as "user" | "assistant",
      content: message.content!.trim().slice(0, 3000),
    }));

  const totalCharacters = messages.reduce((total, message) => total + message.content.length, 0);
  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return fail("Send a user message to continue.", 400);
  }
  if (totalCharacters > 12000) {
    return fail("This conversation is too long. Start a new chat or shorten the messages.", 413);
  }

  // Vercel injects this short-lived OIDC token into Function requests. A Gateway
  // API key remains supported for local development or explicitly configured deployments.
  const gatewayToken =
    request.headers.get("x-vercel-oidc-token") ||
    process.env.VERCEL_OIDC_TOKEN ||
    process.env.AI_GATEWAY_API_KEY;

  if (!gatewayToken) {
    return fail("AI Gateway is not configured for this deployment. Enable Vercel AI Gateway or add its server-side API key.", 503);
  }

  let response: Response;
  try {
    response = await fetch("https://ai-gateway.vercel.sh/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${gatewayToken}`,
        "Content-Type": "application/json",
        "http-referer": "https://orchestrator2.vercel.app",
        "x-title": "Orchestrator",
      },
      body: JSON.stringify({
        model: process.env.AI_GATEWAY_MODEL || "openai/gpt-6-luna",
        instructions,
        input: messages,
        max_output_tokens: 900,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(25000),
    });
  } catch {
    return fail("The AI service could not be reached. Please try again shortly.", 502);
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 429) return fail("The AI service is busy or its usage limit was reached. Try again later.", 429);
    if (response.status === 401) return fail("AI Gateway authorization is not enabled for this deployment.", 503);
    if (response.status === 403) return fail("Vercel AI Gateway requires billing activation. The connected Vercel team must add a payment method to activate its free credits. Orchestrator has not added a payment method.", 503);
    return fail("The AI provider could not complete this request.", 502);
  }

  const message = (data.output || [])
    .flatMap((item: { content?: Array<{ type?: string; text?: string }> }) => item.content || [])
    .filter((part: { type?: string }) => part.type === "output_text")
    .map((part: { text?: string }) => part.text || "")
    .join("\n");

  return NextResponse.json(
    { message: message || "I couldn't generate a response. Please try again." },
    { headers: { "Cache-Control": "no-store" } }
  );
}
