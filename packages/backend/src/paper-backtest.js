// Historical OHLC backtest. Long-only, cash-only, next-bar-open execution.
// This is a research simulator, not a prediction or a guarantee of positive returns.
export function runHistoricalBacktest({ startingCash, barsBySymbol, feeBps = 10, slippageBps = 5 }) {
  const finite = n => typeof n === "number" && Number.isFinite(n);
  if (!finite(startingCash) || startingCash < 0 || startingCash > 1e12) throw new Error("startingCash must be between 0 and 1e12");
  if (!finite(feeBps) || feeBps < 0 || feeBps > 100 || !finite(slippageBps) || slippageBps < 0 || slippageBps > 100) throw new Error("Costs must be between 0 and 100 basis points");
  if (!barsBySymbol || typeof barsBySymbol !== "object" || Array.isArray(barsBySymbol)) throw new Error("barsBySymbol must be an object");
  const symbols = Object.keys(barsBySymbol);
  if (!symbols.length || symbols.length > 10) throw new Error("Provide 1 to 10 symbols");
  const series = new Map();
  const allDates = new Set();
  for (const symbol of symbols) {
    if (!/^[A-Z][A-Z0-9.-]{0,14}$/.test(symbol)) throw new Error("Invalid symbol");
    const bars = barsBySymbol[symbol];
    if (!Array.isArray(bars) || bars.length < 22 || bars.length > 1000) throw new Error(symbol + " needs 22 to 1000 daily bars");
    let previous = "";
    for (const b of bars) {
      if (!b || typeof b.date !== "string" || !/^\\d{4}-\\d{2}-\\d{2}$/.test(b.date) || b.date <= previous ||
          !finite(b.open) || !finite(b.high) || !finite(b.low) || !finite(b.close) ||
          b.open <= 0 || b.high <= 0 || b.low <= 0 || b.close <= 0 ||
          b.high < Math.max(b.open,b.close,b.low) || b.low > Math.min(b.open,b.close,b.high)) {
        throw new Error("Invalid or unsorted OHLC data for " + symbol);
      }
      previous = b.date;
      allDates.add(b.date);
    }
    series.set(symbol, bars);
  }
  const dates = [...allDates].sort();
  const cashFee = feeBps / 10000, slip = slippageBps / 10000;
  const positions = new Map(), pending = new Map();
  let cash = startingCash, peak = startingCash, maxDrawdownPct = 0;
  const trades = [];
  const equityCurve = [];
  const maxPositionPct = 0.10, maxPortfolioExposurePct = 0.50;
  for (const date of dates) {
    for (const symbol of symbols) {
      const bars = series.get(symbol);
      const index = bars.findIndex(b => b.date === date);
      if (index < 0) continue;
      const bar = bars[index], action = pending.get(symbol);
      if (action === "SELL" && positions.has(symbol)) {
        const p = positions.get(symbol), price = bar.open * (1 - slip);
        const gross = p.quantity * price, fee = gross * cashFee, proceeds = gross - fee;
        cash += proceeds;
        trades.push({symbol,side:"SELL",date,quantity:p.quantity,price,fee,realizedPnl:proceeds-p.costBasis});
        positions.delete(symbol);
      } else if (action === "BUY" && !positions.has(symbol) && startingCash > 0) {
        const priorMarks = [...positions.entries()].reduce((sum,[s,p]) => {
          const prev = series.get(s).filter(x => x.date < date).at(-1);
          return sum + (prev ? p.quantity * prev.close : 0);
        },0);
        const equityBefore = cash + priorMarks;
        const exposure = priorMarks;
        const budget = Math.min(cash, equityBefore * maxPositionPct, Math.max(0,equityBefore * maxPortfolioExposurePct-exposure));
        const price = bar.open * (1 + slip);
        const quantity = budget > 0 ? budget / (price * (1 + cashFee)) : 0;
        const gross = quantity * price, fee = gross * cashFee, cost = gross + fee;
        if (quantity > 0 && cost <= cash + 1e-8) {
          cash -= cost;
          positions.set(symbol,{quantity,costBasis:cost});
          trades.push({symbol,side:"BUY",date,quantity,price,fee,realizedPnl:null});
        }
      }
      pending.delete(symbol);
      if (index >= 20) {
        const closes = bars.slice(index-20,index).map(x=>x.close);
        const fast = closes.slice(-5).reduce((a,b)=>a+b,0)/5;
        const slow = closes.reduce((a,b)=>a+b,0)/20;
        if (fast > slow && !positions.has(symbol)) pending.set(symbol,"BUY");
        if (fast <= slow && positions.has(symbol)) pending.set(symbol,"SELL");
      }
    }
    let marketValue = 0;
    for (const [symbol,p] of positions) {
      const bar = series.get(symbol).find(x=>x.date===date);
      if (bar) marketValue += p.quantity * bar.close;
      else {
        const last = series.get(symbol).filter(x=>x.date<date).at(-1);
        if (last) marketValue += p.quantity * last.close;
      }
    }
    const equity = cash + marketValue;
    peak = Math.max(peak,equity);
    if (peak > 0) maxDrawdownPct = Math.max(maxDrawdownPct,(peak-equity)/peak*100);
    equityCurve.push({date,equity,cash,marketValue});
  }
  const lastEquity = equityCurve.at(-1)?.equity ?? startingCash;
  const netProfit = lastEquity - startingCash;
  return {
    mode:"historical-paper-backtest", strategy:"5-day / 20-day simple moving-average crossover",
    startingCash, endingEquity:lastEquity, netProfit,
    returnPct:startingCash>0 ? netProfit/startingCash*100 : null,
    maxDrawdownPct, tradeCount:trades.length, trades, equityCurve,
    assumptions:{feeBps,slippageBps,maxPositionPct,maxPortfolioExposurePct,execution:"next available daily bar open",longOnly:true,leverage:false,shortSelling:false},
    liveExecution:false,
    note:startingCash===0 ? "A zero starting balance cannot open positions or produce real profits." : "Historical simulation only. Results do not predict future returns; gaps, taxes, FX, liquidity and market impact may differ."
  };
}
