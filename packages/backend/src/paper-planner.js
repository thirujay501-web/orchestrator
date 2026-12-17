// Paper-only allocation planner. Never submits orders or connects to a broker.
export function planPaperAllocation({ cash, holdings, targets, minTrade = 5 }) {
  const finite = n => typeof n === 'number' && Number.isFinite(n) && n >= 0;
  if (!finite(cash) || !finite(minTrade) || !holdings || !targets ||
      typeof holdings !== 'object' || typeof targets !== 'object') throw new Error('Invalid inputs');
  const entries = Object.entries(targets);
  if (!entries.length || entries.some(([s,w]) => !/^[A-Z][A-Z0-9.-]{0,14}$/.test(s) || !finite(w) || w > 1) ||
      Math.abs(entries.reduce((a,[,w])=>a+w,0)-1)>0.000001) throw new Error('Target weights must sum to 1');
  if (Object.entries(holdings).some(([s,v])=>!finite(v) || !(s in targets))) throw new Error('All holdings must have targets');
  const total = cash + Object.values(holdings).reduce((a,v)=>a+v,0);
  if (!Number.isFinite(total)) throw new Error('Invalid total');
  // Buy only with available cash; never sell or borrow. Allocate to largest shortfall first.
  let remaining = cash;
  const orders = [];
  const gaps = entries.map(([symbol, weight]) => {
    const current = Object.hasOwn(holdings, symbol) ? holdings[symbol] : 0;
    return { symbol, gap: Math.max(0, total * weight - current) };
  })
    .sort((a,b)=>b.gap-a.gap || a.symbol.localeCompare(b.symbol));
  for (const {symbol,gap} of gaps) {
    const amount = Math.floor(Math.min(gap,remaining)*100)/100;
    if (amount < minTrade || amount <= 0) continue;
    orders.push({symbol,side:'BUY',amount,mode:'paper',reason:'Below target allocation'});
    remaining = Math.max(0,Math.round((remaining-amount)*100)/100);
  }
  return {mode:'paper',total,orders,remainingCash:remaining,liveExecution:false};
}
