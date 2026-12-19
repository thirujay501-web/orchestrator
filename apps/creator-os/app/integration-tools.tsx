"use client";

import { useEffect, useState } from "react";

type Person = { id:string; firstName:string; lastNameObfuscated:string; title:string; organization:string; website:string; hasEmail:boolean; hasCity:boolean; hasCountry:boolean };
type BillingSubscription = { stripe_subscription_id:string; plan_key:string; status:string; current_period_end:string|null; cancel_at_period_end:boolean; updated_at:string };
type Portfolio = { fetchedAt:string; accountCount:number; accounts:Array<{id:string;name:string;institution:string;kind:string;status:string;balances?:{netValue:unknown;cash:unknown[];buyingPower:unknown};positions?:Array<{symbol:unknown;quantity:unknown;marketValue:unknown;currency:unknown}>}>; note:string };
type ValuEdgeStatus = { configured:boolean; marketDataConnected:boolean; tradingConnected:boolean; connections:Array<{resource:string;status:string;expiresAt:string|null;expired:boolean;updatedAt:string}> };
type ValuEdgeCandidate = { market:string; symbol:string; name:string|null; price:number|null; fairValue:number|null; opportunityScore:number|null; currency:string|null; riskFlags:string[] };
type ValuEdgeScan = { provider:string; retrievedAt:string; candidateCount:number; candidates:ValuEdgeCandidate[]; basis:string };
type ApolloStatus = { configured:boolean; note:string };

