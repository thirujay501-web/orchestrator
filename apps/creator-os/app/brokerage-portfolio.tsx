"use client";

import {useCallback,useEffect,useState} from "react";

type Position={symbol:unknown;description?:unknown;quantity:unknown;price:unknown;marketValue:unknown;currency:unknown;costBasis?:unknown};
type Account={id:string;name:string;institution:string;kind:string;currency?:string|null;status:string;error?:string;balances?:{netValue:unknown;cash:unknown;buyingPower:unknown;asOf?:string|null};positions?:Position[]};
type Portfolio={source:string;fetchedAt:string;accountCount:number;accounts:Account[];tradingEnabled:boolean;note:string};

export default function BrokeragePortfolio({getAccessToken}:{getAccessToken:()=>Promise<string|null>}) {
 const [portfolio,setPortfolio]=useState<Portfolio|null>(null);
 const [busy,setBusy]=useState("");
 const [message,setMessage]=useState("");
 const token=useCallback(async()=>{const value=await getAccessToken();if(!value)throw new Error("Sign in to Orchestrator first.");return value;},[getAccessToken]);
 async function refresh(){
  setBusy("refresh");setMessage("");
  try{const access=await token();const response=await fetch("/api/snaptrade/portfolio",{headers:{Authorization:"Bearer "+access},cache:"no-store"});const data=await response.json();if(!response.ok)throw new Error(data.error||"Brokerage refresh failed.");setPortfolio(data);setMessage("Retrieved "+data.accountCount+" account(s) from SnapTrade.");}
  catch(error){setMessage(error instanceof Error?error.message:"Brokerage refresh failed.");}
  finally{setBusy("");}
 }
 async function connect(){
  setBusy("connect");setMessage("");
  try{const access=await token();const response=await fetch("/api/snaptrade/portal",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+access},body:JSON.stringify({returnTo:"/?module=wealth"})});const data=await response.json();if(!response.ok)throw new Error(data.error||"Could not open brokerage portal.");if(typeof data.redirectURI!=="string")throw new Error("SnapTrade did not return a connection URL.");window.location.assign(data.redirectURI);}
  catch(error){setMessage(error instanceof Error?error.message:"Brokerage connection failed.");}
  finally{setBusy("");}
 }
 useEffect(()=>{void refresh();},[refresh]);
 const renderAmount=(value:unknown,currency?:string|null)=>{
  if(value===null||value===undefined)return "Not reported";
  if(typeof value==="number"){try{return new Intl.NumberFormat("en-CA",{style:"currency",currency:currency||"CAD"}).format(value);}catch{return value.toFixed(2)+" "+(currency||"");}}
  if(typeof value==="object")return JSON.stringify(value);
  return String(value);
 };
 return <section className="surface brokerage-portfolio-panel" style={{padding:18,display:"grid",gap:12}}>
  <div className="section-head"><div><div className="eyebrow">BROKERAGE · SNAPTRADE · READ ONLY</div><h3>Connected accounts & holdings</h3><p>Wealthsimple and moomoo accounts supported through SnapTrade, subject to account eligibility.</p></div><span className="status pending">Read only</span></div>
  <div className="brokerage-actions"><button className="button-primary" type="button" disabled={!!busy} onClick={()=>void refresh()}>{busy==="refresh"?"Refreshing…":"Refresh portfolio"}</button><button className="button-secondary" type="button" disabled={!!busy} onClick={()=>void connect()}>{busy==="connect"?"Opening portal…":"Connect brokerage"}</button></div>
  {portfolio&&<><div className="brokerage-summary"><strong>{portfolio.accountCount} account(s)</strong><small>Last retrieved {new Date(portfolio.fetchedAt).toLocaleString()}</small></div>
   {portfolio.accounts.map(account=><article className="brokerage-account" key={account.id}>
    <div className="brokerage-account-heading"><div><strong>{account.institution} · {account.name}</strong><small>{account.kind} · {account.status}</small></div><span className={"status "+(account.status==="synced"?"ready":"pending")}>{account.status}</span></div>
    {account.error?<p className="brokerage-error">{account.error}</p>:<><div className="brokerage-balances">
     <div><span>Net value</span><strong>{renderAmount(account.balances?.netValue,account.currency)}</strong></div>
     <div><span>Buying power</span><strong>{renderAmount(account.balances?.buyingPower,account.currency)}</strong></div>
    </div>
    {account.positions?.length?<div className="brokerage-positions">{account.positions.slice(0,12).map((position,index)=><div key={String(position.symbol||index)+"-"+index}><strong>{String(position.symbol||position.description||"Holding")}</strong><span>{String(position.quantity??"—")} units</span><span>{renderAmount(position.marketValue,typeof position.currency==="string"?position.currency:account.currency)}</span></div>)}</div>:<small>No positions were returned for this account.</small>}
    </>}
   </article>)}
   <small>{portfolio.note}</small>
  </>}
  {message&&<p role="status" aria-live="polite" className="valuedge-message">{message}</p>}
  <p className="brokerage-disclaimer">Portfolio and holdings are read-only. This panel does not place orders, withdraw funds or transfer money to BMO.</p>
 </section>;
}
