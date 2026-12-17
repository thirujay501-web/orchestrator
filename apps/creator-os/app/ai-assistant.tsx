"use client";

import { FormEvent, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };

const modelOptions = [
  {
    id: "google/gemini-2.5-flash-lite",
    name: "Gemini 2.5 Flash Lite",
    price: "Metered",
    detail: "Google Gemini · low-cost model billed by token through Vercel AI Gateway",
  },
] as const;

export default function AiAssistant({ getAccessToken }: { getAccessToken: () => Promise<string | null> }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<string>("google/gemini-2.5-flash-lite");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const selectedModel = modelOptions.find((item) => item.id === model) ?? modelOptions[0];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const content = prompt.trim();
    if (!content || busy) return;
    const token = await getAccessToken();
    if (!token) {
      setError("Sign in to Orchestrator before using the AI assistant.");
      return;
    }
    const next = [...messages, { role: "user" as const, content }].slice(-6);
    setMessages(next);
    setPrompt("");
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/ai", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
        body: JSON.stringify({ model, messages: next }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI request failed.");
      setMessages((current) => [
        ...current,
        { role: "assistant" as const, content: data.answer },
      ].slice(-6));
    } catch (err) {
      setError(err instanceof Error ? err.message : "AI request failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <div className="eyebrow">AI WORKSPACE · MODEL CHOICE</div>
      <h1>AI Assistant</h1>
      <p className="page-subtitle">
        Gemini is configured for business planning, writing, analysis and workflow design. Availability is confirmed only after a successful request.
      </p>
      <div className="surface" style={{ padding: 22, marginTop: 20 }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
          <div>
            <h2 style={{ margin: 0 }}>Orchestrator Copilot</h2>
            <p style={{ margin: "6px 0 0", color: "var(--muted, #87909f)" }}>
              Google Gemini via Vercel AI Gateway · project budget must be verified in Vercel
            </p>
          </div>
          <span className="status pending">Live check required</span>
        </div>
        <label htmlFor="ai-model" style={{ display: "block", marginTop: 20, marginBottom: 7, fontWeight: 600 }}>
          AI model
        </label>
        <select
          id="ai-model"
          value={model}
          onChange={(event) => setModel(event.target.value)}
          disabled={busy}
          style={{ width: "100%", border: "1px solid var(--border, #d9dee7)", borderRadius: 10, padding: 12, font: "inherit", background: "var(--background, white)", color: "inherit" }}
        >
          {modelOptions.map((option) => (
            <option key={option.id} value={option.id}>{option.name} · {option.price}</option>
          ))}
        </select>
        <p style={{ margin: "7px 0 0", color: "var(--muted, #87909f)", fontSize: 13 }}>
          {selectedModel.detail}
        </p>
        <div aria-live="polite" style={{ display: "grid", gap: 12, margin: "20px 0", minHeight: 120 }}>
          {messages.length === 0 && (
            <div className="empty-state" style={{ padding: 24 }}>
              <strong>What should we work on?</strong>
              <p>Ask for a lead follow-up plan, a marketing draft, a workflow outline or a business analysis.</p>
            </div>
          )}
          {messages.map((message, index) => (
            <div
              key={index}
              style={{ justifySelf: message.role === "user" ? "end" : "stretch", maxWidth: "90%", background: message.role === "user" ? "var(--surface-2, #eef1f5)" : "transparent", border: "1px solid var(--border, #e4e7ec)", borderRadius: 12, padding: 14, whiteSpace: "pre-wrap", lineHeight: 1.55 }}
            >
              <strong style={{ display: "block", fontSize: 12, marginBottom: 6 }}>
                {message.role === "user" ? "YOU" : "ORCHESTRATOR AI"}
              </strong>
              {message.content}
            </div>
          ))}
          {busy && <p role="status">Generating with {selectedModel.name}…</p>}
        </div>
        {error && (
          <div className="notice" role="alert">
            <strong>AI unavailable</strong>
            <p>{error}</p>
          </div>
        )}
        <form onSubmit={submit} style={{ display: "grid", gap: 10 }}>
          <textarea
            aria-label="Message for Orchestrator AI"
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
            maxLength={2000}
            rows={3}
            placeholder="Ask Orchestrator AI to help with…"
            style={{ width: "100%", resize: "vertical", border: "1px solid var(--border, #d9dee7)", borderRadius: 10, padding: 12, font: "inherit", background: "var(--background, white)", color: "inherit" }}
          />
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
            <small style={{ color: "var(--muted, #87909f)" }}>
              {prompt.length}/2,000 characters · best-effort per-user limit: 6/minute and 20/day per instance
            </small>
            <button className="button-primary" type="submit" disabled={busy || !prompt.trim()}>
              {busy ? "Working…" : "Send to AI"}
            </button>
          </div>
        </form>
      </div>
      <div className="notice" style={{ marginTop: 16 }}>
        <strong>Usage and privacy</strong>
        <p>
          Gemini 2.5 Flash Lite is the only active model for now. It is metered by token through Vercel AI Gateway; the actual project spend limit must be checked in Vercel before relying on a budget ceiling. Claude and DeepSeek will remain inactive until their provider credentials are securely installed. The app sends only the conversation messages shown here; it cannot read private workspace records or execute external actions. No automatic paid fallback is used. Never enter passwords, API keys, payment details or sensitive customer information.
        </p>
      </div>
    </div>
  );
}
