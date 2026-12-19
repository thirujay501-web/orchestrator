"use client";

import {useCallback,useEffect,useState} from "react";

type Candidate={market:string;symbol:string;name:string|null;price:number|null;fairValue:number|null;opportunityScore:number|null;currency:string|null;riskFlags:string[];priceAsOf?:string|null;fairValueUpdatedAt?:string|null};
type Status={configured:boolean;marketDataConnected:boolean;tradingConnected:boolean;connections:Array<{resource:string;status:string;expiresAt:string|null;expired:boolean;updatedAt:string}>};
type Scan={provider:string;retrievedAt:string;candidateCount:number;candidates:Candidate[];basis:string;ranking?:string;errors?:Array<{market:string;message:string}>;screens?:{tsx?:{total?:number|null;resultSetComplete?:boolean};us?:{total?:number|null;resultSetComplete?:boolean}}};

export default function ValuEdgeResearch({getAccessToken,onOpenIntegrations}:{getAccessToken:()=>Promise<string|null>;onOpenIntegrations:()=>void}) {
 function formatMoney(value:number,currency:string|null){try{return new Intl.NumberFormat("en-CA",{style:"currency",currency:currency||"USD"}).format(value);}catch{return value.toFixed(2)+" "+(currency||"");}}
 const [status,setStatus]=useState<Status|null>(null);
 const [scan,setScan]=useState<Scan|null>(null);
 const [busy,setBusy]=useState("");
 const [message,setMessage]=useState("");
 const token=useCallback(async()=>{const value=await getAccessToken();if(!value)throw new Error("Sign in to Orchestrator first.");return value;},[getAccessToken]);
 const refresh=useCallback(async()=>{
  try{const access=await getAccessToken();if(!access){setStatus(null);return;}const response=await fetch("/api/valuedge/status",{headers:{Authorization:"Bearer "+access},cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not read ValuEdge status.");setStatus(data);}
  catch(error){setMessage(error instanceof Error?error.message:"ValuEdge status check failed.");}
 },[getAccessToken]);
 useEffect(()=>{void refresh();},[refresh]);
 async function connect(resource:"market-data"|"trading"){
  setBusy("connect-"+resource);setMessage("");
  try{const access=await token();const response=await fetch("/api/valuedge/connect",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+access},body:JSON.stringify({resource})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not start ValuEdge authorization.");if(typeof data.authorizationUrl!=="string")throw new Error("ValuEdge did not return an authorization URL.");window.location.assign(data.authorizationUrl);}
  catch(error){setMessage(error instanceof Error?error.message:"ValuEdge connection failed.");}finally{setBusy("");}
 }
 async function runScan(){
  setBusy("scan");setMessage("");setScan(null);
  try{const access=await token();const response=await fetch("/api/valuedge/scan",{method:"POST",headers:{Authorization:"Bearer "+access}});const data=await response.json();if(!response.ok)throw new Error(data.error||"ValuEdge scan failed.");setScan(data);setMessage(data.candidateCount+" ranked candidates returned. Research only; no order was placed.");}
  catch(error){setMessage(error instanceof Error?error.message:"ValuEdge scan failed.");}finally{setBusy("");}
 }
 return <section className="surface valuedge-research-panel" style={{padding:18,display:"grid",gap:12}}>
  <div className="section-head"><div><div className="eyebrow">VALUEDGE · LIVE RESEARCH</div><h3>Opportunity scanner</h3><p>TSX and US quality-undervalued research, with source dates and risk flags.</p></div><span className={"status "+(status?.marketDataConnected?"ready":"pending")}>{status?.marketDataConnected?"Authorized":status?"Authorization required":"Checking"}</span></div>
  <div className="valuedge-actions">
   <button className="button-primary" type="button" disabled={!!busy} onClick={()=>void runScan()}>{busy==="scan"?"Scanning…":"Run TSX + US scan"}</button>
   <button className="button-secondary" type="button" disabled={!!busy} onClick={()=>void refresh()}>Refresh status</button>
   {!status?.marketDataConnected&&<button className="button-secondary" type="button" disabled={!!busy} onClick={()=>void connect("market-data")}>{busy==="connect-market-data"?"Opening…":"Connect ValuEdge"}</button>}
   {!status?.tradingConnected&&<button className="button-secondary" type="button" disabled={!!busy} onClick={()=>void connect("trading")}>{busy==="connect-trading"?"Opening…":"Connect backtesting"}</button>}
  </div>
  {status&&<small>Research authorization: {status.marketDataConnected?"active":"not connected"} · Backtesting: {status.tradingConnected?"active":"not connected"} · Token encryption: {status.configured?"configured":"not configured"}</small>}
  {message&&<p role="status" aria-live="polite" className="valuedge-message">{message}</p>}
  {scan&&<div className="valuedge-results">
   <div className="valuedge-results-heading"><strong>{scan.candidateCount} candidates</strong><small>Retrieved {new Date(scan.retrievedAt).toLocaleString()}</small></div>
   {scan.errors?.length ? <div className="valuedge-scan-errors">{scan.errors.map(error=><p key={error.market}><strong>{error.market}:</strong> {error.message}</p>)}</div> : null}
   {scan.candidates.slice(0,12).map(candidate=><article className="valuedge-candidate" key={candidate.market+"-"+candidate.symbol}>
    <div><strong>{candidate.symbol}</strong><small>{candidate.name||candidate.market} · {candidate.market}</small></div>
    <div><span>Price</span><strong>{candidate.price===null?"—":formatMoney(candidate.price,candidate.currency)}</strong></div>
    <div><span>Fair value</span><strong>{candidate.fairValue===null?"—":formatMoney(candidate.fairValue,candidate.currency)}</strong></div>
    <div><span>Opportunity score</span><strong>{candidate.opportunityScore??"—"}</strong></div>
    <p>{candidate.riskFlags?.length?candidate.riskFlags.join(" · "):"No normalized risk flags returned."}</p>
   </article>)}
   <small>{scan.basis} {scan.ranking||""}</small>
  </div>}
  <p className="valuedge-disclaimer">ValuEdge results are research signals, not a probability of profit or an instruction to buy. Coverage is bounded and account-plan dependent. This integration does not place trades or move money.</p>
  <button type="button" className="text-link" onClick={onOpenIntegrations}>Manage all provider connections ↗</button>
 </section>;
}
