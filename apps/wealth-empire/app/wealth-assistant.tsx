"use client";

import { FormEvent, useState } from "react";

type Message = { role: "user" | "assistant"; content: string };
const starters = [
  "Help me evaluate a stock before I buy it.",
  "Compare two companies and explain which has the stronger case.",
  "Build a lower-risk plan for investing CAD $100.",
  "Review my proposed entry price, stop level and position size."
];

export default function WealthAssistant() {
  const [messages,setMessages]=useState<Message[]>([]);
  const [prompt,setPrompt]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");

  async function submit(event:FormEvent<HTMLFormElement>, text=prompt) {
    event.preventDefault();
    const content=text.trim();
    if(!content||busy)return;
    const next=[...messages,{role:"user" as const,content}].slice(-10);
    setMessages(next);setPrompt("");setBusy(true);setError("");
    try {
      const response=await fetch("/api/wealth-assistant",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:next})});
      const data=await response.json();
      if(!response.ok)throw new Error(data.error||"Assistant request failed.");
      setMessages(current=>[...current,{role:"assistant",content:data.answer}].slice(-10));
    } catch(e) { setError(e instanceof Error?e.message:"Assistant request failed."); }
    finally { setBusy(false); }
  }

  return <main className="shell">
    <nav className="nav"><a className="brand" href="/">Wealth Empire AI</a><span className="pill">BUY-SIDE RESEARCH COPILOT</span></nav>
    <section className="hero">
      <div className="eyebrow">ORCHESTRATOR · WEALTH EMPIRE</div>
      <h1>Make more disciplined buy decisions.</h1>
      <p>Ask about a stock, ETF or proposed trade. Get a structured review of the business, valuation, risks, entry plan and position sizing before you commit capital.</p>
      <div className="actions"><a className="primary" href="#assistant">Ask the assistant</a><a className="secondary" href="#method">How it evaluates a buy</a></div>
    </section>
    <section id="assistant" className="panel" style={{padding:24,marginBottom:24}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:12,alignItems:"center",flexWrap:"wrap"}}>
        <div><div className="eyebrow">AI INVESTMENT RESEARCH</div><h2 style={{margin:"8px 0"}}>Your buying assistant</h2><p style={{margin:0,color:"#9ba8c1"}}>Educational analysis · No trade execution</p></div>
        <span className="pill">Approval-first</span>
      </div>
      <div aria-live="polite" style={{display:"grid",gap:12,margin:"22px 0",minHeight:150}}>
        {!messages.length&&<div className="panel" style={{padding:18,background:"#111827"}}><strong>Start with a decision, not a ticker tip.</strong><p style={{color:"#9ba8c1"}}>Tell me what you are considering, your time horizon and how much you can afford to lose.</p><div style={{display:"grid",gap:8}}>{starters.map(s=><button key={s} type="button" className="secondary" style={{textAlign:"left",padding:12}} onClick={e=>{const form=e.currentTarget.closest("section")?.querySelector("form");setPrompt(s);form?.scrollIntoView({behavior:"smooth",block:"center"});}}>{s}</button>)}</div></div>}
        {messages.map((m,i)=><div key={i} style={{justifySelf:m.role==="user"?"end":"stretch",maxWidth:"95%",padding:15,borderRadius:12,border:"1px solid #293548",background:m.role==="user"?"#1c2b43":"#101827",whiteSpace:"pre-wrap",lineHeight:1.6}}><strong style={{display:"block",fontSize:11,marginBottom:7,color:"#9ba8c1"}}>{m.role==="user"?"YOU":"WEALTH ASSISTANT"}</strong>{m.content}</div>)}
        {busy&&<p role="status">Reviewing your question…</p>}
      </div>
      {error&&<div role="alert" className="notice"><strong>Assistant unavailable</strong><p>{error}</p></div>}
      <form onSubmit={e=>submit(e)} style={{display:"grid",gap:10}}>
        <textarea aria-label="Ask the investment assistant" rows={4} maxLength={2000} value={prompt} onChange={e=>setPrompt(e.target.value)} placeholder="Example: Evaluate a Canadian bank ETF for a 3-year horizon. I have CAD $100 and want to limit downside…" style={{width:"100%",resize:"vertical",padding:14,borderRadius:10,border:"1px solid #344155",background:"#0b1220",color:"white",font:"inherit"}}/>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,flexWrap:"wrap"}}><small style={{color:"#9ba8c1"}}>{prompt.length}/2,000 · Up to 6 requests/minute and 20/day per running instance</small><button className="primary" type="submit" disabled={busy||!prompt.trim()}>{busy?"Analyzing…":"Review this decision"}</button></div>
      </form>
    </section>
    <section id="method"><h2 className="sectionTitle">How it reviews a potential buy</h2><div className="grid">
      {["Business quality & financial health","Valuation & expected return assumptions","Downside, volatility & concentration risk","Entry price, position size & exit conditions","Fees, FX and Canadian tax considerations","Evidence quality, data freshness & unknowns"].map(x=><article className="panel" key={x}><h3>{x}</h3><p>Explained with assumptions and uncertainty rather than unsupported price targets or promises.</p></article>)}
    </div></section>
    <div className="notice" style={{marginTop:20}}><strong>Important guardrails</strong><p>This assistant does not have verified live market prices or your brokerage holdings. It will not invent quotes, guarantee profit, place orders or move money. Confirm current prices and account details in Wealthsimple or moomoo before acting. Your 50/50 realized-profit allocation is separate from this research assistant.</p></div>
    <footer className="foot">Wealth Empire AI · Research support, not financial advice</footer>
  </main>;
}
