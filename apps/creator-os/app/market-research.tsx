"use client";

import { useMemo, useState } from "react";

type Saved={id:string;title:string;detail:string;status:string;createdAt:string};
type Result={title:string;url:string;source:string;summary:string;date?:string};
type Props={records:Saved[];addRecord:(module:string,title:string,detail:string)=>void;removeRecord:(module:string,id:string)=>void};

export default function MarketResearch({records,addRecord,removeRecord}:Props){
 const [query,setQuery]=useState("");const [industry,setIndustry]=useState("General market");const [audience,setAudience]=useState("");const [competitors,setCompetitors]=useState("");const [notes,setNotes]=useState("");const [results,setResults]=useState<Result[]>([]);const [warnings,setWarnings]=useState<string[]>([]);const [busy,setBusy]=useState(false);const [error,setError]=useState("");
 const saved=useMemo(()=>records.filter(r=>r.title.startsWith("MARKET RESEARCH | ")),[records]);
 async function search(){if(query.trim().length<2)return;setBusy(true);setError("");setWarnings([]);try{const r=await fetch(`/api/market-research?q=${encodeURIComponent(query.trim())}`);const j=await r.json();if(!r.ok)throw new Error(j.error||"Research search failed");setResults(j.results||[]);setWarnings(j.warnings||[]);}catch(e){setError(e instanceof Error?e.message:"Could not load research.");}finally{setBusy(false);}}
 function save(){if(!query.trim())return;addRecord("business",`MARKET RESEARCH | ${query.trim()}`,JSON.stringify({industry,audience,competitors,notes,links:results.map(r=>({title:r.title,url:r.url,source:r.source})),savedAt:new Date().toISOString()}));}
 return <section className="module-page" style={{display:"grid",gap:14}}>
  <div className="page-heading"><div><div className="eyebrow">BUSINESS INTELLIGENCE · MARKET VALIDATION</div><h1>Market Research Lab</h1><p>Explore demand signals, competitors, customer segments and market opportunities before investing in a new idea.</p></div><span className="status ready">Free public research sources</span></div>
  <div className="settings-grid">
   <article className="surface"><div className="eyebrow">01 · DISCOVERY</div><h3>Market & trend search</h3><p>Search recent global news and public technology discussions, plus background references.</p></article>
   <article className="surface"><div className="eyebrow">02 · VALIDATION</div><h3>Competitor & customer map</h3><p>Record alternatives, target buyers, unmet needs and evidence that people will pay.</p></article>
   <article className="surface"><div className="eyebrow">03 · STRATEGY</div><h3>SWOT & positioning</h3><p>Organize strengths, weaknesses, opportunities, threats and a clear reason to choose your offer.</p></article>
   <article className="surface"><div className="eyebrow">04 · DECISION</div><h3>Opportunity scorecard</h3><p>Assess demand, competition, willingness to pay, delivery difficulty and expected margin.</p></article>
  </div>
  <article className="surface" style={{padding:18,display:"grid",gap:10}}>
   <div className="section-head"><div><h3>Live research search</h3><p>Search across Hacker News, GDELT global news and Wikipedia. Public sources may be incomplete or rate-limited.</p></div></div>
   <div className="record-fields"><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Market, product, customer problem or keyword…" aria-label="Research query"/><button className="button-primary" disabled={busy||query.trim().length<2} onClick={()=>void search()}>{busy?"Searching…":"Search market"}</button></div>
   {error&&<div className="notice"><p>{error}</p></div>}
   {warnings.map(w=><p key={w} style={{fontSize:10,color:"var(--muted)"}}>{w}</p>)}
   {results.length>0&&<><div className="records-heading"><div><h3>{results.length} research results</h3><p>Use these as discovery leads, not proof of market size or customer demand.</p></div><button className="button-secondary" onClick={save}>Save research pack</button></div>
    {results.map((r,i)=><div className="record-row" key={r.url||i}><div className="record-main"><strong>{r.title}</strong><p>{r.source} · {r.summary}</p>{r.date&&<small>{r.date}</small>}<p><a href={r.url} target="_blank" rel="noreferrer">Open original source ↗</a></p></div></div>)}
   </>}
  </article>
  <article className="surface" style={{padding:18,display:"grid",gap:10}}>
   <div className="section-head"><div><h3>Opportunity validation canvas</h3><p>Capture the assumptions that must be tested before building.</p></div></div>
   <select value={industry} onChange={e=>setIndustry(e.target.value)}><option>General market</option><option>Renovation & home services</option><option>Software / SaaS</option><option>Creator economy</option><option>Property & rentals</option><option>Automotive / car sharing</option><option>Education & HR</option><option>Retail / ecommerce</option></select>
   <textarea value={audience} onChange={e=>setAudience(e.target.value)} rows={2} placeholder="Target customer: who has this problem, how often and how urgently?"/>
   <textarea value={competitors} onChange={e=>setCompetitors(e.target.value)} rows={3} placeholder="Competitors / substitutes: who already solves it, what do they charge, and where are they weak?"/>
   <textarea value={notes} onChange={e=>setNotes(e.target.value)} rows={4} placeholder="Evidence & SWOT: customer interviews, search demand, reviews, strengths, weaknesses, opportunities, threats, pricing evidence and source links…"/>
   <button className="button-primary" onClick={save} disabled={!query.trim()&&!audience.trim()&&!competitors.trim()&&!notes.trim()}>Save opportunity research</button>
  </article>
  <article className="surface" style={{padding:18}}>
   <div className="section-head"><div><h3>Saved market research</h3><p>{saved.length} saved research pack{saved.length===1?"":"s"} · stored in Business Empire workspace</p></div></div>
   {saved.length?saved.map(s=><div className="record-row" key={s.id}><div className="record-main"><strong>{s.title.replace("MARKET RESEARCH | ","")}</strong><p>{s.createdAt} · {s.status}</p></div><button className="delete-record" onClick={()=>removeRecord("business",s.id)}>Delete</button></div>):<p className="page-subtitle">No research saved yet.</p>}
  </article>
  <div className="notice"><strong>Research quality matters</strong><p>These free search feeds do not provide verified total addressable market, paid keyword volumes, audited competitor revenue or customer willingness-to-pay. Validate with primary sources, customer interviews, actual quotes and small paid pilots. AI-generated estimates should never be treated as measured market facts.</p></div>
 </section>;
}