export default function IntegrationTools({ getAccessToken }: { getAccessToken:()=>Promise<string|null> }) {
  const [busy,setBusy]=useState("");
  const [message,setMessage]=useState("");
  const [people,setPeople]=useState<Person[]>([]);
  const [keyword,setKeyword]=useState("");
  const [portfolio,setPortfolio]=useState<Portfolio|null>(null);
  const [saved,setSaved]=useState<string[]>([]);
  const [stripeCheck,setStripeCheck]=useState<{ok:boolean;stripeStatus:number;keyMode:string;requestId:string|null}|null>(null);
  const [billingSubscriptions,setBillingSubscriptions]=useState<BillingSubscription[]>([]);
  const [valuedgeStatus,setValuedgeStatus]=useState<ValuEdgeStatus|null>(null);
  const [valuedgeScan,setValuedgeScan]=useState<ValuEdgeScan|null>(null);
  const [apolloStatus,setApolloStatus]=useState<ApolloStatus|null>(null);

  async function tokenOrThrow() {
    const token=await getAccessToken();
    if(!token) throw new Error("Sign in to Orchestrator first.");
    return token;
  }
  async function connectBrokerage() {
    setBusy("portal");setMessage("");
    try {
      const token=await tokenOrThrow();
      const response=await fetch("/api/snaptrade/portal",{method:"POST",headers:{Authorization:"Bearer "+token}});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Could not start brokerage connection.");
      window.location.assign(data.redirectURI);
    } catch(e) {setMessage(e instanceof Error?e.message:"Brokerage connection failed.");}
    finally {setBusy("");}
  }
  async function refreshPortfolio() {
    setBusy("portfolio");setMessage("");
    try {
      const token=await tokenOrThrow();
      const response=await fetch("/api/snaptrade/portfolio",{headers:{Authorization:"Bearer "+token}});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Could not load brokerage data.");
      setPortfolio(data);
      setMessage("Loaded "+data.accountCount+" brokerage account(s) from SnapTrade.");
    } catch(e) {setMessage(e instanceof Error?e.message:"Portfolio refresh failed.");}
    finally {setBusy("");}
  }
  async function connectValuEdge(resource:"market-data"|"trading") {
    setBusy("valuedge-"+resource);setMessage("");
    try {
      const token=await tokenOrThrow();
      const response=await fetch("/api/valuedge/connect",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({resource})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Could not start ValuEdge authorization.");
      if(typeof data.authorizationUrl!=="string") throw new Error("ValuEdge did not return an authorization URL.");
      window.location.assign(data.authorizationUrl);
    } catch(e) {setMessage(e instanceof Error?e.message:"ValuEdge authorization failed.");}
    finally {setBusy("");}
  }
  async function refreshValuEdgeStatus() {
    try {
      const token=await getAccessToken();
      if(!token) return;
      const response=await fetch("/api/valuedge/status",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Could not load ValuEdge status.");
      setValuedgeStatus(data);
    } catch(e) {setMessage(e instanceof Error?e.message:"Could not load ValuEdge status.");}
  }
  async function runValuEdgeScan() {
    setBusy("valuedge-scan");setMessage("");setValuedgeScan(null);
    try {
      const token=await tokenOrThrow();
      const response=await fetch("/api/valuedge/scan",{method:"POST",headers:{Authorization:"Bearer "+token}});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"ValuEdge market scan failed.");
      setValuedgeScan(data);
      setMessage("ValuEdge returned "+(data.candidateCount||0)+" ranked research candidates. No orders were placed.");
    } catch(e) {setMessage(e instanceof Error?e.message:"ValuEdge market scan failed.");}
    finally {setBusy("");}
  }
  async function refreshApolloStatus() {
    try {
      const token=await getAccessToken();
      if(!token) return;
      const response=await fetch("/api/apollo/status",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Could not check Apollo configuration.");
      setApolloStatus(data);
    } catch(e) {setMessage(e instanceof Error?e.message:"Could not check Apollo configuration.");}
  }
  async function openStripePortal() {
    setBusy("portal-stripe");setMessage("");
    try {
      const token=await tokenOrThrow();
      const response=await fetch("/api/billing/portal",{method:"POST",headers:{Authorization:"Bearer "+token}});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Could not open Stripe Billing Portal.");
      if(typeof data.url!=="string") throw new Error("Stripe did not return a portal URL.");
      window.location.assign(data.url);
    } catch(e) {setMessage(e instanceof Error?e.message:"Stripe Billing Portal failed.");}
    finally {setBusy("");}
  }
  async function refreshBillingStatus() {
    setBusy("billing-status");setMessage("");
    try {
      const token=await tokenOrThrow();
      const response=await fetch("/api/billing/status",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Could not load billing status.");
      setBillingSubscriptions(data.subscriptions||[]);
      setMessage("Loaded "+(data.subscriptions?.length||0)+" subscription record(s) from Orchestrator.");
    } catch(e) {setMessage(e instanceof Error?e.message:"Billing status refresh failed.");}
    finally {setBusy("");}
  }
  async function verifyStripeMasterKey() {
    setBusy("stripe");setMessage("");setStripeCheck(null);
    try {
      const token=await tokenOrThrow();
      const response=await fetch("/api/billing/verify-master-key",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Stripe verification request failed (HTTP "+response.status+").");
      setStripeCheck(data);
      setMessage(data.ok?"Stripe master key authenticated successfully using a read-only balance request.":"Stripe authentication was not successful.");
    } catch(e) {setMessage(e instanceof Error?e.message:"Stripe verification failed.");}
    finally {setBusy("");}
  }
  async function searchApollo(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault();setBusy("apollo");setMessage("");setPeople([]);
    try {
      const token=await tokenOrThrow();
      const response=await fetch("/api/apollo/search",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({keywords:keyword})});
      const data=await response.json();
      if(!response.ok) throw new Error([data.error||"Apollo search failed.",data.providerStatus?"Apollo HTTP "+data.providerStatus:null,data.detail].filter(Boolean).join(" · "));
      setPeople(data.people||[]);
      setMessage("Apollo returned "+(data.people?.length||0)+" preview result(s) from "+(data.total||0)+" matches.");
    } catch(e) {setMessage(e instanceof Error?e.message:"Apollo search failed.");}
    finally {setBusy("");}
  }
  async function saveLead(person:Person) {
    setBusy(person.id);setMessage("");
    try {
      const token=await tokenOrThrow();
      const response=await fetch("/api/apollo/save",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({companyName:person.organization||"Company not listed",contactName:[person.firstName,person.lastNameObfuscated].filter(Boolean).join(" "),website:person.website,sourceId:person.id})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Could not save CRM lead.");
      setSaved(current=>[...current,person.id]);
      setMessage("Lead saved to your CRM. No email was retrieved and no outreach was sent.");
    } catch(e) {setMessage(e instanceof Error?e.message:"Could not save lead.");}
    finally {setBusy("");}
  }

  useEffect(()=>{
    const params=new URLSearchParams(window.location.search);
    const callback=params.get("valuedge");
    if(callback){
      const resource=params.get("resource")||"research";
      const reason=params.get("reason");
      if(callback==="connected"){
        setMessage("ValuEdge "+resource+" authorization returned successfully. Verifying the saved connection…");
        void refreshValuEdgeStatus();
      } else {
        setMessage(reason||"ValuEdge authorization was not completed. Reconnect and retry.");
      }
      params.delete("valuedge");params.delete("resource");params.delete("reason");
      const query=params.toString();
      window.history.replaceState({}, "", window.location.pathname+(query?"?"+query:"")+window.location.hash);
    }
    void refreshValuEdgeStatus();void refreshApolloStatus();
  },[getAccessToken]);

  return <section className="surface integration-tools-panel" style={{padding:20,marginTop:18,display:"grid",gap:18}}>
    <div>
      <div className="eyebrow">BROKERAGE · READ ONLY</div>
      <h2 style={{margin:"6px 0"}}>SnapTrade connection</h2>
      <p className="page-subtitle">Connect your brokerage through SnapTrade's secure portal, then retrieve balances and holdings. Orchestrator does not place orders or move money.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:12}}>
        <button className="button-primary" type="button" disabled={!!busy} onClick={()=>void connectBrokerage()}>{busy==="portal"?"Opening portal…":"Connect brokerage"}</button>
        <button className="button-secondary" type="button" disabled={!!busy} onClick={()=>void refreshPortfolio()}>{busy==="portfolio"?"Refreshing…":"Refresh accounts"}</button>
      </div>
      {portfolio&&<div style={{display:"grid",gap:10,marginTop:14}}>
        <strong>{portfolio.accountCount} account(s) · retrieved {new Date(portfolio.fetchedAt).toLocaleString()}</strong>
        {portfolio.accounts.map(account=><article className="integration-card" key={account.id}>
          <div className="integration-copy"><h3>{account.institution} · {account.name}</h3><p>{account.kind} · {account.status}</p>
            {account.balances&&<p>Net value: {account.balances.netValue===null?"Not reported":JSON.stringify(account.balances.netValue)} · Cash currencies: {account.balances.cash.length}</p>}
            {account.positions?.length? <p>Holdings: {account.positions.map(p=>String(p.symbol||"Asset")).join(", ")}</p>:<p>No positions returned for this account.</p>}
          </div>
        </article>)}
        <small>{portfolio.note}</small>
      </div>}
    </div>
    <div style={{height:1,background:"var(--border)"}}/>
    <div>
      <div className="eyebrow">VALUEDGE · MARKET DATA + BACKTESTING</div>
      <h2 style={{margin:"6px 0"}}>ValuEdge connection</h2>
      <p className="page-subtitle">Authorize ValuEdge's full research server for TSX and US stock screening and market context. The separate trading resource is used for backtest tools. This is research only: Orchestrator does not submit brokerage orders or move money through ValuEdge.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:12}}>
        <button className="button-primary" type="button" disabled={!!busy} onClick={()=>void connectValuEdge("market-data")}>{busy==="valuedge-market-data"?"Opening ValuEdge…":"Connect ValuEdge research"}</button>
        <button className="button-secondary" type="button" disabled={!!busy} onClick={()=>void connectValuEdge("trading")}>{busy==="valuedge-trading"?"Opening ValuEdge…":"Connect backtesting tools"}</button>
        <button className="button-secondary" type="button" disabled={!!busy} onClick={()=>void refreshValuEdgeStatus()}>Refresh status</button>
        <button className="button-secondary" type="button" disabled={!!busy||!valuedgeStatus?.marketDataConnected} onClick={()=>void runValuEdgeScan()}>{busy==="valuedge-scan"?"Scanning markets…":"Run market scan"}</button>
      </div>
      {valuedgeStatus&&<p role="status" style={{marginTop:10}}>Server encryption: {valuedgeStatus.configured?"ready":"not configured"} · Market data: {valuedgeStatus.marketDataConnected?"connected":"not connected"} · Backtesting resource: {valuedgeStatus.tradingConnected?"connected":"not connected"}</p>}\n      {valuedgeStatus?.connections?.length ? <div style={{display:"grid",gap:5,marginTop:8}}>{valuedgeStatus.connections.map(connection=><small key={connection.resource}>{connection.resource}: {connection.status} · {connection.expired?"expired":connection.expiresAt?"valid until "+new Date(connection.expiresAt).toLocaleString():"expiry not reported"} · updated {connection.updatedAt?new Date(connection.updatedAt).toLocaleString():"unknown"}</small>)}</div> : null}
      {valuedgeScan&&<div style={{display:"grid",gap:8,marginTop:14}}>
        <strong>{valuedgeScan.candidateCount} ranked candidates · retrieved {new Date(valuedgeScan.retrievedAt).toLocaleString()}</strong>
        {valuedgeScan.candidates.slice(0,8).map(candidate=><article className="integration-card" key={candidate.market+"-"+candidate.symbol}>
          <div className="integration-copy"><h3>{candidate.symbol} · {candidate.name||candidate.market}</h3><p>{candidate.market} · {candidate.currency||"Currency not supplied"} · Price {candidate.price??"n/a"} · Fair value {candidate.fairValue??"n/a"} · Opportunity score {candidate.opportunityScore??"n/a"}</p><small>{candidate.riskFlags?.length?candidate.riskFlags.join(" · "):"No normalized risk flags returned."}</small></div>
        </article>)}
        <small>{valuedgeScan.basis}</small>
      </div>}
    </div>
    <div style={{height:1,background:"var(--border)"}}/>
    <div>
      <div className="eyebrow">STRIPE · READ-ONLY CONNECTIVITY</div>
      <h2 style={{margin:"6px 0"}}>Stripe account verification</h2>
      <p className="page-subtitle">Orchestrator features are free. Verify Stripe connectivity with a read-only request, review any legacy subscription records, or manage an existing subscription. New paid subscriptions and Stripe Tax are disabled.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:12,alignItems:"center"}}>
        <button className="button-secondary" type="button" disabled={!!busy} onClick={()=>void openStripePortal()}>{busy==="portal-stripe"?"Opening portal…":"Manage subscription"}</button>
        <button className="button-secondary" type="button" disabled={!!busy} onClick={()=>void refreshBillingStatus()}>{busy==="billing-status"?"Refreshing…":"Refresh billing status"}</button>
        <button className="button-secondary" type="button" disabled={!!busy} onClick={()=>void verifyStripeMasterKey()}>{busy==="stripe"?"Checking…":"Verify Stripe key"}</button>
      </div>
      {billingSubscriptions.length>0&&<div style={{display:"grid",gap:8,marginTop:14}}>
        {billingSubscriptions.map(sub=><article className="integration-card" key={sub.stripe_subscription_id}>
          <div className="integration-copy"><h3>{sub.plan_key} · {sub.status}</h3><p>{sub.cancel_at_period_end?"Cancellation scheduled": "Subscription active state from latest webhook" } · {sub.current_period_end?"Period ends "+new Date(sub.current_period_end).toLocaleDateString():"Period end not reported"}</p></div>
        </article>)}
      </div>}
      {stripeCheck&&<p role="status" style={{marginTop:10}}>Read-only key check: HTTP {stripeCheck.stripeStatus} · {stripeCheck.keyMode} · Request ID: {stripeCheck.requestId||"not supplied"}</p>}
    </div>
    <div style={{height:1,background:"var(--border)"}}/>
    <div>
      <div className="eyebrow">APOLLO · PROSPECT RESEARCH</div>
      <h2 style={{margin:"6px 0"}}>Find potential customers</h2>
      <p className="page-subtitle">Search Apollo's public prospect profiles. Results are limited and obfuscated; save only prospects you have a lawful reason to retain.</p>
      <p className="page-subtitle">{apolloStatus ? (apolloStatus.configured ? "Apollo server key is present in Vercel; run a search to verify live API permissions." : "Apollo server key is missing from Vercel.") : "Checking Apollo server key…"}</p>
      <form onSubmit={searchApollo} style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:12}}>
        <input value={keyword} onChange={e=>setKeyword(e.target.value)} placeholder="e.g. Toronto property managers" maxLength={120} required style={{flex:"1 1 260px",border:"1px solid var(--border)",borderRadius:10,padding:11,font:"inherit",background:"var(--background)",color:"inherit"}}/>
        <button className="button-primary" type="submit" disabled={!!busy}>{busy==="apollo"?"Searching…":"Search Apollo"}</button>
      </form>
      {people.map(person=><article className="integration-card" key={person.id} style={{marginTop:10}}>
        <div className="integration-copy"><h3>{[person.firstName,person.lastNameObfuscated].filter(Boolean).join(" ")||"Apollo prospect"}</h3><p>{person.title||"Role not listed"} · {person.organization||"Company not listed"}</p><small>{person.hasEmail?"Apollo indicates an email may be available (not retrieved).":"No email indicator"} · {person.hasCountry?"Country listed":"Country not listed"}</small></div>
        <button className="button-secondary" type="button" disabled={!!busy||saved.includes(person.id)} onClick={()=>void saveLead(person)}>{saved.includes(person.id)?"Saved":busy===person.id?"Saving…":"Save to CRM"}</button>
      </article>)}
    </div>
    {message&&<p role="status" aria-live="polite" style={{margin:0}}>{message}</p>}
  </section>;
}
