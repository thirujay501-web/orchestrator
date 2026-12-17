"use client";
import {useEffect,useState} from "react";
import {orchestratorFetch} from "@orchestrator/backend-client";
type Settings={enabled:boolean;inputs:{cash:number;holdings:Record<string,number>;targets:Record<string,number>;minTrade?:number}};
type Decision={run_day:string;decision:{orders:{symbol:string;amount:number}[];remainingCash:number}};
type Backtest={strategy:string;startingCash:number;endingEquity:number;netProfit:number;returnPct:number|null;maxDrawdownPct:number;tradeCount:number;trades:{symbol:string;side:string;date:string;quantity:number;price:number;fee:number;realizedPnl:number|null}[];equityCurve:{date:string;equity:number;cash:number;marketValue:number}[];note:string;liveExecution:false};
type Data={settings:Settings|null;decisions:Decision[]};
const sample=`{
  "TEST": [
    {
      "date": "2025-01-01",
      "open": 99.8,
      "high": 100.8,
      "low": 99.3,
      "close": 100
    },
    {
      "date": "2025-01-02",
      "open": 100.4,
      "high": 101.4,
      "low": 99.9,
      "close": 100.6
    },
    {
      "date": "2025-01-03",
      "open": 101,
      "high": 102,
      "low": 100.5,
      "close": 101.2
    },
    {
      "date": "2025-01-04",
      "open": 101.6,
      "high": 102.6,
      "low": 101.1,
      "close": 101.8
    },
    {
      "date": "2025-01-05",
      "open": 102.2,
      "high": 103.2,
      "low": 101.7,
      "close": 102.4
    },
    {
      "date": "2025-01-06",
      "open": 102.8,
      "high": 103.8,
      "low": 102.3,
      "close": 103
    },
    {
      "date": "2025-01-07",
      "open": 103.4,
      "high": 104.4,
      "low": 102.9,
      "close": 103.6
    },
    {
      "date": "2025-01-08",
      "open": 104,
      "high": 105,
      "low": 103.5,
      "close": 104.2
    },
    {
      "date": "2025-01-09",
      "open": 104.6,
      "high": 105.6,
      "low": 104.1,
      "close": 104.8
    },
    {
      "date": "2025-01-10",
      "open": 105.2,
      "high": 106.2,
      "low": 104.7,
      "close": 105.4
    },
    {
      "date": "2025-01-11",
      "open": 105.8,
      "high": 106.8,
      "low": 105.3,
      "close": 106
    },
    {
      "date": "2025-01-12",
      "open": 106.4,
      "high": 107.4,
      "low": 105.9,
      "close": 106.6
    },
    {
      "date": "2025-01-13",
      "open": 107,
      "high": 108,
      "low": 106.5,
      "close": 107.2
    },
    {
      "date": "2025-01-14",
      "open": 107.6,
      "high": 108.6,
      "low": 107.1,
      "close": 107.8
    },
    {
      "date": "2025-01-15",
      "open": 108.2,
      "high": 109.2,
      "low": 107.7,
      "close": 108.4
    },
    {
      "date": "2025-01-16",
      "open": 108.8,
      "high": 109.8,
      "low": 108.3,
      "close": 109
    },
    {
      "date": "2025-01-17",
      "open": 109.4,
      "high": 110.4,
      "low": 108.9,
      "close": 109.6
    },
    {
      "date": "2025-01-18",
      "open": 110,
      "high": 111,
      "low": 109.5,
      "close": 110.2
    },
    {
      "date": "2025-01-19",
      "open": 110.6,
      "high": 111.6,
      "low": 110.1,
      "close": 110.8
    },
    {
      "date": "2025-01-20",
      "open": 111.2,
      "high": 112.2,
      "low": 110.7,
      "close": 111.4
    },
    {
      "date": "2025-01-21",
      "open": 111.8,
      "high": 112.8,
      "low": 111.3,
      "close": 112
    },
    {
      "date": "2025-01-22",
      "open": 112.4,
      "high": 113.4,
      "low": 111.9,
      "close": 112.6
    },
    {
      "date": "2025-01-23",
      "open": 113,
      "high": 114,
      "low": 112.5,
      "close": 113.2
    },
    {
      "date": "2025-01-24",
      "open": 113.6,
      "high": 114.6,
      "low": 113.1,
      "close": 113.8
    },
    {
      "date": "2025-01-25",
      "open": 114.2,
      "high": 115.2,
      "low": 113.7,
      "close": 114.4
    }
  ]
}`;
export default function Paper(){
 const [input,setInput]=useState(JSON.stringify({cash:100,holdings:{},targets:{VFV:0.6,XBB:0.4},minTrade:5},null,2));
 const [enabled,setEnabled]=useState(false);
 const [data,setData]=useState<Data|null>(null);
 const [message,setMessage]=useState("");
 const [startingCash,setStartingCash]=useState("1000");
 const [barsInput,setBarsInput]=useState(sample);
 const [backtest,setBacktest]=useState<Backtest|null>(null);
 const [busy,setBusy]=useState(false);
 async function load(){try{const d=await orchestratorFetch<Data>("/api/wealth/paper");setData(d);if(d.settings){setInput(JSON.stringify(d.settings.inputs,null,2));setEnabled(d.settings.enabled)}setMessage("Cloud data loaded");}catch{setMessage("Cloud unavailable or sign-in required. Check backend configuration and sign in to Orchestrator.");}}
 useEffect(()=>{void load()},[]);
 async function save(){try{const inputs=JSON.parse(input);await orchestratorFetch("/api/wealth/paper",{method:"PUT",body:JSON.stringify({enabled,inputs})});await load();}catch{setMessage("Save failed. Check JSON, sign-in and backend availability.");}}
 async function simulate(){setBusy(true);setMessage("");setBacktest(null);try{const barsBySymbol=JSON.parse(barsInput);const result=await orchestratorFetch<Backtest>("/api/wealth/paper/backtest",{method:"POST",body:JSON.stringify({startingCash:Number(startingCash),barsBySymbol,feeBps:10,slippageBps:5})});setBacktest(result);setMessage("Historical backtest completed. Review drawdown and costs as well as net profit.");}catch(e){setMessage(e instanceof Error?e.message:"Backtest failed. Check the JSON and sign-in.");}finally{setBusy(false);}}
 return <main className="shell"><a href="/">Back to workspace</a><h1>Paper wealth bot</h1>
 <p>Simulation only. No broker orders. Daily allocation inputs are manual snapshots, not live brokerage balances. Target weights must sum to 1. The example is not an investment recommendation.</p>
 <p role="status">{message}</p><label>Portfolio and target allocation JSON<textarea value={input} onChange={e=>setInput(e.target.value)} rows={14} style={{display:"block",width:"100%",fontFamily:"monospace"}}/></label>
 <label><input type="checkbox" checked={enabled} onChange={e=>setEnabled(e.target.checked)}/> Enable daily paper allocation decisions</label>
 <p><button onClick={()=>void save()}>Save to cloud</button> <button onClick={()=>void load()}>Reload cloud</button></p>
 <h2>Historical strategy simulator</h2>
 <p>Paste daily OHLC bars for each symbol. The simulator uses a 5/20-day moving-average crossover, next-bar-open fills, fees and slippage. It is long-only and cash-only. It cannot promise positive returns.</p>
 <label>Starting simulated cash<input value={startingCash} onChange={e=>setStartingCash(e.target.value)} inputMode="decimal"/></label>
 <label>Historical bars JSON<textarea value={barsInput} onChange={e=>setBarsInput(e.target.value)} rows={12} style={{display:"block",width:"100%",fontFamily:"monospace"}}/></label>
 <p><button disabled={busy} onClick={()=>void simulate()}>{busy?"Running…":"Run historical backtest"}</button></p>
 {backtest&&<section><h3>Backtest results</h3><p>Starting equity: {backtest.startingCash.toFixed(2)}</p><p>Ending equity: {backtest.endingEquity.toFixed(2)}</p><p>Net profit/loss: {backtest.netProfit.toFixed(2)}</p><p>Return: {backtest.returnPct===null?"Not defined at zero capital":backtest.returnPct.toFixed(2)+"%"}</p><p>Maximum drawdown: {backtest.maxDrawdownPct.toFixed(2)}%</p><p>Trades: {backtest.tradeCount}</p><p>{backtest.note}</p><h4>Recent fills</h4>{backtest.trades.slice(-20).map((t,i)=><p key={i}>{t.date} · {t.side} {t.symbol} · {t.quantity.toFixed(5)} @ {t.price.toFixed(2)} · fees {t.fee.toFixed(2)}{t.realizedPnl===null?"": " · realized P/L "+t.realizedPnl.toFixed(2)}</p>)}</section>}
 <h2>Recent daily allocation decisions</h2>{data?.decisions.length ? data.decisions.map(d=><article key={d.run_day}><h3>{d.run_day}</h3>{d.decision.orders.length?d.decision.orders.map(o=><p key={o.symbol}>Paper buy {o.symbol}: {o.amount.toFixed(2)}</p>):<p>No proposed buys</p>}<p>Remaining cash: {d.decision.remainingCash.toFixed(2)}</p></article>):<p>No cloud decisions loaded.</p>}
 </main>;
}
