"use client";
import { FormEvent, useEffect, useState } from "react";
import { createClient } from "@supabase/supabase-js";
type Message = { role: "user" | "assistant"; content: string };
const suggestions = [
  { label: "Improve Orchestrator", prompt: "Review Orchestrator as a SaaS product. Identify the five highest-impact improvements for customer value, activation, retention, security and revenue. Separate quick wins from work that requires integrations." },
  { label: "Build a sales engine", prompt: "Design a practical sales pipeline for Orchestrator. Define the ideal first customer, qualification questions, follow-up stages, pricing experiments and weekly KPIs." },
  { label: "Grow my creator channel", prompt: "Create a data-aware YouTube growth plan for my connected creator workflow. Suggest content experiments, repeatable production steps and measurable outcomes. Do not claim live analytics unless supplied." },
  { label: "Automate operations", prompt: "Find repetitive Orchestrator operations that can be safely automated. For each, define trigger, inputs, approval checkpoint, failure handling and measurable benefit." },
];
const supabase = () => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  return url && key ? createClient(url, key) : null;
};
export default function AssistantPanel() {
  const [client] = useState(supabase);
  const [messages, setMessages] = useState<Message[]>([]);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => { if (!client) return; client.auth.getSession().then(({data}) => setSignedIn(!!data.session)); const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>setSignedIn(!!session)); return ()=>subscription.unsubscribe(); },[client]);
  async function send(event: FormEvent) {
    event.preventDefault(); if (!client || !prompt.trim() || busy) return;
    const {data} = await client.auth.getSession(); const token = data.session?.access_token;
    if (!token) { setError("Sign in using the Cloud Account panel first."); return; }
    const next = [...messages, {role:"user" as const,content:prompt.trim()}]; setMessages(next); setPrompt(""); setBusy(true); setError("");
    try {
      const response = await fetch("/api/assistant",{method:"POST",headers:{"Content-Type":"application/json",Authorization:`Bearer ${token}`},body:JSON.stringify({messages:next})});
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Assistant request failed.");
      setMessages([...next,{role:"assistant",content:result.message}]);
    } catch(e) { setError(e instanceof Error?e.message:"Assistant unavailable."); }
    finally { setBusy(false); }
  }
  return <div className="phase3-card ai-assistant">
    <div className="phase3-card-head"><strong>Orchestrator AI</strong><span>{signedIn?"Account connected":"Sign-in required"}</span></div>
    <div className="ai-chat-log">{messages.length?messages.map((m,i)=><div className={`ai-message ${m.role}`} key={i}><b>{m.role==="user"?"You":"Orchestrator"}</b><p>{m.content}</p></div>):<div className="ai-empty">Ask for help planning content, organizing operations, analyzing a workflow or building an app.</div>}</div>
    <div className="ai-prompt-suggestions" aria-label="Suggested prompts">
      {suggestions.map((suggestion) => <button key={suggestion.label} type="button" className="button-secondary" disabled={busy} onClick={() => setPrompt(suggestion.prompt)}>{suggestion.label}</button>)}
    </div>
    <form className="phase3-form" onSubmit={send}><textarea value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="What would you like Orchestrator to help with?" rows={3} maxLength={6000}/><button disabled={busy||!signedIn||!prompt.trim()}>{busy?"Thinking…":"Send message"}</button></form>
    {error&&<p className="cloud-error">{error}</p>}
    <small>AI runs on Cloudflare Workers AI using the free daily allocation. There is no paid-provider fallback. When the free allowance is exhausted, requests pause until it resets. Never enter passwords or API keys here.</small>
  </div>;
}