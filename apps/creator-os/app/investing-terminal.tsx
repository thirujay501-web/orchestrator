"use client";

import { useEffect, useMemo, useState } from "react";

type Holding = { id: string; symbol: string; name: string; shares: number; averageCost: number; currency: "CAD" | "USD" };
type Candidate = { id: string; symbol: string; thesis: string; catalyst: string; risks: string; price: number; target: number; horizon: string; source: string };
type LiveCoin = { id:number; name:string; symbol:string; price:number|null; change24h:number|null; marketCap:number|null };

const money = (value: number, currency: string) => new Intl.NumberFormat("en-CA", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);


function SnapTradeTradeTicket({ accounts }: { accounts: any[] }) {
  const [connections, setConnections] = useState<any[]>([]);
  const [accountId, setAccountId] = useState("");
  const [symbol, setSymbol] = useState("");
  const [action, setAction] = useState<"BUY" | "SELL">("BUY");
  const [orderType, setOrderType] = useState("Limit");
  const [timeInForce, setTimeInForce] = useState("Day");
  const [units, setUnits] = useState("1");
  const [price, setPrice] = useState("");
  const [stop, setStop] = useState("");
  const [review, setReview] = useState(false);
  const [authorized, setAuthorized] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const investmentAccounts = accounts.filter(account => account.kind === "investment");
  const selectedAccount = investmentAccounts.find(account => account.id === accountId);
  const selectedConnection = connections.find(connection => connection.id === selectedAccount?.connectionId);
  const canTrade = selectedConnection?.type === "trade" && !selectedConnection?.disabled;
  const refreshConnections = async () => {
    try {
      const response = await fetch("/api/snaptrade/connections", { cache: "no-store" });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Could not check trading permissions.");
      setConnections(json.connections ?? []);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not check trading permissions.");
    }
  };
  useEffect(() => { void refreshConnections(); }, []);
  const enableTrading = async () => {
    if (!selectedConnection?.id) return;
    setBusy(true); setError(""); setMessage("Opening secure brokerage re-authorization…");
    try {
      const response = await fetch("/api/snaptrade/connect", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectionId: selectedConnection.id }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Unable to request trading access.");
      window.location.assign(json.redirectURI);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to request trading access.");
      setMessage("");
      setBusy(false);
    }
  };
  const submitOrder = async () => {
    if (!authorized || !selectedAccount) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/snaptrade/trade", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirmed: true, accountId, symbol, action, orderType, timeInForce,
          units: Number(units), price: price ? Number(price) : undefined, stop: stop ? Number(stop) : undefined,
        }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Order submission failed.");
      setMessage(`Submission sent · ${json.symbol} ${json.action} · Order ID: ${json.brokerageOrderId ?? "not returned"} · Status: ${json.status}. Check the broker for fill status.`);
      setReview(false); setAuthorized(false);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Order submission failed.");
    } finally { setBusy(false); }
  };
  const valid = Boolean(selectedAccount && symbol.trim() && Number(units) > 0 &&
    ((orderType !== "Limit" && orderType !== "StopLimit") || Number(price) > 0) &&
    ((orderType !== "Stop" && orderType !== "StopLimit") || Number(stop) > 0));
  const grossEstimate = orderType === "Limit" && Number(units) > 0 && Number(price) > 0 ? Number(units) * Number(price) : null;
  return <div className="invest-trade-ticket">
    <div className="invest-card-head"><div><h3>Equity order ticket</h3><p>Buy and sell stocks or ETFs through an authorized trade-enabled brokerage account.</p></div><span className="invest-pill">Explicit confirmation</span></div>
    {!investmentAccounts.length ? <p className="invest-muted">Connect an investment account to prepare an order.</p> : <>
      <div className="invest-form-grid">
        <label>Brokerage account<select value={accountId} onChange={event => { setAccountId(event.target.value); setReview(false); setAuthorized(false); }}><option value="">Select account…</option>{investmentAccounts.map(account => <option key={account.id} value={account.id}>{account.institution} · {account.name} · {account.currency || "—"}</option>)}</select></label>
        <label>Symbol<input value={symbol} onChange={event => { setSymbol(event.target.value.toUpperCase()); setReview(false); }} placeholder="e.g. VFV.TO" /></label>
        <label>Side<select value={action} onChange={event => setAction(event.target.value as "BUY"|"SELL")}><option value="BUY">Buy</option><option value="SELL">Sell</option></select></label>
        <label>Order type<select value={orderType} onChange={event => { setOrderType(event.target.value); setReview(false); }}><option>Limit</option><option>Market</option><option>Stop</option><option>StopLimit</option></select></label>
        <label>Shares / units<input type="number" min="0.000001" step="any" value={units} onChange={event => setUnits(event.target.value)} /></label>
        {(orderType === "Limit" || orderType === "StopLimit") && <label>Limit price<input type="number" min="0.01" step="any" value={price} onChange={event => setPrice(event.target.value)} placeholder="0.00" /></label>}
        {(orderType === "Stop" || orderType === "StopLimit") && <label>Stop price<input type="number" min="0.01" step="any" value={stop} onChange={event => setStop(event.target.value)} placeholder="0.00" /></label>}
        <label>Time in force<select value={timeInForce} onChange={event => setTimeInForce(event.target.value)}><option value="Day">Day</option><option value="GTC">Good til canceled</option><option value="FOK">Fill or kill</option><option value="IOC">Immediate or cancel</option></select></label>
      </div>
      {selectedAccount && <div className="invest-trade-permission">
        <span>Connection permission: <b>{selectedConnection?.type === "trade" && !selectedConnection?.disabled ? "Trading enabled" : selectedConnection?.disabled ? "Connection needs repair" : selectedConnection ? "Read-only" : "Checking…"}</b></span>
        {selectedConnection && selectedConnection.type !== "trade" && <button type="button" className="invest-secondary" disabled={busy} onClick={enableTrading}>Re-authorize with trading access</button>}
        {selectedConnection?.disabled && <button type="button" className="invest-secondary" disabled={busy} onClick={enableTrading}>Repair connection</button>}
      </div>}
      {canTrade && !review && <button className="invest-primary" type="button" disabled={!valid || busy} onClick={() => { setReview(true); setAuthorized(false); setError(""); }}>Review order</button>}
      {canTrade && review && <div className="invest-order-confirm">
        <h4>Review before sending to brokerage</h4>
        <div className="invest-order-summary"><span>Account</span><b>{selectedAccount.institution} · {selectedAccount.name}</b><span>Instruction</span><b>{action} {units} {symbol.toUpperCase()}</b><span>Order</span><b>{orderType} · {timeInForce}</b>{price && <><span>Limit price</span><b>{price} {selectedAccount.currency || ""}</b></>}{stop && <><span>Stop price</span><b>{stop} {selectedAccount.currency || ""}</b></>}<span>Estimated gross</span><b>{grossEstimate == null ? "Not available for this order" : new Intl.NumberFormat("en-CA",{style:"currency",currency:selectedAccount.currency || "CAD"}).format(grossEstimate)}</b></div>
        <p className="invest-trade-disclaimer">No guaranteed execution price. For market and stop orders, cash impact is not available here. The estimate for a limit order excludes commissions, fees, FX and slippage. The broker determines final execution; orders may be rejected or partially filled. Confirm all details with your broker.</p>
        <label className="invest-trade-authorize"><input type="checkbox" checked={authorized} onChange={event => setAuthorized(event.target.checked)} /> I reviewed this order and explicitly authorize Orchestrator to submit it to the selected brokerage.</label>
        <div className="invest-broker-actions"><button className="invest-primary" type="button" disabled={!authorized || busy} onClick={submitOrder}>{busy ? "Submitting…" : `Confirm and submit ${action.toLowerCase()} order`}</button><button className="invest-secondary" type="button" disabled={busy} onClick={() => { setReview(false); setAuthorized(false); }}>Cancel</button></div>
      </div>}
    </>}
    {message && <p className="invest-trade-message" role="status">{message}</p>}
    {error && <p className="invest-trade-error" role="alert">{error}</p>}
    <p className="invest-trade-disclaimer">Equities only in this first release. No options, short selling, crypto orders, automated strategies or recurring trades. Broker and SnapTrade must approve trading for the specific account.</p>
  </div>;
}

