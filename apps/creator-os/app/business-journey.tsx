"use client";

import { useMemo, useState } from "react";

type Item = { id:string; title:string; detail:string; status:string; createdAt:string };
type Store = Record<string, Item[]>;
type Props = { records:Store; addRecord:(module:string,title:string,detail:string)=>void; onNavigate:(id:string)=>void };

const stages = [
 { n:"01", name:"Objective", outcome:"Choose the result you want", action:"Define the target, customer and problem.", modules:["business","creator","property","airbnb","turo","factory"], next:"Set a measurable outcome" },
 { n:"02", name:"Idea", outcome:"Capture a solution worth testing", action:"Record the concept, audience and value proposition.", modules:["factory","creator","business"], next:"Write the idea and customer promise" },
 { n:"03", name:"Validate", outcome:"Prove people need it", action:"Research demand, competitors, pricing and customer pain.", modules:["guides","business","creator"], next:"Talk to prospects and test demand" },
 { n:"04", name:"Plan", outcome:"Know the numbers before building", action:"Estimate costs, pricing, capacity, margin and break-even.", modules:["wealth","business","property"], next:"Set a budget and target margin" },
 { n:"05", name:"Build", outcome:"Create the offer and delivery system", action:"Develop the product, service, content or operating process.", modules:["factory","creator","video","automations"], next:"Create a minimum viable offer" },
 { n:"06", name:"Launch", outcome:"Put the offer in front of customers", action:"Prepare the message, proof, landing page and launch checklist.", modules:["creator","social","video","business"], next:"Publish a clear offer" },
 { n:"07", name:"Acquire", outcome:"Generate qualified leads", action:"Use referrals, content, partnerships and measured campaigns.", modules:["business","creator","social"], next:"Start a repeatable lead pipeline" },
 { n:"08", name:"Sell", outcome:"Turn leads into paying customers", action:"Qualify, quote, follow up, handle objections and close.", modules:["business"], next:"Track lead-to-sale conversion" },
 { n:"09", name:"Deliver", outcome:"Fulfil the promise profitably", action:"Manage projects, customers, properties, stays, trips and service quality.", modules:["business","property","airbnb","turo","creator"], next:"Deliver on time and protect quality" },
 { n:"10", name:"Profit", outcome:"Measure cash, margin and returns", action:"Track revenue, direct costs, overhead, cash flow and owner profit.", modules:["business","wealth","property"], next:"Review real profit, not just sales" },
 { n:"11", name:"Scale", outcome:"Systemize what works", action:"Automate repeatable work, improve retention and expand proven channels.", modules:["automations","ai","factory","guides"], next:"Document, automate and repeat" }
];

export default function BusinessJourney({records,addRecord,onNavigate}:Props) {
 const [objective,setObjective]=useState("");
 const [customer,setCustomer]=useState("");
 const [target,setTarget]=useState("");
 const [saved,setSaved]=useState(false);
 const totals=useMemo(()=>Object.values(records).reduce((n,items)=>n+items.length,0),[records]);
 const counts=useMemo(()=>Object.fromEntries(stages.map(s=>[s.n,s.modules.reduce((n,key)=>n+(records[key]??[]).length,0)])),[records]);
 function saveObjective(){
  if(!objective.trim())return;
  addRecord("factory",`OBJECTIVE | ${objective.trim()}`,JSON.stringify({customer:customer.trim(),target:target.trim(),journeyStage:"01 · Objective"}));
  setObjective("");setCustomer("");setTarget("");setSaved(true);
 }
 return <section style={{margin:"0 0 18px",display:"grid",gap:14}}>
  <article className="surface" style={{padding:18}}>
   <div className="section-head"><div><div className="eyebrow">THE BUSINESS JOURNEY</div><h2 style={{font:"600 18px 'Space Grotesk'",margin:"6px 0"}}>From objective to profit</h2><p>A practical sequence that connects your existing modules into one operating system.</p></div><span className="muted-tag">11 stages</span></div>
   <div className="business-stage-track">
    {stages.map((s,i)=><button key={s.n} type="button" onClick={()=>onNavigate(s.modules[0])} style={{textAlign:"left",padding:13,border:"1px solid var(--line)",borderRadius:10,background:i===9?"#1d2b29":"#171f2c",minWidth:0}}>
      <div style={{display:"flex",justifyContent:"space-between",gap:8,alignItems:"center"}}><span className="eyebrow">{s.n} / 11</span><small style={{color:"var(--muted)"}}>{counts[s.n]||0} related records</small></div>
      <strong style={{display:"block",fontSize:14,margin:"7px 0 4px"}}>{s.name}</strong><span style={{display:"block",fontSize:10,color:"var(--muted)",lineHeight:1.5,marginTop:5}}>{s.outcome}</span>
      <span style={{display:"block",fontSize:10,color:"var(--muted)",lineHeight:1.5,marginTop:7}}>{s.action}</span>
      <span style={{display:"block",fontSize:10,color:"#c4adff",marginTop:9}}>Next: {s.next}</span>
      <span style={{display:"block",fontSize:10,color:"#c4adff",marginTop:6}}>Open {s.modules[0]} →</span>
    </button>)}
   </div>
   <p style={{fontSize:10,color:"var(--muted)",margin:"12px 0 0"}}>Related record counts show activity in connected modules, not verified completion or revenue. Use each stage as a guide; progress is not automatically inferred.</p>
  </article>
  <div className="content-grid" style={{gridTemplateColumns:"minmax(0,1.2fr) minmax(260px,.8fr)"}}>
   <article className="surface" style={{padding:18}}>
    <div className="eyebrow">START HERE · 01</div><h3 style={{fontSize:15,margin:"7px 0"}}>Define the objective or idea</h3><p>Give every project a destination before spending time or money.</p>
    <form onSubmit={e=>{e.preventDefault();saveObjective();}} style={{display:"grid",gap:9,marginTop:12}}>
     <input value={objective} onChange={e=>{setObjective(e.target.value);setSaved(false)}} placeholder="What do you want to create or achieve?" aria-label="Objective or idea" required/>
     <input value={customer} onChange={e=>setCustomer(e.target.value)} placeholder="Who is it for? (customer / audience)" aria-label="Target customer"/>
     <input value={target} onChange={e=>setTarget(e.target.value)} placeholder="Measurable target (e.g. 10 paying clients)" aria-label="Success target"/>
     <button className="button-primary" type="submit">Save objective and start journey</button>
    </form>
    {saved&&<p role="status" style={{color:"var(--green)",fontSize:11,marginTop:8}}>Objective saved in AI App Factory and synced according to workspace status.</p>}
   </article>
   <article className="surface" style={{padding:18}}>
    <div className="eyebrow">OPERATING RULE</div><h3 style={{fontSize:15,margin:"7px 0"}}>Revenue is not profit</h3>
    <p>Track the whole equation: sales minus direct costs, operating expenses, taxes and financing costs. Only verified financial records can establish actual profit.</p>
    <div style={{borderTop:"1px solid var(--line)",marginTop:13,paddingTop:12,display:"grid",gap:6}}>
     <strong style={{fontSize:12}}>Next best action</strong><span style={{fontSize:11,color:"var(--muted)"}}>Validate demand before building. Secure evidence of customer need and willingness to pay.</span>
     <button className="button-secondary" type="button" onClick={()=>onNavigate("guides")}>Open validation guides ↗</button>
    </div>
   </article>
  </div>
 </section>;
}
