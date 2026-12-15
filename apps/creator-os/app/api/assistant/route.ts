import { NextResponse } from "next/server";

export const runtime = "nodejs";

type ChatMessage = { role: "user" | "assistant"; content: string };

export async function POST(request: Request) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "AI is not configured yet. Add OPENAI_API_KEY to your Vercel environment variables." },
      { status: 503 },
    );
  }

  let body: { messages?: ChatMessage[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const messages = Array.isArray(body.messages)
    ? body.messages
        .filter((message): message is ChatMessage =>
          message &&
          (message.role === "user" || message.role === "assistant") &&
          typeof message.content === "string",
        )
        .slice(-20)
        .map((message) => ({ role: message.role, content: message.content.slice(0, 8000) }))
    : [];

  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return NextResponse.json({ error: "Send a message to start the conversation." }, { status: 400 });
  }

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-6.3-astra",
        instructions:
          "You are the AI assistant inside Orchestrator, a unified workspace for CreatorOS, Business Empire, AI App Factory, Wealth Empire, and Property Empire. Help the user plan, organize, draft, analyze, and operate these workspaces. Be clear about what the app can and cannot actually access or execute. Never claim to have completed external actions unless a connected integration confirms them.",
        input: messages.map((message) => ({
          role: message.role,
          content: message.content,
        })),
        max_output_tokens: 1200,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      return NextResponse.json(
        { error: data?.error?.message || "The AI service could not complete that request." },
        { status: response.status === 429 ? 429 : 502 },
      );
    }

    const answer =
      data.output_text ||
      data.output?.flatMap((item: { content?: Array<{ type?: string; text?: string }> }) =>
        item.content?.filter((part) => part.type === "output_text").map((part) => part.text || "") || [],
      ).join("\n") ||
      "I couldn't generate a response. Please try again.";

    return NextResponse.json({ answer });
  } catch {
    return NextResponse.json({ error: "Unable to reach the AI service. Please try again." }, { status: 502 });
  }
}
