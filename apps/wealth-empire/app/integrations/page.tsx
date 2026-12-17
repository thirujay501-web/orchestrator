"use client";
import {useEffect,useState} from "react";
import {orchestratorFetch} from "@orchestrator/backend-client";
type Status={snaptrade:{configured:boolean;ownerAuthorized:boolean;lastSyncedAt:string|null;connectionCount:number;accountCount:number};valuedge:{server:string;marketDataConnected:boolean;marketDataExpiresAt:string|null;marketDataRefreshAvailable:boolean;tradingConnected:boolean;tradingExpiresAt:string|null;tradingRefreshAvailable:boolean;encryptionKeyConfigured:boolean;lastScanAttemptAt:string|null;scheduledScanStatus:string;scheduledScanError:string|null;note:string}};
type Position={symbol?:{symbol?:string;description?:string}|string;units?:number|string;price?:number|string;currency?:string;market_value?:{amount?:string;currency?:string};average_purchase_price?:number|string};
type Account={account:{id:string;name:string|null;institutionName:string|null;currency:string|null;kind:string|null;cashOrMargin:string|null};balances:{net_value?:{amount?:string;currency?:string}|null;cash?:{amount?:string;currency?:string}[]|null;buying_power?:{amount?:string;currency?:string;basis?:string}[]|null;data_freshness?:{as_of?:string}};positions:Position[]};
type Snapshot={provider:string;fetchedAt:string;connectionCount:number;accountCount:number;connections:{brokerageName?:string|null;brokerageSlug?:string|null;allowsTrading?:boolean|null;connectionType?:string;disabled?:boolean|null;dataFreshnessMode?:unknown}[];accounts:Account[];dataFreshness:string};
type Candidate={market:"TSX"|"US";symbol:string;name:string|null;exchange:string|null;currency:string|null;sector:string|null;industry:string|null;price:number|null;fairValue:number|null;marginOfSafety:number|null;marketCap:number|null;beta:number|null;valuationStatus:string|null;opportunityLabel:string|null;capitulationDetected:boolean;capitulationDate:string|null;opportunityScore:number|null;safetyScore:number|null;qualityScore:number|null;valueScore:number|null;growthScore:number|null;momentumScore:number|null;scoreBreakdown:unknown;priceAsOf:string|null;fairValueUpdatedAt:string|null;fundamentalsUpdatedAt:string|null;marketDataUpdatedAt:string|null;priceChange1d:number|null;relativeVolume:number|null;rsi14:number|null;priceSma200State:string|null;atr14Percent:number|null;latestBarStatus:string;isEtf:boolean;riskFlags:string[]};
type Scan={provider:string;retrievedAt:string;basis:string;ranking:string;preset:string;candidateCount:number;candidates:Candidate[];screens:{tsx:unknown;us:unknown}};
type Preview={previewId:string;symbol:string;lookbackYears:number;preview:unknown};
type BacktestRun={id:string;preview_id:string;result:unknown;created_at:string};
type SnapSymbol={id:string;symbol:string;rawSymbol:string;description:string;currency:string;exchange:string;exchangeName:string;securityType:string};
type OrderPreview={previewId:string;order:{symbol:string;currency:string;side:string;orderType:string;timeInForce:string;units:number;limitPrice:number;estimatedCost:number;estimatedCommission:number;estimatedForexFees:number;settledBuyingPower:number;maxOrderValue:number;account:{id:string;name:string|null;institutionName:string|null;currency:string|null}};impact:unknown;expiresAt:string};
type OrderRecord={id:string;status:string;order_request:OrderPreview["order"];order_result:unknown;created_at:string;expires_at:string;confirmed_at:string|null};
type ApolloPerson={id:string;firstName:string;lastNameObfuscated:string;title:string;organization:string;website:string;hasEmail:boolean;hasCity:boolean;hasCountry:boolean};
const money=(amount:string|number|undefined,currency:string|undefined)=>amount==null?"Not reported":new Intl.NumberFormat("en-CA",{style:"currency",currency:currency||"CAD",maximumFractionDigits:2}).format(Number(amount));
export default function Integrations(){
 const [status,setStatus]=useState<Status|null>(null);
 const [snapshot,setSnapshot]=useState<Snapshot|null>(null);
 const [scan,setScan]=useState<Scan|null>(null);
 const [backtestSymbol,setBacktestSymbol]=useState("SPY");
 const [lookbackYears,setLookbackYears]=useState("10");
 const [preview,setPreview]=useState<Preview|null>(null);
 const [backtests,setBacktests]=useState<BacktestRun[]>([]);
 const [symbols,setSymbols]=useState<SnapSymbol[]>([]);
 const [searchQuery,setSearchQuery]=useState("");
 const [selectedSymbol,setSelectedSymbol]=useState<SnapSymbol|null>(null);
 const [quote,setQuote]=useState<unknown|null>(null);
 const [accountId,setAccountId]=useState("");
 const [units,setUnits]=useState("1");
 const [limitPrice,setLimitPrice]=useState("");
 const [orderPreview,setOrderPreview]=useState<OrderPreview|null>(null);
 const [confirmChecked,setConfirmChecked]=useState(false);
 const [orders,setOrders]=useState<OrderRecord[]>([]);
 const [userId,setUserId]=useState("");
 const [message,setMessage]=useState("");
 const [busy,setBusy]=useState("");
 const [apolloQuery,setApolloQuery]=useState("");
 const [apolloPeople,setApolloPeople]=useState<ApolloPerson[]>([]);
 const [apolloTotal,setApolloTotal]=useState(0);
 async function load(){
  try{
   const [s,me,saved,latest,history,orderHistory]=await Promise.all([
    orchestratorFetch<Status>("/api/integrations/status"),
    orchestratorFetch<{userId:string}>("/api/me"),
    orchestratorFetch<{snapshot:Snapshot|null}>("/api/integrations/snaptrade/snapshot").catch(()=>({snapshot:null})),
    orchestratorFetch<{result:Scan|null}>("/api/investing/scan/latest").catch(()=>({result:null})),
    orchestratorFetch<{runs:BacktestRun[]}>("/api/investing/backtests").catch(()=>({runs:[]})),
    orchestratorFetch<{orders:OrderRecord[]}>("/api/integrations/snaptrade/orders").catch(()=>({orders:[]}))
   ]);
   setStatus(s);setUserId(me.userId);setSnapshot(saved.snapshot);setScan(latest.result);setBacktests(history.runs??[]);setOrders(orderHistory.orders??[]);if(!accountId){const first=saved.snapshot?.accounts?.find(a=>a.account.kind==="investment"&&a.account.cashOrMargin==="cash");if(first)setAccountId(first.account.id);}setMessage("Cloud status loaded.");
  }catch{setMessage("Could not load integration status. Sign in and check the backend URL.");}
 }
 useEffect(()=>{void load();const q=new URLSearchParams(window.location.search);if(q.get("brokerage")==="connected"){void syncAfterReturn();}if(q.get("valuedge")==="connected"){setMessage("ValuEdge "+(q.get("resource")==="trading"?"Research Lab":"market-data")+" OAuth connected successfully.");}if(q.get("valuedge")==="error"){setMessage("ValuEdge authorization was cancelled or failed.");}},[]);
 async function syncAfterReturn(){setBusy("sync");try{const r=await orchestratorFetch<{snapshot:Snapshot}>("/api/integrations/snaptrade/sync",{method:"POST",body:"{}"});setSnapshot(r.snapshot);setMessage("Brokerage connection returned successfully; provider sync completed.");}catch(e){setMessage(e instanceof Error?e.message:"Broker sync failed.");}finally{setBusy("");}}
 async function connectValuEdge(resource:"market-data"|"trading"){
  setBusy("valuedge-"+resource);setMessage("");
  try{const r=await orchestratorFetch<{url:string}>("/api/integrations/valuedge/connect",{method:"POST",body:JSON.stringify({resource})});window.location.assign(r.url);}
  catch(e){setMessage(e instanceof Error?e.message:"Could not start ValuEdge OAuth.");setBusy("");}
 }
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


 async function searchSymbols(){
  setBusy("symbols");setMessage("");setSymbols([]);setSelectedSymbol(null);setOrderPreview(null);setConfirmChecked(false);
  try{const r=await orchestratorFetch<{symbols:SnapSymbol[]}>("/api/integrations/snaptrade/symbols",{method:"POST",body:JSON.stringify({query:searchQuery})});setSymbols(r.symbols??[]);setMessage("SnapTrade symbol search completed. Select the exact exchange and currency listing.");}
  catch(e){setMessage(e instanceof Error?e.message:"Symbol search failed.");}
  finally{setBusy("");}
 }
 async function loadQuote(){
  if(!selectedSymbol)return;
  setBusy("quote");setMessage("");setQuote(null);
  try{const r=await orchestratorFetch<{quote:unknown}>("/api/investing/quote",{method:"POST",body:JSON.stringify({symbol:selectedSymbol.symbol})});setQuote(r.quote);setMessage("ValuEdge quote loaded. Check the source and timestamp; this may be a cached last price, not an executable live quote.");}
  catch(e){setMessage(e instanceof Error?e.message:"Quote lookup failed.");}
  finally{setBusy("");}
 }
 async function previewOrder(){
  if(!selectedSymbol||!accountId)return;
  setBusy("order-preview");setMessage("");setOrderPreview(null);setConfirmChecked(false);
  try{const r=await orchestratorFetch<OrderPreview>("/api/integrations/snaptrade/orders/preview",{method:"POST",body:JSON.stringify({accountId,symbolId:selectedSymbol.id,symbol:selectedSymbol.symbol,currency:selectedSymbol.currency,securityType:selectedSymbol.securityType,units:Number(units),limitPrice:Number(limitPrice)})});setOrderPreview(r);setMessage("Order impact checked. Review all fees and account impact; the order has not been placed.");}
  catch(e){setMessage(e instanceof Error?e.message:"Order impact check failed.");}
  finally{setBusy("");}
 }
 async function reconcileOrders(){
  if(!accountId)return;
  setBusy("reconcile");setMessage("");
  try{
   const r=await orchestratorFetch<{matched:number;providerOrderCount:number}>("/api/integrations/snaptrade/orders/reconcile",{method:"POST",body:JSON.stringify({accountId})});
   const h=await orchestratorFetch<{orders:OrderRecord[]}>("/api/integrations/snaptrade/orders");
   setOrders(h.orders??[]);setMessage("Broker order history refreshed: "+r.matched+" app orders matched against "+r.providerOrderCount+" provider orders.");
  }catch(e){setMessage(e instanceof Error?e.message:"Broker order reconciliation failed.");}
  finally{setBusy("");}
 }
 async function confirmOrder(){
  if(!orderPreview||!confirmChecked)return;
  setBusy("order-confirm");setMessage("");
  try{
   const r=await orchestratorFetch<{ok:boolean;status:string;order:unknown}>("/api/integrations/snaptrade/orders/confirm",{method:"POST",body:JSON.stringify({previewId:orderPreview.previewId,confirm:true})});
   setMessage("Broker response recorded: "+r.status+". Check the returned status and brokerage order history; submission is not the same as a fill.");
   setOrderPreview(null);setConfirmChecked(false);
   const [history,broker]=await Promise.all([
    orchestratorFetch<{orders:OrderRecord[]}>("/api/integrations/snaptrade/orders"),
    orchestratorFetch<{snapshot:Snapshot}>("/api/integrations/snaptrade/sync",{method:"POST",body:"{}"}).catch(()=>null)
   ]);
   setOrders(history.orders??[]);if(broker?.snapshot)setSnapshot(broker.snapshot);
  }catch(e){setMessage(e instanceof Error?e.message:"Order submission state could not be verified. Check your broker order history before retrying.");}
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
 async function searchApollo(){
  setBusy("apollo");setMessage("");setApolloPeople([]);setApolloTotal(0);
  try{const r=await orchestratorFetch<{people:ApolloPerson[];total:number}>("/api/integrations/apollo/search",{method:"POST",body:JSON.stringify({keywords:apolloQuery})});setApolloPeople(r.people??[]);setApolloTotal(r.total??0);setMessage("Apollo search completed. No contacts were saved and no outreach was sent.");}
  catch(e){setMessage(e instanceof Error?e.message:"Apollo search failed.");}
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
   <h2>Apollo prospect research</h2>
   <p>Search Apollo directly through Orchestrator's authenticated Vercel backend. Results are limited to public profile and company details returned by your Apollo plan; email addresses and phone numbers are not exposed here.</p>
   <label>Keywords, industry or company <input value={apolloQuery} onChange={e=>setApolloQuery(e.target.value)} placeholder="e.g. Canadian property management"/></label>
   <button disabled={busy!==""||apolloQuery.trim().length<2} onClick={()=>void searchApollo()}>{busy==="apollo"?"Searching Apollo…":"Search Apollo"}</button>
   {apolloPeople.length>0&&<><p>{apolloTotal.toLocaleString()} matching records · showing {apolloPeople.length}</p>{apolloPeople.map(person=><article key={person.id} style={{borderTop:"1px solid #34405a",paddingTop:8,marginTop:8}}><h3>{person.firstName} {person.lastNameObfuscated}</h3><p>{person.title||"Role not reported"} · {person.organization||"Company not reported"}</p>{person.website&&<p><a href={person.website} target="_blank" rel="noreferrer">{person.website}</a></p>}<p>Email availability: {person.hasEmail?"Apollo indicates email data may be available on your plan":"Not indicated"} · Location fields: {person.hasCity||person.hasCountry?"Available":"Not reported"}</p></article>)}</>}
   {apolloPeople.length===0&&apolloQuery.trim().length>1&&busy!=="apollo"&&<p>No Apollo results loaded yet. Run a search to see matching records.</p>}
  </section>
  <section className="panel">
   <h2>SnapTrade brokerage connections</h2>
   <p>SnapTrade backend credentials: {status?.snaptrade.configured?"configured":"not configured in Vercel"}</p>
   <p>Orchestrator owner allowlist: {status?.snaptrade.ownerAuthorized?"authorized":"not configured for this signed-in account"}</p>
   {!status?.snaptrade.ownerAuthorized&&userId&&<p>Set the Vercel environment variable <code>SNAPTRADE_OWNER_USER_ID</code> to this Orchestrator user ID: <code>{userId}</code></p>}
   <div className="actions">
    <button disabled={busy!==""||!status?.snaptrade.configured||!status?.snaptrade.ownerAuthorized} onClick={()=>void connect("WEALTHSIMPLE")}>Connect Wealthsimple</button>
    <button disabled={busy!==""||!status?.snaptrade.configured||!status?.snaptrade.ownerAuthorized} onClick={()=>void connect("MOOMOO")}>Connect moomoo</button>
    <button disabled={busy!==""||!status?.snaptrade.ownerAuthorized} onClick={()=>void sync()}>{busy==="sync"?"Syncing…":"Sync brokerage data"}</button>
   </div>
   <p>Last cloud sync: {status?.snaptrade.lastSyncedAt?new Date(status.snaptrade.lastSyncedAt).toLocaleString():"Not synced"}</p>
   <p>Saved provider connections: {status?.snaptrade.connectionCount??0} · Accounts: {status?.snaptrade.accountCount??0}</p>
   <p><strong>Important:</strong> SnapTrade may grant read-only access if trading is unavailable for the selected account. The order ticket can submit only an explicitly confirmed cash buy after the provider returns a valid checked-order preview; no automated orders are sent.</p>
  </section>
  <section className="panel">
   <h2>Verified brokerage snapshot</h2>
   {snapshot?.connections&&snapshot.connections.length>0&&<div><h3>Brokerage authorizations</h3>{snapshot.connections.map((connection,i)=><p key={connection.brokerageSlug??i}>{connection.brokerageName??connection.brokerageSlug??"Brokerage"} · {connection.disabled?"Disabled":"Enabled"} · Access: {connection.connectionType??"unknown"} · Trading allowed: {connection.allowsTrading===true?"Yes":connection.allowsTrading===false?"No":"Unknown"} · Data freshness: {JSON.stringify(connection.dataFreshnessMode??"not reported")}</p>)}</div>}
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
   <h2>Buy order ticket · explicit confirmation only</h2>
   <p>Cash accounts only · buy-only · whole shares · limit orders · Day time-in-force · maximum 10% of account value per order, while preserving a 50% settled-cash reserve. The broker checks the impact first; the preview expires after four minutes. No order is placed until you review and confirm below.</p>
   <label>Find stock or ETF <input value={searchQuery} onChange={e=>setSearchQuery(e.target.value.toUpperCase())} placeholder="e.g. VFV or AAPL"/></label>
   <button disabled={busy!==""||searchQuery.trim().length<2||!status?.snaptrade.ownerAuthorized} onClick={()=>void searchSymbols()}>{busy==="symbols"?"Searching…":"Search SnapTrade symbols"}</button>
   {symbols.length>0&&<div>{symbols.map(s=><button key={s.id} style={{display:"block",marginTop:8}} onClick={()=>{setSelectedSymbol(s);setLimitPrice("");setOrderPreview(null);setConfirmChecked(false);}}>{s.symbol} · {s.description} · {s.exchange} · {s.currency}</button>)}</div>}
   {selectedSymbol&&<article><h3>Selected listing: {selectedSymbol.symbol}</h3><p>{selectedSymbol.description} · {selectedSymbol.exchangeName} · {selectedSymbol.currency}</p><button disabled={busy!==""||!status?.valuedge.marketDataConnected} onClick={()=>void loadQuote()}>{busy==="quote"?"Loading quote…":"Load last known ValuEdge quote"}</button>{quote!==null&&quote!==undefined&&<pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(quote,null,2)}</pre>}
    <label>Cash investment account <select value={accountId} onChange={e=>setAccountId(e.target.value)}><option value="">Choose cash account</option>{(snapshot?.accounts??[]).filter(a=>a.account.kind==="investment"&&a.account.cashOrMargin==="cash").map(a=><option key={a.account.id} value={a.account.id}>{a.account.institutionName??"Broker"} · {a.account.name??"Investment account"} · {a.account.currency??"Currency unknown"}</option>)}</select></label>{!(snapshot?.accounts??[]).some(a=>a.account.kind==="investment"&&a.account.cashOrMargin==="cash")&&<p>No verified cash investment account is available in the latest provider snapshot. Read-only, margin or unknown account types cannot place orders.</p>}
    <label>Whole shares <input value={units} onChange={e=>setUnits(e.target.value)} inputMode="numeric"/></label>
    <label>Limit price ({selectedSymbol.currency}) <input value={limitPrice} onChange={e=>setLimitPrice(e.target.value)} inputMode="decimal"/></label>
    <button disabled={busy!==""||!accountId||!limitPrice} onClick={()=>void previewOrder()}>{busy==="order-preview"?"Checking impact…":"Check order impact"}</button>
   </article>}
   {orderPreview&&<article style={{border:"1px solid #60718f",padding:12,marginTop:12}}>
    <h3>Review before placing · expires {new Date(orderPreview.expiresAt).toLocaleTimeString()}</h3>
    <p>{orderPreview.order.side} {orderPreview.order.units} {orderPreview.order.symbol} · limit {money(orderPreview.order.limitPrice,orderPreview.order.currency)} · {orderPreview.order.timeInForce}</p>
    <p>Estimated total including fees: {money(orderPreview.order.estimatedCost,orderPreview.order.currency)}</p>
    <p>Estimated commission: {money(orderPreview.order.estimatedCommission,orderPreview.order.currency)} · FX fees: {money(orderPreview.order.estimatedForexFees,orderPreview.order.currency)}</p>
    <p>Settled buying power: {money(orderPreview.order.settledBuyingPower,orderPreview.order.currency)} · Per-order risk cap: {money(orderPreview.order.maxOrderValue,orderPreview.order.currency)}</p>
    <p>Account: {orderPreview.order.account.institutionName??"Brokerage"} · {orderPreview.order.account.name??"Cash investment account"}</p>
    <label><input type="checkbox" checked={confirmChecked} onChange={e=>setConfirmChecked(e.target.checked)}/> I reviewed the ticker, exchange, currency, quantity, limit price, estimated fees and account impact. I authorize this one order.</label>
    <p><button disabled={busy!==""||!confirmChecked} onClick={()=>void confirmOrder()}>{busy==="order-confirm"?"Submitting to broker…":"Confirm and submit this order"}</button> <button disabled={busy!==""} onClick={()=>{setOrderPreview(null);setConfirmChecked(false);}}>Cancel preview</button></p>
   </article>}
   <h3>Recent app order requests</h3><button disabled={busy!==""||!accountId} onClick={()=>void reconcileOrders()}>{busy==="reconcile"?"Refreshing…":"Refresh broker order statuses"}</button>
   {orders.length?orders.map(o=><article key={o.id} style={{borderTop:"1px solid #34405a",paddingTop:8,marginTop:8}}><p>{new Date(o.created_at).toLocaleString()} · {o.status}</p><p>{o.order_request?.side} {o.order_request?.units} {o.order_request?.symbol} · {money(o.order_request?.limitPrice,o.order_request?.currency)}</p>{o.order_result!==null&&o.order_result!==undefined&&<pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(o.order_result,null,2)}</pre>}</article>):<p>No app order requests yet.</p>}
  </section>
  <section className="panel">
   <h2>ValuEdge market scanner</h2>
   <p>ValuEdge MCP resources: <code>https://valuedge.app/mcp/market-data</code> and <code>https://valuedge.app/mcp/trading</code></p><p>Scheduled scan status: {status?.valuedge.scheduledScanStatus??"checking"} · Last attempt: {status?.valuedge.lastScanAttemptAt?new Date(status.valuedge.lastScanAttemptAt).toLocaleString():"Not run"} {status?.valuedge.scheduledScanError? " · "+status.valuedge.scheduledScanError:""}</p><p>Automatic scans are throttled to at most once per hour on weekdays during the broad North American market-session window. Manual scans are also available below.</p>
   <p>Orchestrator uses its own ValuEdge OAuth grant. Your ChatGPT ValuEdge connection does not automatically authorize the deployed app. Connect each ValuEdge resource once to approve market-data access and Research Lab access separately; tokens are encrypted in cloud storage and refreshed automatically.</p><p>Market-data server: {status?.valuedge.marketDataConnected?"Connected":"Not connected"} · Refresh: {status?.valuedge.marketDataRefreshAvailable?"Available":"Not available"}</p><p>Research Lab server: {status?.valuedge.tradingConnected?"Connected":"Not connected"} · Refresh: {status?.valuedge.tradingRefreshAvailable?"Available":"Not available"}</p><p>Market-data token expiry: {status?.valuedge.marketDataExpiresAt?new Date(status.valuedge.marketDataExpiresAt).toLocaleString():"Not connected"} · Research token expiry: {status?.valuedge.tradingExpiresAt?new Date(status.valuedge.tradingExpiresAt).toLocaleString():"Not connected"}</p><p>Token encryption key: {status?.valuedge.encryptionKeyConfigured?"Configured":"Missing"}</p><button disabled={busy!==""||!status?.valuedge.encryptionKeyConfigured} onClick={()=>void connectValuEdge("market-data")}>{busy==="valuedge-market-data"?"Opening ValuEdge…":status?.valuedge.marketDataConnected?"Reconnect market data":"Connect market data"}</button> <button disabled={busy!==""||!status?.valuedge.encryptionKeyConfigured} onClick={()=>void connectValuEdge("trading")}>{busy==="valuedge-trading"?"Opening ValuEdge…":status?.valuedge.tradingConnected?"Reconnect Research Lab":"Connect Research Lab"}</button>
   <button disabled={busy!==""||!status?.valuedge.marketDataConnected} onClick={()=>void runScan()}>{busy==="scan"?"Scanning…":"Run market scan"}</button>
   {scan&&<><p>Retrieved {new Date(scan.retrievedAt).toLocaleString()} · {scan.candidateCount} candidates</p><p>{scan.basis}</p><p>{scan.ranking}</p>
    <pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>Screen coverage: {JSON.stringify(scan.screens,null,2)}</pre>
    <p>Preset: {scan.preset} · TSX screen and US screen · Each screen is bounded and may not cover every listing.</p>
    {scan.candidates.map(c=><article key={c.market+":"+c.symbol} style={{borderTop:"1px solid #34405a",paddingTop:10,marginTop:10}}>
     <h3>{c.symbol} · {c.name??"Company"}</h3><p>{c.market} · {c.exchange??"—"} · {c.currency??"—"} · {c.sector??"Sector not reported"} · {c.industry??"Industry not reported"}</p>
     <p>Last verified price: {money(c.price??undefined,c.currency??undefined)} · ValuEdge fair value: {money(c.fairValue??undefined,c.currency??undefined)} · Margin of safety: {c.marginOfSafety===null?"—":(c.marginOfSafety*100).toFixed(1)+"%"} · Provider valuation: {c.valuationStatus??"—"} · Provider label: {c.opportunityLabel??"—"} · Market cap: {money(c.marketCap??undefined,c.currency??undefined)} · Beta: {c.beta??"—"}</p>
     <p>Opportunity score: {c.opportunityScore??"—"}/100 · Safety {c.safetyScore??"—"} · Quality {c.qualityScore??"—"} · Value {c.valueScore??"—"} · Growth {c.growthScore??"—"} · Momentum {c.momentumScore??"—"}</p>
     <p>Daily move: {c.priceChange1d===null?"—":(c.priceChange1d*100).toFixed(2)+"%"} · Relative volume: {c.relativeVolume===null?"—":c.relativeVolume.toFixed(2)+"x"} · RSI: {c.rsi14??"—"} · 200-day trend: {c.priceSma200State??"—"} · ATR: {c.atr14Percent===null?"—":(c.atr14Percent*100).toFixed(2)+"%"}</p>
     <p>Price date: {c.priceAsOf??"—"} · Fair value updated: {c.fairValueUpdatedAt??"—"} · Fundamentals updated: {c.fundamentalsUpdatedAt??"—"} · Latest bar: {c.latestBarStatus} · Capitulation flag: {c.capitulationDetected?"Yes ("+(c.capitulationDate??"date unavailable")+")":"No"}</p>
     <p>{c.riskFlags.length?c.riskFlags.join(" · "):"No automated risk flags from the displayed fields; review full fundamentals before deciding."}</p>
    </article>)}
   </>}
  </section>
  <section className="panel">
   <h2>Historical strategy testing</h2>
   <p>ValuEdge Research Lab tests a daily long-only moving-average strategy with next-session execution, trading costs, drawdown and buy-and-hold comparison. The default test uses 25% allocation and $1,000 USD simulated starting cash. Historical results do not predict future returns. Connect ValuEdge above to authorize the app.</p>
   <label>Listing ticker <input value={backtestSymbol} onChange={e=>setBacktestSymbol(e.target.value.toUpperCase())}/></label>
   <label>History window <select value={lookbackYears} onChange={e=>setLookbackYears(e.target.value)}><option value="3">3 years</option><option value="5">5 years</option><option value="10">10 years</option></select></label>
   <p><button disabled={busy!==""||!status?.valuedge.tradingConnected} onClick={()=>void previewHistory()}>{busy==="preview"?"Preparing preview…":"Preview historical test"}</button> <button disabled={busy!==""||!preview||!status?.valuedge.tradingConnected} onClick={()=>void runHistory()}>{busy==="backtest"?"Running test…":"Run reviewed backtest"}</button></p>
   {preview&&<><h3>Review preview · {preview.symbol} · {preview.lookbackYears} years</h3><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(preview.preview,null,2)}</pre></>}
   <h3>Saved Orchestrator backtests</h3>
   {backtests.length?backtests.map(run=><article key={run.id} style={{borderTop:"1px solid #34405a",paddingTop:10,marginTop:10}}><p>{new Date(run.created_at).toLocaleString()}</p><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(run.result,null,2)}</pre></article>):<p>No saved ValuEdge backtests yet.</p>}
  </section>
  <p><button onClick={()=>void load()} disabled={busy!==""}>Reload integration status</button></p>
 </main>;
}
