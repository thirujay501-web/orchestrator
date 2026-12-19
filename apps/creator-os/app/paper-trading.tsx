"use client";

import {useMemo,useState} from "react";

export default function PaperTradingDesk({addRecord}:{addRecord:(module:string,title:string,detail:string)=>void}) {
 const [ticker,setTicker]=useState("");
 const [entry,setEntry]=useState("");
 const [stop,setStop]=useState("");
 const [target,setTarget]=useState("");
 const [fees,setFees]=useState("1.00");
 const [saved,setSaved]=useState(false);
 const budget=100;
 const result=useMemo(()=>{
  const e=Number(entry),s=Number(stop),t=Number(target),f=Math.max(0,Number(fees)||0);
  const shares=e>0?Math.floor(budget/e):0;
  const exposure=shares*e;
  const grossRisk=shares>0&&s>0&&s<e?shares*(e-s):0;
  const netRisk=grossRisk+f;
  const netTarget=shares>0&&t>e?shares*(t-e)-f:0;
  const valid=Boolean(ticker.trim()&&shares>0&&s>0&&s<e&&t>e);
  return {shares,exposure,unused:budget-exposure,netRisk,netTarget,rewardRisk:netRisk>0?netTarget/netRisk:null,valid};
 },[ticker,entry,stop,target,fees]);
 const money=(v:number)=>new Intl.NumberFormat("en-CA",{style:"currency",currency:"CAD"}).format(v);
 function save(){
  if(!result.valid)return;
  const detail="Paper-only long setup. Budget cap: CAD $100. Entry: "+money(Number(entry))+". Stop: "+money(Number(stop))+". Target: "+money(Number(target))+". Shares: "+result.shares+". Estimated exposure: "+money(result.exposure)+". Estimated maximum loss including entered fees: "+money(result.netRisk)+". Estimated net target after entered fees: "+money(result.netTarget)+". Round-trip fees and slippage estimate: "+money(Math.max(0,Number(fees)||0))+". No live order placed.";
  addRecord("wealth","Paper trade plan · "+ticker.trim().toUpperCase(),detail);
  setSaved(true);
 }
 return <section className="surface paper-trading-desk" style={{padding:18,display:"grid",gap:12}}>
  <div><div className="eyebrow">PAPER TRADING · CAD $100 PILOT</div><h3 style={{font:"600 16px 'Space Grotesk'",margin:"5px 0"}}>Risk-first trade planner</h3><p className="page-subtitle">Build a hypothetical long-only plan with a hard CAD $100 exposure cap. A stop is required; the calculator estimates risk and reward but cannot make a trade profitable.</p></div>
  <div className="paper-trade-fields">
   <label>Ticker<input value={ticker} onChange={e=>{setTicker(e.target.value);setSaved(false);}} placeholder="e.g. RY.TO" maxLength={24}/></label>
   <label>Entry price (CAD)<input type="number" min="0" step="0.01" value={entry} onChange={e=>{setEntry(e.target.value);setSaved(false);}} placeholder="0.00"/></label>
   <label>Stop price (CAD)<input type="number" min="0" step="0.01" value={stop} onChange={e=>{setStop(e.target.value);setSaved(false);}} placeholder="Below entry"/></label>
   <label>Target price (CAD)<input type="number" min="0" step="0.01" value={target} onChange={e=>{setTarget(e.target.value);setSaved(false);}} placeholder="Above entry"/></label>
   <label>Estimated round-trip fees + slippage (CAD)<input type="number" min="0" step="0.01" value={fees} onChange={e=>{setFees(e.target.value);setSaved(false);}}/></label>
  </div>
  <div className="paper-trade-results">
   <div><span>Share quantity</span><strong>{result.shares}</strong></div>
   <div><span>Capital deployed</span><strong>{money(result.exposure)}</strong></div>
   <div><span>Estimated loss at stop</span><strong>{money(result.netRisk)}</strong></div>
   <div><span>Estimated net target</span><strong>{money(result.netTarget)}</strong></div>
   <div><span>Reward / risk</span><strong>{result.rewardRisk===null?"—":result.rewardRisk.toFixed(2)+"x"}</strong></div>
   <div><span>Unused pilot budget</span><strong>{money(result.unused)}</strong></div>
  </div>
  {result.valid&&result.netTarget<=0?<p className="paper-warning">The entered fees exceed or erase the modeled target profit. Recheck the assumptions before saving.</p>:null}
  <div className="paper-trade-footer"><p>CAD-only calculator. US-listed securities need a separate FX estimate. Price gaps, slippage, taxes and execution differences can increase losses. No live order, broker connection, or money movement occurs here.</p><button className="button-primary" type="button" disabled={!result.valid} onClick={save}>Save paper trade plan</button></div>
  {saved&&<p role="status" className="valuedge-message">Paper trade plan saved to Wealth Empire records.</p>}
 </section>;
}