function SnapTradeCliPanel() {
  const [copied, setCopied] = useState("");
  const commands = [
    { label: "Install CLI", value: "npm install -g @snaptrade/snaptrade-cli" },
    { label: "Open / authenticate", value: "snaptrade" },
    { label: "Check authentication", value: "snaptrade status" },
    { label: "List supported brokers", value: "snaptrade brokers" },
    { label: "List brokerage connections", value: "snaptrade connections" },
    { label: "List accounts", value: "snaptrade accounts" },
    { label: "Read all positions", value: "snaptrade positions --all" },
  ];
  const copyCommand = async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
      window.setTimeout(() => setCopied(""), 1800);
    } catch {
      setCopied("Copy unavailable — select the command and copy it manually.");
    }
  };
  return <div className="invest-cli-panel">
    <div className="invest-cli-heading"><div><span className="eyebrow">DEVELOPER TOOL</span><h4>SnapTrade CLI · local diagnostics</h4><p>Use the official terminal tool to verify your SnapTrade profile and brokerage data. Orchestrator continues to use its secure server-side API for the website.</p></div><a href="https://github.com/passiv/snaptrade-cli" target="_blank" rel="noreferrer">Official GitHub ↗</a></div>
    <div className="invest-cli-commands">{commands.map(command => <div className="invest-cli-command" key={command.label}><div><small>{command.label}</small><code>{command.value}</code></div><button type="button" onClick={() => void copyCommand(command.value)}>{copied === command.value ? "Copied" : "Copy"}</button></div>)}</div>
    <p className="invest-cli-safety">Run these commands in your own computer’s terminal, not in this webpage or on Vercel. Authenticate with your own SnapTrade profile; never paste your consumer key into Orchestrator chat or browser code. The CLI panel is for read-only diagnostics; the separate in-app equity ticket can submit an order only after a fresh, explicit confirmation.</p>
    {copied && !commands.some(command => command.value === copied) && <small role="status">{copied}</small>}
  </div>;
}


