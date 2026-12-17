"use client";

import { useState } from "react";

type Person = { id:string; firstName:string; lastNameObfuscated:string; title:string; organization:string; website:string; hasEmail:boolean; hasCity:boolean; hasCountry:boolean };
type BillingSubscription = { stripe_subscription_id:string; plan_key:string; status:string; current_period_end:string|null; cancel_at_period_end:boolean; updated_at:string };
type Portfolio = { fetchedAt:string; accountCount:number; accounts:Array<{id:string;name:string;institution:string;kind:string;status:string;balances?:{netValue:unknown;cash:unknown[];buyingPower:unknown};positions?:Array<{symbol:unknown;quantity:unknown;marketValue:unknown;currency:unknown}>}>; note:string };

export default function IntegrationTools({ getAccessToken }: { getAccessToken:()=>Promise<string|null> }) {
  const [busy,setBusy]=useState("");
  const [message,setMessage]=useState("");
  const [people,setPeople]=useState<Person[]>([]);
  const [keyword,setKeyword]=useState("");
  const [portfolio,setPortfolio]=useState<Portfolio|null>(null);
  const [saved,setSaved]=useState<string[]>([]);
  const [stripeCheck,setStripeCheck]=useState<{ok:boolean;stripeStatus:number;keyMode:string;requestId:string|null}|null>(null);\n  const [billingPlan,setBillingPlan]=useState("creator");\n  const [billingSubscriptions,setBillingSubscriptions]=useState<BillingSubscription[]>([]);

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
  async function startStripeCheckout() {
    setBusy("checkout");setMessage("");
    try {
      const token=await tokenOrThrow();
      const response=await fetch("/api/billing/checkout",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify({appKey:billingPlan})});
      const data=await response.json();
      if(!response.ok) throw new Error(data.error||"Stripe Checkout could not be started.");
      if(typeof data.url!=="string") throw new Error("Stripe did not return a Checkout URL.");
      window.location.assign(data.url);
    } catch(e) {setMessage(e instanceof Error?e.message:"Stripe Checkout failed.");}
    finally {setBusy("");}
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
      if(!response.ok) throw new Error(data.error||"Apollo search failed.");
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

  return <section className="surface" style={{padding:20,marginTop:18,display:"grid",gap:18}}>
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
      <div className="eyebrow">STRIPE · SUBSCRIPTIONS</div>
      <h2 style={{margin:"6px 0"}}>Billing and subscription management</h2>
      <p className="page-subtitle">Start a hosted subscription checkout, manage an existing subscription in Stripe's customer portal, or refresh the subscription state recorded by signed webhooks. Live charges remain disabled until separately approved.</p>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginTop:12,alignItems:"center"}}>
        <select aria-label="Subscription product" value={billingPlan} onChange={e=>setBillingPlan(e.target.value)} disabled={!!busy} style={{border:"1px solid var(--border)",borderRadius:10,padding:10,font:"inherit",background:"var(--background)",color:"inherit"}}>
          <option value="creator">Creator Pro · CAD</option>
          <option value="business">Business Pro · CAD</option>
          <option value="factory">AI App Factory Pro · CAD</option>
          <option value="wealth">Wealth Pro · CAD</option>
          <option value="property">Property Pro · CAD</option>
        </select>
        <button className="button-primary" type="button" disabled={!!busy} onClick={()=>void startStripeCheckout()}>{busy==="checkout"?"Opening Checkout…":"Subscribe"}</button>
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
