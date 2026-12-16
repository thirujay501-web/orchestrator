import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
export const runtime = "nodejs";
const fail = (message: string, status: number) => NextResponse.json({ error: message }, { status });
export async function POST(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, openaiKey = process.env.OPENAI_API_KEY;
  if (!url || !key) return fail("Cloud authentication is not configured.", 503);
  if (!openaiKey) return fail("AI is not configured. Add OPENAI_API_KEY in Vercel.", 503);
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!token) return fail("Sign in to use the assistant.", 401);
  const supabase = createClient(url, key, { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: auth, error: authError } = await supabase.auth.getUser(token);
  if (authError || !auth.user) return fail("Your session is invalid or expired.", 401);
  let body: { messages?: Array<{ role: string; content: string }> };
  try { body = await request.json(); } catch { return fail("Invalid request body.", 400); }
  const messages = (body.messages || []).slice(-12).filter((m) => ["user", "assistant"].includes(m.role) && typeof m.content === "string").map((m) => ({ role: m.role, content: m.content.slice(0, 6000) }));
  if (!messages.length || messages[messages.length - 1].role !== "user") return fail("Send a user message.", 400);
  const response = await fetch("https://api.openai.com/v1/responses", { method: "POST", headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" }, body: JSON.stringify({
    model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
    instructions: "You are the AI operations assistant inside Orchestrator, a unified workspace for creator operations, business management, app projects, wealth research notes, property operations and workflow automation. Be practical and concise. Never claim to have executed external actions unless a connected integration confirms it. Do not ask users to paste secrets. For financial topics, provide educational information and avoid personalized buy/sell instructions.",
    input: messages, max_output_tokens: 1200,
  }) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) return fail(data?.error?.message || "AI provider request failed.", response.status === 429 ? 429 : 502);
  const text = (data.output || []).flatMap((item: { content?: Array<{ type?: string; text?: string }> }) => item.content || []).filter((part: { type?: string }) => part.type === "output_text").map((part: { text?: string }) => part.text || "").join("\n");
  return NextResponse.json({ message: text || "I couldn't generate a response. Please try again." });
}