export default function InvestingTerminal() {
  const [tab, setTab] = useState<"overview" | "watchlist" | "research" | "positions">("overview");
  const [hydrated, setHydrated] = useState(false);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [watchlist, setWatchlist] = useState<string[]>([]);
  const [symbol, setSymbol] = useState("");
  const [name, setName] = useState("");
  const [shares, setShares] = useState("1");
  const [cost, setCost] = useState("");
  const [currency, setCurrency] = useState<"CAD" | "USD">("CAD");
  const [researchSymbol, setResearchSymbol] = useState("");
  const [price, setPrice] = useState("");
  const [target, setTarget] = useState("");
  const [horizon, setHorizon] = useState("3–5 years");
  const [thesis, setThesis] = useState("");
  const [catalyst, setCatalyst] = useState("");
  const [risks, setRisks] = useState("");
  const [source, setSource] = useState("");
  const [candidates, setCandidates] = useState<Candidate[]>([]);
  const [notice, setNotice] = useState("Manual portfolio ledger · brokerage accounts are not connected");
  const [liveCoins, setLiveCoins] = useState<LiveCoin[]>([]);
  const [marketUpdatedAt, setMarketUpdatedAt] = useState<string | null>(null);
  const [marketError, setMarketError] = useState("");
  const [marketLoading, setMarketLoading] = useState(true);
  const [brokerAccounts, setBrokerAccounts] = useState<any[]>([]);
  const [brokerStatus, setBrokerStatus] = useState("Sign in to connect a brokerage account.");
  const [brokerLoading, setBrokerLoading] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("orchestrator-investing-v1");
      if (saved) {
        const parsed = JSON.parse(saved) as { holdings?: Holding[]; watchlist?: string[]; candidates?: Candidate[] };
        if (Array.isArray(parsed.holdings)) setHoldings(parsed.holdings);
        if (Array.isArray(parsed.watchlist)) setWatchlist(parsed.watchlist);
        if (Array.isArray(parsed.candidates)) setCandidates(parsed.candidates);
      }
    } catch {
      // Keep the investing workspace usable if the local snapshot is unavailable or malformed.
    } finally {
      setHydrated(true);
    }
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem("orchestrator-investing-v1", JSON.stringify({ holdings, watchlist, candidates }));
    } catch {
      setNotice("Local browser storage is unavailable; changes may not persist after this session");
    }
  }, [hydrated, holdings, watchlist, candidates]);

  useEffect(() => {
    let active = true;
    const loadMarket = async () => {
      try {
        const response = await fetch("/api/crypto", { cache: "no-store" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.error || "Live crypto market feed unavailable.");
        if (active) { setLiveCoins((json.coins || []).slice(0, 6)); setMarketUpdatedAt(json.fetchedAt || null); setMarketError(""); }
      } catch (error) { if (active) setMarketError(error instanceof Error ? error.message : "Live market data unavailable."); }
      finally { if (active) setMarketLoading(false); }
    };
    void loadMarket();
    const timer = window.setInterval(loadMarket, 60000);
    return () => { active = false; window.clearInterval(timer); };
  }, []);

  const scenario = Number(price) > 0 && Number(target) > 0 ? (Number(target) / Number(price) - 1) * 100 : null;
  const addHolding = () => {
    const ticker = symbol.trim().toUpperCase();
    if (!ticker || !(Number(shares) > 0) || !(Number(cost) > 0)) return;
    setHoldings(old => [...old, { id: crypto.randomUUID(), symbol: ticker, name: name.trim() || ticker, shares: Number(shares), averageCost: Number(cost), currency }]);
    setSymbol(""); setName(""); setShares("1"); setCost("");
    setNotice("Position added to this device's demo portfolio");
  };
  const addWatch = () => {
    const ticker = symbol.trim().toUpperCase();
    if (ticker && !watchlist.includes(ticker)) setWatchlist(old => [...old, ticker]);
    setSymbol("");
  };
  const saveResearch = () => {
    if (!researchSymbol.trim() || !(Number(price) > 0) || !(Number(target) > 0) || !thesis.trim()) return;
    setCandidates(old => [{ id: crypto.randomUUID(), symbol: researchSymbol.trim().toUpperCase(), thesis: thesis.trim(), catalyst: catalyst.trim(), risks: risks.trim(), price: Number(price), target: Number(target), horizon, source: source.trim() }, ...old]);
    setNotice("Research scenario saved locally — it is not a verified forecast");
    setResearchSymbol(""); setPrice(""); setTarget(""); setThesis(""); setCatalyst(""); setRisks(""); setSource("");
  };
  const tabs = [{ id: "overview", label: "Overview" }, { id: "positions", label: "Positions" }, { id: "watchlist", label: "Watchlist" }, { id: "research", label: "Opportunity lab" }] as const;

  const refreshBrokerAccounts = async () => {
    setBrokerLoading(true);
    try {
      const response = await fetch("/api/snaptrade/accounts", { cache: "no-store" });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Brokerage data unavailable.");
      setBrokerAccounts(json.accounts ?? []);
      setBrokerStatus(json.connected ? `Connected · last retrieved ${new Date(json.fetchedAt).toLocaleString()}` : json.message || "No brokerage accounts linked yet.");
    } catch (error) {
      setBrokerStatus(error instanceof Error ? error.message : "Brokerage connection unavailable.");
    } finally { setBrokerLoading(false); }
  };

  const connectBrokerage = async () => {
    setBrokerLoading(true);
    setBrokerStatus("Opening secure SnapTrade connection portal…");
    try {
      const response = await fetch("/api/snaptrade/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Unable to start brokerage connection.");
      window.location.assign(json.redirectURI);
    } catch (error) {
      setBrokerStatus(error instanceof Error ? error.message : "Unable to start brokerage connection.");
      setBrokerLoading(false);
    }
  };

  useEffect(() => { void refreshBrokerAccounts(); }, []);

  return <section className="invest-terminal">
    <div className="invest-head">
      <div><div className="eyebrow">WEALTH EMPIRE · INVESTING</div><h2>Portfolio & Market Intelligence</h2><p>Wealthsimple-inspired investing workspace with ValuEdge-style portfolio analysis.</p></div>
      <span className="invest-connection"><i /> Live crypto feed · {brokerAccounts.length ? "brokerage connected" : "brokerage not linked"}</span>
    </div>
    <div className="invest-tabs" role="tablist" aria-label="Investing views">{tabs.map(t => <button key={t.id} className={tab===t.id?"selected":""} onClick={()=>setTab(t.id)} role="tab" aria-selected={tab===t.id}>{t.label}</button>)}</div>
    {tab === "overview" && <>
      <div className="invest-live-panel">
        <div className="invest-card-head"><div><h3>Live crypto market</h3><p>CoinMarketCap public market feed · refreshes every 60 seconds</p></div><span className="invest-live-status"><i /> {marketLoading ? "Loading" : marketError ? "Feed unavailable" : "Live feed"}</span></div>
        {marketError ? <p className="invest-muted">{marketError}</p> : liveCoins.length ? <div className="invest-live-grid">{liveCoins.map(coin => <article key={coin.id}><div><b>{coin.symbol}</b><small>{coin.name}</small></div><strong>{coin.price == null ? "—" : new Intl.NumberFormat("en-CA",{style:"currency",currency:"USD",maximumFractionDigits:coin.price<1?6:2}).format(coin.price)}</strong><em className={(coin.change24h ?? 0) >= 0 ? "positive" : "negative"}>{coin.change24h == null ? "—" : `${coin.change24h > 0 ? "+" : ""}${coin.change24h.toFixed(2)}%`}</em></article>)}</div> : <p className="invest-muted">Waiting for the market feed…</p>}
        <small className="invest-timestamp">{marketUpdatedAt ? `Last market response: ${new Date(marketUpdatedAt).toLocaleString()}` : "No market response received yet."} · USD quotes · indicative, not an executable broker quote.</small>
      </div>
      <div className="invest-card">
        <div className="invest-card-head"><div><h3>Brokerage connections</h3><p>Secure broker linking runs through SnapTrade’s hosted portal. Trading is requested only when the broker supports it and you authorize it.</p></div><span className="invest-pill">{brokerAccounts.length ? `${brokerAccounts.length} accounts linked` : "No accounts linked"}</span></div>
        <div className="invest-broker-grid">
          {[
            {name:"Wealthsimple",detail:"Canadian investing · supported through SnapTrade",state:brokerAccounts.some(a=>`${a.institution} ${a.name}`.toLowerCase().includes("wealthsimple"))?"Connected":"Not connected",url:"https://snaptrade.com/brokerage-integrations/wealthsimple-api"},
            {name:"Questrade",detail:"Canadian brokerage · native API and SnapTrade",state:brokerAccounts.some(a=>`${a.institution} ${a.name}`.toLowerCase().includes("questrade"))?"Connected":"Not connected",url:"https://www.questrade.com/api"},
            {name:"moomoo",detail:"Brokerage integration through SnapTrade",state:brokerAccounts.some(a=>`${a.institution} ${a.name}`.toLowerCase().includes("moomoo"))?"Connected":"Not connected",url:"https://snaptrade.com/brokerage-integrations"},
            {name:"Robinhood",detail:"US brokerage · regional eligibility applies",state:brokerAccounts.some(a=>`${a.institution} ${a.name}`.toLowerCase().includes("robinhood"))?"Connected":"Not connected",url:"https://snaptrade.com/brokerage-integrations/robinhood-api"},
            {name:"Crypto.com",detail:"Exchange API documented · not wired into this dashboard",state:"Not connected",url:"https://exchange-developer.crypto.com/exchange/v1/docs/api/rest-single-page/"}
          ].map(broker => <article key={broker.name}><div><b>{broker.name}</b><small>{broker.detail}</small></div><span>{broker.state}</span><a href={broker.url} target="_blank" rel="noreferrer">Integration details ↗</a></article>)}
        </div>
        <div className="invest-broker-actions"><button className="invest-primary" type="button" onClick={connectBrokerage} disabled={brokerLoading}>{brokerLoading ? "Connecting…" : "Connect brokerage securely"}</button><button className="invest-secondary" type="button" onClick={refreshBrokerAccounts} disabled={brokerLoading}>{brokerLoading ? "Refreshing…" : "Refresh accounts"}</button><span>{brokerStatus}</span></div>
        {brokerAccounts.length > 0 && <div className="invest-connected-accounts"><h4>Connected accounts</h4>{brokerAccounts.map(account => <article key={account.id}><div><b>{account.name}</b><small>{account.institution} · {account.kind}</small></div><strong>{account.netValue == null ? "Value unavailable" : new Intl.NumberFormat("en-CA",{style:"currency",currency:account.currency || "CAD"}).format(Number(account.netValue))}</strong>{account.positions?.length > 0 && <div className="invest-account-positions">{account.positions.map((position:any,index:number)=><span key={index}>{position.symbol} · {position.units ?? "—"} units</span>)}</div>}</article>)}</div>}
        <SnapTradeCliPanel />
        <SnapTradeTradeTicket accounts={brokerAccounts} />
        <p className="invest-broker-note">Broker linking uses SnapTrade's hosted authorization and MFA portal. Orchestrator requests trade-if-available access; existing read-only connections must be re-authorized. Order submission remains disabled until server-side approval is enabled. Account values and position freshness depend on the broker and SnapTrade plan. Crypto.com private exchange balances are not connected by this brokerage portal.</p>
      </div>
      <div className="invest-metrics">
        <article><span>Tracked positions</span><strong>{holdings.length}</strong><small>Manually entered · not synced</small></article>
        <article><span>CAD cost basis</span><strong>{money(holdings.filter(h=>h.currency==="CAD").reduce((sum,h)=>sum+h.shares*h.averageCost,0),"CAD")}</strong><small>{money(holdings.filter(h=>h.currency==="USD").reduce((sum,h)=>sum+h.shares*h.averageCost,0),"USD")} USD · shown separately</small></article>
        <article><span>Watchlist symbols</span><strong>{watchlist.length}</strong><small>Saved on this device</small></article>
        <article><span>Research scenarios</span><strong>{candidates.length}</strong><small>Not analyst price targets</small></article>
      </div>
      <div className="invest-grid">
        <article className="invest-card"><div className="invest-card-head"><div><h3>Portfolio snapshot</h3><p>Your holdings and cost basis at a glance</p></div><button onClick={()=>setTab("positions")}>View positions ↗</button></div>
          {holdings.length ? <div className="invest-table">{holdings.slice(0,5).map(h=><div className="invest-row" key={h.id}><div><b>{h.symbol}</b><small>{h.name}</small></div><span>{h.shares} shares</span><strong>{money(h.shares*h.averageCost,h.currency)}</strong></div>)}</div> : <div className="invest-empty"><b>Your portfolio starts here</b><p>Add positions manually or connect a supported brokerage when an authorized integration is available.</p><button onClick={()=>setTab("positions")}>Add a position</button></div>}
        </article>
        <article className="invest-card"><div className="invest-card-head"><div><h3>Market opportunity scanner</h3><p>Research workflow, not a live signal feed</p></div><span className="invest-pill">Evidence first</span></div>
          <div className="scanner-steps"><div><b>01</b><span>Screen fundamentals, growth and valuation</span></div><div><b>02</b><span>Check filings, catalysts and dilution risk</span></div><div><b>03</b><span>Stress-test bear, base and bull scenarios</span></div><div><b>04</b><span>Compare expected return with downside</span></div></div>
          <button className="invest-primary" onClick={()=>setTab("research")}>Open opportunity lab</button>
        </article>
      </div>
      <div className="invest-disclaimer"><b>Data status</b><p>{notice}. Only the crypto market panel above uses a live external feed. Brokerage balances, stock quotes and holdings depend on the linked account feed; order history is not yet shown in this dashboard. The interface will not invent a “best buy” or display fabricated 1,000% predictions.</p></div>
    </>}
    {tab === "positions" && <div className="invest-card">
      <div className="invest-card-head"><div><h3>Positions</h3><p>Manual portfolio ledger · cost basis only until market-price data is connected</p></div><span className="invest-pill">{holdings.length} assets</span></div>
      <div className="invest-form-grid">
        <label>Symbol<input value={symbol} onChange={e=>setSymbol(e.target.value)} placeholder="e.g. VFV" /></label><label>Company / fund<input value={name} onChange={e=>setName(e.target.value)} placeholder="Optional name" /></label><label>Shares<input type="number" min="0" step="any" value={shares} onChange={e=>setShares(e.target.value)} /></label><label>Average cost<input type="number" min="0" step="any" value={cost} onChange={e=>setCost(e.target.value)} placeholder="0.00" /></label><label>Currency<select value={currency} onChange={e=>setCurrency(e.target.value as "CAD"|"USD")}><option>CAD</option><option>USD</option></select></label><button className="invest-primary" onClick={addHolding}>Add position</button>
      </div>
      {holdings.length ? <div className="invest-table">{holdings.map(h=><div className="invest-row" key={h.id}><div><b>{h.symbol}</b><small>{h.name}</small></div><span>{h.shares} shares</span><strong>{money(h.shares*h.averageCost,h.currency)}</strong><button className="invest-remove" onClick={()=>setHoldings(old=>old.filter(x=>x.id!==h.id))}>Remove</button></div>)}</div> : <p className="invest-muted">No positions yet. Add one above to build a local portfolio ledger.</p>}
    </div>}
    {tab === "watchlist" && <div className="invest-card"><div className="invest-card-head"><div><h3>Watchlist</h3><p>Track symbols you want to research. Quotes are not connected.</p></div></div>
      <div className="invest-form-grid"><label>Symbol<input value={symbol} onChange={e=>setSymbol(e.target.value)} placeholder="e.g. SHOP.TO" /></label><button className="invest-primary" onClick={addWatch}>Add to watchlist</button></div>
      {watchlist.length ? <div className="invest-chip-list">{watchlist.map(t=><span key={t}>{t}<button aria-label={"Remove "+t} onClick={()=>setWatchlist(old=>old.filter(x=>x!==t))}>×</button></span>)}</div> : <p className="invest-muted">No watchlist symbols saved yet.</p>}
    </div>}
    {tab === "research" && <div className="invest-research-layout">
      <article className="invest-card"><div className="invest-card-head"><div><h3>Build an investment scenario</h3><p>Enter source-backed inputs; Orchestrator calculates the scenario, not a prediction.</p></div></div>
        <div className="invest-form-grid"><label>Symbol<input value={researchSymbol} onChange={e=>setResearchSymbol(e.target.value)} placeholder="Ticker" /></label><label>Current price<input type="number" min="0" step="any" value={price} onChange={e=>setPrice(e.target.value)} placeholder="Price in quote currency" /></label><label>Scenario target<input type="number" min="0" step="any" value={target} onChange={e=>setTarget(e.target.value)} placeholder="Your researched target" /></label><label>Time horizon<select value={horizon} onChange={e=>setHorizon(e.target.value)}><option>Under 1 year</option><option>1–3 years</option><option>3–5 years</option><option>5+ years</option></select></label></div>
        <label className="invest-wide-label">Investment thesis<textarea value={thesis} onChange={e=>setThesis(e.target.value)} placeholder="What is the business, why could it grow, and what evidence supports that?" rows={3}/></label>
        <label className="invest-wide-label">Catalysts<textarea value={catalyst} onChange={e=>setCatalyst(e.target.value)} placeholder="Product launches, market expansion, regulatory changes, profitability milestones..." rows={2}/></label>
        <label className="invest-wide-label">Risks / thesis breakers<textarea value={risks} onChange={e=>setRisks(e.target.value)} placeholder="Dilution, debt, cash burn, competition, valuation, execution, liquidity..." rows={2}/></label>
        <label className="invest-wide-label">Sources and as-of date<input value={source} onChange={e=>setSource(e.target.value)} placeholder="Paste filing / investor presentation / reputable research URL and date" /></label>
        {scenario !== null && <div className="scenario-result"><span>Calculated upside / downside scenario</span><strong>{scenario>=0?"+":""}{scenario.toFixed(1)}%</strong><small>From {Number(price).toFixed(2)} to {Number(target).toFixed(2)} in the same quote currency.</small>{scenario>=1000 && <em>Extreme bull-case scenario — independently validate every assumption.</em>}</div>}
        <button className="invest-primary" onClick={saveResearch} disabled={!researchSymbol.trim()||!(Number(price)>0)||!(Number(target)>0)||!thesis.trim()}>Save research scenario</button>
      </article>
      <aside className="invest-card"><h3>What would a 1,000% gain require?</h3><p className="invest-muted">A 1,000% gain means the investment grows to 11 times its starting value (not merely 10 times).</p><div className="ten-bagger"><strong>11×</strong><span>starting price / value</span></div><p className="invest-muted">This is an extreme speculative outcome, not a normal target. Require a credible addressable market, defensible advantage, financing runway, realistic margins, manageable dilution and valuation support.</p><div className="invest-warning"><b>Never rank a stock as “best buy” solely because it has a huge upside target.</b><p>Check the probability of permanent loss, liquidity, volatility, share issuance and whether the target depends on unrealistic assumptions.</p></div></aside>
      <article className="invest-card invest-full"><div className="invest-card-head"><div><h3>Saved research scenarios</h3><p>{candidates.length} saved locally · user-entered assumptions</p></div></div>
        {candidates.length ? candidates.map(c=><div className="saved-scenario" key={c.id}><div><b>{c.symbol}</b><small>{c.horizon} · {c.source||"No source attached"}</small></div><strong>{((c.target/c.price-1)*100)>=0?"+":""}{((c.target/c.price-1)*100).toFixed(1)}%</strong><p>{c.thesis}</p><p><b>Catalysts:</b> {c.catalyst||"Not supplied"} · <b>Risks:</b> {c.risks||"Not supplied"}</p><button className="invest-remove" onClick={()=>setCandidates(old=>old.filter(x=>x.id!==c.id))}>Delete scenario</button></div>) : <p className="invest-muted">No scenarios saved. Create one using source-backed assumptions above.</p>}
      </article>
    </div>}
    <div className="invest-footnote">Inspired by common portfolio-dashboard patterns; not affiliated with or a copy of Wealthsimple. ValuEdge brokerage sync is not connected here. Equity orders can be routed only after explicit per-order confirmation and server-side trading enablement. No investment advice is generated.</div>
  </section>;
}
