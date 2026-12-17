"use client";

import { useEffect, useState } from "react";
import CryptoMarket from "./crypto-market";

type Props = {
  records: { id: string; title: string; detail: string; status: string; createdAt: string }[];
  addRecord: (module: string, title: string, detail: string) => void;
  removeRecord: (module: string, id: string) => void;
};

export default function StockResearch({ records, addRecord, removeRecord }: Props) {
  const [a,setA]=useState("");
  const [b,setB]=useState("");
  const [notes,setNotes]=useState("");
  const [kind,setKind]=useState("Long-term fundamentals");
  const [ticker,setTicker]=useState("");
  const [thesis,setThesis]=useState("");
  const [risk,setRisk]=useState("");
  const [horizon,setHorizon]=useState("3–5 years");
  const [watch,setWatch]=useState("");
  const [veStatus,setVeStatus]=useState<{reachable:boolean;publicResearch:boolean;privateAccount:boolean;message:string}|null>(null);
  const [veTicker,setVeTicker]=useState("TSX:RY");
  const [veResult,setVeResult]=useState("");
  const [veBusy,setVeBusy]=useState(false);
  const [veError,setVeError]=useState("");
  useEffect(()=>{let alive=true;fetch("/api/integrations/valuedge").then(r=>r.json()).then(d=>{if(alive)setVeStatus(d)}).catch(()=>{if(alive)setVeStatus({reachable:false,publicResearch:false,privateAccount:false,message:"Could not check ValuEdge connection."})});return()=>{alive=false}},[]);
  const lookupValuEdge=async()=>{setVeBusy(true);setVeError("");setVeResult("");try{const r=await fetch("/api/integrations/valuedge",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({ticker:veTicker})});const d=await r.json();if(!r.ok)throw new Error(d.error||"ValuEdge lookup failed.");setVeResult(JSON.stringify(d.result,null,2));}catch(e){setVeError(e instanceof Error?e.message:"ValuEdge lookup failed.");}finally{setVeBusy(false)}};
  const saveCompare=()=>{ if(a.trim()&&b.trim()) { addRecord("wealth",`Compare ${a.trim().toUpperCase()} vs ${b.trim().toUpperCase()}`,`Framework: ${kind}. Horizon: ${horizon}. Research notes: ${notes.trim()||"Not entered"}. Compare using the checklist: business quality, revenue growth, margins, free cash flow, balance sheet, valuation, competitive advantage, dilution, risks and catalysts. No live quote or verified financial figures included.`); setNotes(""); }};
  const saveThesis=()=>{if(ticker.trim()&&thesis.trim()){addRecord("wealth",ticker.trim().toUpperCase(),`Investment thesis: ${thesis.trim()} | Key risks: ${risk.trim()||"Not entered"} | Horizon: ${horizon}. Verify source data and valuation before making a decision.`);setTicker("");setThesis("");setRisk("");}};
  return <div style={{display:"grid",gap:16,marginTop:18}}>
    <div className="page-heading" style={{marginBottom:0}}><div><div className="eyebrow">WEALTH EMPIRE · STOCK RESEARCH</div><h2>Stock Research Desk</h2><p>Compare companies, structure your thesis, track risks and review portfolio data responsibly.</p></div></div>
    <div className="surface" style={{padding:18}}>
      <div className="eyebrow">VALUEDGE · REMOTE MCP</div><h3>ValuEdge research connection</h3>
      <p className="page-subtitle">{veStatus?.message||"Checking ValuEdge service…"}</p>
      <div className="settings-grid" style={{marginTop:12}}>
        <div><strong>Service</strong><p><span className={veStatus?.reachable?"status ready":"status pending"}>{veStatus?.reachable?"Reachable":"Checking / unavailable"}</span></p></div>
        <div><strong>Public security lookup</strong><p><span className={veStatus?.publicResearch?"status ready":"status pending"}>{veStatus?.publicResearch?"Available":"Not verified"}</span></p></div>
        <div><strong>Private portfolio</strong><p><span className="status pending">OAuth authorization required</span></p></div>
      </div>
      <div className="record-fields" style={{marginTop:14}}><input aria-label="ValuEdge ticker" value={veTicker} onChange={e=>setVeTicker(e.target.value)} placeholder="Ticker (e.g. TSX:RY)"/><button className="button-primary" type="button" onClick={lookupValuEdge} disabled={veBusy||!veTicker.trim()}>{veBusy?"Looking up…":"Search with ValuEdge"}</button></div>
      {veError&&<p role="alert" className="page-subtitle">{veError}</p>}
      {veResult&&<pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere",padding:12,borderRadius:10,background:"var(--panel, #101827)",maxHeight:260,overflow:"auto"}}>{veResult}</pre>}
      <p className="page-subtitle" style={{marginTop:12}}>This securely calls ValuEdge from the server. Personal portfolio, watchlist, screening and metered valuation tools require you to complete ValuEdge OAuth. This integration does not place trades or move money.</p>
      <p><a href="https://valuedge.app/connect" target="_blank" rel="noreferrer">Open ValuEdge connection guide ↗</a></p>
    </div>
    <div className="settings-grid">
      <article className="surface" style={{padding:18}}><div className="eyebrow">01 · SIDE-BY-SIDE</div><h3>Compare two stocks</h3><p className="page-subtitle">Build a consistent research checklist before choosing between companies.</p>
        <div className="record-fields"><input value={a} onChange={e=>setA(e.target.value)} placeholder="First ticker (e.g. MSFT)" aria-label="First stock ticker"/><input value={b} onChange={e=>setB(e.target.value)} placeholder="Second ticker (e.g. GOOGL)" aria-label="Second stock ticker"/></div>
        <select value={kind} onChange={e=>setKind(e.target.value)} style={{width:"100%",marginTop:10}}><option>Long-term fundamentals</option><option>Dividend quality</option><option>Growth vs valuation</option><option>Balance sheet and cash flow</option><option>Risk and diversification</option></select>
        <select value={horizon} onChange={e=>setHorizon(e.target.value)} style={{width:"100%",marginTop:10}}><option>Under 1 year</option><option>1–3 years</option><option>3–5 years</option><option>5+ years</option></select>
        <textarea value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Paste sourced figures or notes: revenue growth, P/E, free cash flow, debt, dividend yield, payout ratio, risks..." rows={4} style={{width:"100%",marginTop:10}}/>
        <button className="button-primary" type="button" onClick={saveCompare} disabled={!a.trim()||!b.trim()} style={{marginTop:10}}>Save comparison to Wealth Empire</button>
      </article>
      <article className="surface" style={{padding:18}}><div className="eyebrow">02 · INVESTMENT THESIS</div><h3>Write a stock thesis</h3><p className="page-subtitle">Record why you are researching a company and what would invalidate the thesis.</p>
        <input value={ticker} onChange={e=>setTicker(e.target.value)} placeholder="Ticker symbol" aria-label="Thesis ticker" style={{width:"100%"}}/>
        <textarea value={thesis} onChange={e=>setThesis(e.target.value)} placeholder="Why might this business compound value? What evidence supports the thesis?" rows={3} style={{width:"100%",marginTop:10}}/>
        <textarea value={risk} onChange={e=>setRisk(e.target.value)} placeholder="What could go wrong? Debt, competition, regulation, dilution, cyclicality..." rows={3} style={{width:"100%",marginTop:10}}/>
        <button className="button-primary" type="button" onClick={saveThesis} disabled={!ticker.trim()||!thesis.trim()} style={{marginTop:10}}>Save thesis</button>
      </article>
    </div>
    <article className="surface" style={{padding:18}}><div className="eyebrow">03 · DUE-DILIGENCE SCORECARD</div><h3>What to compare before investing</h3>
      <div className="settings-grid">{[
        ["Business quality","Revenue durability, competitive advantage, customer concentration and management execution."],
        ["Growth quality","Organic growth, recurring revenue, unit economics and whether growth requires heavy dilution."],
        ["Profitability & cash","Gross / operating margins, free cash flow conversion and capital intensity."],
        ["Balance sheet","Net debt, interest coverage, liquidity, maturity schedule and off-balance-sheet risks."],
        ["Valuation","P/E, EV/EBITDA, price/sales or cash-flow yield compared with growth, peers and history."],
        ["Dividends","Yield, payout ratio, free-cash-flow coverage, dividend growth and balance-sheet support."],
        ["Risk & catalysts","Regulatory exposure, cyclicality, customer concentration, upcoming catalysts and thesis breakers."],
        ["Portfolio fit","Sector overlap, geography, currency exposure, position size and correlation with existing holdings."]
      ].map(([t,d])=><div key={t} style={{border:"1px solid var(--border)",borderRadius:12,padding:12}}><strong>{t}</strong><p style={{fontSize:12,color:"var(--muted)",marginBottom:0}}>{d}</p></div>)}</div>
    </article>
    <article className="surface" style={{padding:18}}><div className="eyebrow">04 · VALUEDGE DATA WORKFLOW</div><h3>What connected brokerage data can help with</h3><ol style={{paddingLeft:20,lineHeight:1.8,fontSize:13}}><li>Account balances and saved position snapshots, with original currencies preserved.</li><li>Portfolio concentration and valuation coverage for the priced subset.</li><li>Recorded cash dividends and imported transactions, noting that history may be incomplete.</li><li>Position-level cost-basis coverage where the provider has supplied it.</li><li>Review of data freshness and last successful sync before relying on a report.</li></ol><p className="page-subtitle">ValuEdge analysis is based on saved snapshots and cached prices; it is not live order status, a complete performance history or trade execution.</p></article>
    <article className="surface" style={{padding:18}}><div className="section-head"><div><h3>Saved stock research</h3><p>{records.length} saved research item{records.length===1?"":"s"} in your Wealth Empire workspace</p></div></div>{records.length?records.map(r=><div className="record-row" key={r.id}><div className="record-main"><strong>{r.title}</strong><p>{r.detail}</p><small>{r.status} · {r.createdAt}</small></div><button className="delete-record" type="button" onClick={()=>removeRecord("wealth",r.id)}>Delete</button></div>):<p className="page-subtitle">No research saved yet. Start with a comparison or thesis above.</p>}</article>
    <CryptoMarket records={records} addRecord={addRecord} removeRecord={removeRecord} />
    <div className="notice"><strong>Important</strong><p>This is a research and education workspace, not a live quote terminal. Enter source-dated figures and verify them against company filings. No trades are placed and no stock is automatically recommended.</p></div>
  </div>;
}
