"use client";
import {useEffect,useState} from "react";
import {orchestratorFetch} from "@orchestrator/backend-client";
type Status={snaptrade:{configured:boolean;ownerAuthorized:boolean;lastSyncedAt:string|null;connectionCount:number;accountCount:number};valuedge:{server:string;oauthTokenConfigured:boolean;lastScanAttemptAt:string|null;scheduledScanStatus:string;scheduledScanError:string|null;note:string}};
type Position={symbol?:{symbol?:string;description?:string}|string;units?:number|string;price?:number|string;currency?:string;market_value?:{amount?:string;currency?:string};average_purchase_price?:number|string};
type Account={account:{id:string;name:string|null;institutionName:string|null;currency:string|null;kind:string|null};balances:{net_value?:{amount?:string;currency?:string}|null;cash?:{amount?:string;currency?:string}[]|null;buying_power?:{amount?:string;currency?:string;basis?:string}[]|null;data_freshness?:{as_of?:string}};positions:Position[]};
type Snapshot={provider:string;fetchedAt:string;connectionCount:number;accountCount:number;connections:{brokerageName?:string|null;disabled?:boolean|null}[];accounts:Account[];dataFreshness:string};
type Candidate={symbol:string;name?:string;exchange?:string;currency?:string;changePercent:number|null;relativeVolume:number|null;researchScore:number;riskFlags:string[];tradingDate?:string|null};
type Scan={provider:string;retrievedAt:string;basis:string;ranking:string;candidateCount:number;candidates:Candidate[]};
type Preview={previewId:string;symbol:string;lookbackYears:number;preview:unknown};
type BacktestRun={id:string;preview_id:string;result:unknown;created_at:string};
const money=(amount:string|number|undefined,currency:string|undefined)=>amount==null?"Not reported":new Intl.NumberFormat("en-CA",{style:"currency",currency:currency||"CAD",maximumFractionDigits:2}).format(Number(amount));
export default function Integrations(){
 const [status,setStatus]=useState<Status|null>(null);
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [scan,setScan]=useState<Scan|null>(null);
 const [backtestSymbol,setBacktestSymbol]=useState("SPY");
 const [lookbackYears,setLookbackYears]=useState("10");
 const [preview,setPreview]=useState<Preview|null>(null);
 const [backtests,setBacktests]=useState<BacktestRun[]>([]);
 const [userId,setUserId]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState("");
 async function load(){
  try{
   const [s,me,saved,latest,history]=await Promise.all([
    orchestratorFetch<Status>("/api/integrations/status"),
    orchestratorFetch<{userId:string}>("/api/me"),
    orchestratorFetch<{snapshot:Snapshot|null}>("/api/integrations/snaptrade/snapshot").catch(()=>({snapshot:null})),
    orchestratorFetch<{result:Scan|null}>("/api/investing/scan/latest").catch(()=>({result:null})),
    orchestratorFetch<{runs:BacktestRun[]}>("/api/investing/backtests").catch(()=>({runs:[]}))
   ]);
   setStatus(s);setUserId(me.userId);setSnapshot(saved.snapshot);setScan(latest.result);setBacktests(history.runs??[]);setMessage("Cloud status loaded.");
  }catch{setMessage("Could not load integration status. Sign in and check the backend URL.");}
 }
 useEffect(()=>{void load();const q=new URLSearchParams(window.location.search);if(q.get("brokerage")==="connected"){void syncAfterReturn();}},[]);
 async function syncAfterReturn(){setBusy("sync");try{const r=await orchestratorFetch<{snapshot:Snapshot}>("/api/integrations/snaptrade/sync",{method:"POST",body:"{}"});setSnapshot(r.snapshot);setMessage("Brokerage connection returned successfully; provider sync completed.");}catch(e){setMessage(e instanceof Error?e.message:"Broker sync failed.");}finally{setBusy("");}}
 async function connect(broker:"WEALTHSIMPLE"|"MOOMOO"){
  setBusy(broker);setMessage("");
  try{const r=await orchestratorFetch<{url:string}>("/api/integrations/snaptrade/portal",{method:"POST",body:JSON.stringify({broker})});window.location.assign(r.url);}
  catch(e){setMessage(e instanceof Error?e.message:"Could not create the broker connection link.");setBusy("");}
 }
 async function sync(){
  setBusy("sync");setMessage("");
  try{const r=await orchestratorFetch<{snapshot:Snapshot}>("/api/integrations/snaptrade/sync",{method:"POST",body:"{}"});setSnapshot(r.snapshot);setMessage("SnapTrade provider sync succeeded and was saved to Orchestrator cloud storage.");}
  catch(e){setMessage(e instanceof Error?e.message:"SnapTrade sync failed.");}
  finally{setBusy("");}
 }

 async function previewHistory(){
  setBusy("preview");setMessage("");setPreview(null);
  try{const r=await orchestratorFetch<Preview>("/api/investing/backtests/preview",{method:"POST",body:JSON.stringify({symbol:backtestSymbol,lookbackYears:Number(lookbackYears)})});setPreview(r);setMessage("ValuEdge preview ready. Review the dates, data coverage, costs and exact rules before running.");}
  catch(e){setMessage(e instanceof Error?e.message:"Backtest preview failed.");}
  finally{setBusy("");}
 }
 async function runHistory(){
  if(!preview)return;
  setBusy("backtest");setMessage("");
  try{await orchestratorFetch("/api/investing/backtests/run",{method:"POST",body:JSON.stringify({previewId:preview.previewId})});const h=await orchestratorFetch<{runs:BacktestRun[]}>("/api/investing/backtests");setBacktests(h.runs??[]);setMessage("ValuEdge historical backtest completed and saved to Orchestrator cloud.");}
  catch(e){setMessage(e instanceof Error?e.message:"Backtest run failed.");}
  finally{setBusy("");}
 }
 async function runScan(){
  setBusy("scan");setMessage("");
  try{const r=await orchestratorFetch<{result:Scan}>("/api/investing/scan",{method:"POST",body:"{}"});setScan(r.result);setMessage("ValuEdge market scan completed and saved to cloud.");}
  catch(e){setMessage(e instanceof Error?e.message:"ValuEdge market scan failed.");}
  finally{setBusy("");}
 }
 return <main className="shell">
  <a href="/">Back to Wealth Empire</a><h1>Brokerage &amp; research integrations</h1>
  <p>Connect supported brokerages through SnapTrade, sync account data, and scan market evidence through ValuEdge. All account amounts stay in their native currencies. No order is placed by syncing or scanning.</p>
  <p role="status">{message}</p>
  <section className="panel">
   <h2>SnapTrade brokerage connections</h2>
   <p>SnapTrade backend credentials: {status?.snaptrade.configured?"configured":"not configured on the Cloudflare Worker"}</p>
   <p>Orchestrator owner allowlist: {status?.snaptrade.ownerAuthorized?"authorized":"not configured for this signed-in account"}</p>
   {!status?.snaptrade.ownerAuthorized&&userId&&<p>Set the Cloudflare Worker secret <code>SNAPTRADE_ALLOWED_USER_ID</code> to this Orchestrator user ID: <code>{userId}</code></p>}
   <div className="actions">
    <button disabled={busy!==""||!status?.snaptrade.configured||!status?.snaptrade.ownerAuthorized} onClick={()=>void connect("WEALTHSIMPLE")}>Connect Wealthsimple</button>
    <button disabled={busy!==""||!status?.snaptrade.configured||!status?.snaptrade.ownerAuthorized} onClick={()=>void connect("MOOMOO")}>Connect moomoo</button>
    <button disabled={busy!==""||!status?.snaptrade.ownerAuthorized} onClick={()=>void sync()}>{busy==="sync"?"Syncing…":"Sync brokerage data"}</button>
   </div>
   <p>Last cloud sync: {status?.snaptrade.lastSyncedAt?new Date(status.snaptrade.lastSyncedAt).toLocaleString():"Not synced"}</p>
   <p>Saved provider connections: {status?.snaptrade.connectionCount??0} · Accounts: {status?.snaptrade.accountCount??0}</p>
   <p><strong>Important:</strong> SnapTrade may grant read-only access if trading is unavailable for the selected account. This interface currently does not submit live orders.</p>
  </section>
  <section className="panel">
   <h2>Verified brokerage snapshot</h2>
   {snapshot?.accounts?.length? snapshot.accounts.map(a=><article key={a.account.id} style={{borderTop:"1px solid #34405a",paddingTop:12,marginTop:12}}>
    <h3>{a.account.institutionName??"Brokerage"} · {a.account.name??a.account.kind??"Investment account"}</h3>
    <p>Account currency: {a.account.currency??"Not reported"} · Balance as of: {a.balances.data_freshness?.as_of??snapshot.fetchedAt}</p>
    <p>Net value: {money(a.balances.net_value?.amount,a.balances.net_value?.currency)}</p>
    <p>Cash balances: {(a.balances.cash??[]).map(x=>money(x.amount,x.currency)).join(" · ")||"Not reported"}</p>
    <p>Buying power: {(a.balances.buying_power??[]).map(x=>money(x.amount,x.currency)+" ("+(x.basis??"basis unknown")+")").join(" · ")||"Not reported"}</p>
    <h4>Positions</h4>{a.positions.length?a.positions.map((p,i)=><p key={i}>{typeof p.symbol==="string"?p.symbol:p.symbol?.symbol??p.symbol?.description??"Position"} · Quantity {p.units??"—"} · Price {money(p.price,p.currency)}</p>):<p>No position rows reported for this account.</p>}
   </article>):<p>No provider-verified brokerage snapshot saved yet.</p>}
   {snapshot&&<p>{snapshot.dataFreshness}</p>}
  </section>
  <section className="panel">
   <h2>ValuEdge market scanner</h2>
   <p>ValuEdge MCP endpoint: <code>https://valuedge.app/mcp/market-data</code></p><p>Scheduled scan status: {status?.valuedge.scheduledScanStatus??"checking"} · Last attempt: {status?.valuedge.lastScanAttemptAt?new Date(status.valuedge.lastScanAttemptAt).toLocaleString():"Not run"} {status?.valuedge.scheduledScanError? " · "+status.valuedge.scheduledScanError:""}</p><p>Automatic scans are throttled to at most once per hour on weekdays during the broad North American market-session window. Manual scans are also available below.</p>
   <p>Orchestrator uses its own ValuEdge authorization. Your ChatGPT ValuEdge connection does not automatically authorize the deployed app. Public market tools may work without OAuth; account-protected tools need a separate ValuEdge OAuth grant.</p>
   <button disabled={busy!==""} onClick={()=>void runScan()}>{busy==="scan"?"Scanning…":"Run market scan"}</button>
   {scan&&<><p>Retrieved {new Date(scan.retrievedAt).toLocaleString()} · {scan.candidateCount} candidates</p><p>{scan.basis}</p><p>{scan.ranking}</p>
    {scan.candidates.map(c=><article key={c.symbol} style={{borderTop:"1px solid #34405a",paddingTop:10,marginTop:10}}>
     <h3>{c.symbol} · {c.name??"Company"}</h3><p>{c.exchange??"—"} · {c.currency??"—"} · Trading date {c.tradingDate??"not supplied"}</p>
     <p>Daily move: {c.changePercent==null?"—":c.changePercent.toFixed(2)+"%"} · Relative volume: {c.relativeVolume==null?"—":c.relativeVolume.toFixed(2)+"x"} · Research score: {c.researchScore.toFixed(1)}/100</p>
     <p>{c.riskFlags.join(" · ")}</p>
    </article>)}
   </>}
  </section>
  <section className="panel">
   <h2>Historical strategy testing</h2>
   <p>ValuEdge Research Lab tests a daily long-only moving-average strategy with next-session execution, trading costs, drawdown and buy-and-hold comparison. The default test uses 25% allocation and $1,000 USD simulated starting cash. Historical results do not predict future returns. A separate ValuEdge OAuth grant may be required for Orchestrator.</p>
   <label>Listing ticker <input value={backtestSymbol} onChange={e=>setBacktestSymbol(e.target.value.toUpperCase())}/></label>
   <label>History window <select value={lookbackYears} onChange={e=>setLookbackYears(e.target.value)}><option value="3">3 years</option><option value="5">5 years</option><option value="10">10 years</option></select></label>
   <p><button disabled={busy!==""} onClick={()=>void previewHistory()}>{busy==="preview"?"Preparing preview…":"Preview historical test"}</button> <button disabled={busy!==""||!preview} onClick={()=>void runHistory()}>{busy==="backtest"?"Running test…":"Run reviewed backtest"}</button></p>
   {preview&&<><h3>Review preview · {preview.symbol} · {preview.lookbackYears} years</h3><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(preview.preview,null,2)}</pre></>}
   <h3>Saved Orchestrator backtests</h3>
   {backtests.length?backtests.map(run=><article key={run.id} style={{borderTop:"1px solid #34405a",paddingTop:10,marginTop:10}}><p>{new Date(run.created_at).toLocaleString()}</p><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(run.result,null,2)}</pre></article>):<p>No saved ValuEdge backtests yet.</p>}
  </section>
  <p><button onClick={()=>void load()} disabled={busy!==""}>Reload integration status</button></p>
 </main>;
}
