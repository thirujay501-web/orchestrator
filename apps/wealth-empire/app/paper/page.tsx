"use client";
import {useEffect,useState} from "react";
import {orchestratorFetch} from "@orchestrator/backend-client";
type Settings={enabled:boolean;inputs:{cash:number;holdings:Record<string,number>;targets:Record<string,number>;minTrade?:number}};
type Data={settings:Settings|null;decisions:{run_day:string;decision:{orders:{symbol:string;amount:number}[];remainingCash:number}}[]};
export default function Paper(){
 const [input,setInput]=useState(JSON.stringify({cash:100,holdings:{},targets:{VFV:0.6,XBB:0.4},minTrade:5},null,2));
 const [enabled,setEnabled]=useState(false);
 const [data,setData]=useState<Data|null>(null);
 const [message,setMessage]=useState("");
 async function load(){try{const d=await orchestratorFetch<Data>("/api/wealth/paper");setData(d);if(d.settings){setInput(JSON.stringify(d.settings.inputs,null,2));setEnabled(d.settings.enabled)}setMessage("Cloud data loaded");}catch{setMessage("Cloud unavailable or sign-in required. Check backend configuration and sign in to Orchestrator.");}}
 useEffect(()=>{void load()},[]);
 async function save(){try{const inputs=JSON.parse(input);await orchestratorFetch("/api/wealth/paper",{method:"PUT",body:JSON.stringify({enabled,inputs})});await load();}catch{setMessage("Save failed. Check JSON, sign-in and backend availability.");}}
 return <main className="shell"><a href="/">Back to workspace</a><h1>Paper wealth bot</h1>
 <p>Simulation only. No broker orders. Inputs are manual values in one currency, not live brokerage balances. Target weights must sum to 1. The example is not an investment recommendation.</p>
 <p role="status">{message}</p><label>Portfolio and target allocation JSON<textarea value={input} onChange={e=>setInput(e.target.value)} rows={14} style={{display:"block",width:"100%",fontFamily:"monospace"}}/></label>
 <label><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Enable daily paper decisions</label>
 <p><button onClick={()=>void save()}>Save to cloud</button> <button onClick={()=>void load()}>Reload cloud</button></p>
 <h2>Recent decisions</h2>{data?.decisions.length ? data.decisions.map(d=><article key={d.run_day}><h3>{d.run_day}</h3>{d.decision.orders.length?d.decision.orders.map(o=><p key={o.symbol}>Paper buy {o.symbol}: {o.amount.toFixed(2)}</p>):<p>No proposed buys</p>}<p>Remaining cash: {d.decision.remainingCash.toFixed(2)}</p></article>):<p>No cloud decisions loaded.</p>}
 </main>;
}
