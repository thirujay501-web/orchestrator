"use client";

import { useEffect, useMemo, useState } from "react";

type Coin = {
  id: number; name: string; symbol: string; cmcRank: number; price: number | null;
  marketCap: number | null; volume24h: number | null; change1h: number | null;
  change24h: number | null; change7d: number | null; circulatingSupply: number | null;
};
type MarketData = {
  fetchedAt: string; source: string; global: Record<string, number | null>;
  sentiment: any; coins: Coin[]; warnings?: string[];
};

const money = (n: number | null | undefined) => n == null ? "—" : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: n >= 1000 ? "compact" : "standard", maximumFractionDigits: n >= 1000 ? 2 : 6 }).format(n);
const compact = (n: number | null | undefined) => n == null ? "—" : new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 2 }).format(n);
const pct = (n: number | null | undefined) => n == null ? "—" : `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
const tone = (n: number | null | undefined) => n == null ? "var(--muted)" : n >= 0 ? "#15966b" : "#d65b5b";

export default function CryptoMarket() {
  const [data, setData] = useState<MarketData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"rank" | "change24h" | "marketCap">("rank");

  const load = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/crypto", { cache: "no-store" });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Market data could not be loaded.");
      setData(json);
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Market data unavailable.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const coins = useMemo(() => {
    const rows = (data?.coins ?? []).filter(c => `${c.name} ${c.symbol}`.toLowerCase().includes(search.toLowerCase()));
    return [...rows].sort((a,b) => sort === "rank" ? a.cmcRank-b.cmcRank : sort === "change24h" ? (b.change24h ?? -Infinity)-(a.change24h ?? -Infinity) : (b.marketCap ?? 0)-(a.marketCap ?? 0));
  }, [data, search, sort]);

  const sentiment = data?.sentiment;
  const sentimentValue = sentiment?.value ?? sentiment?.fear_greed_index ?? sentiment?.score ?? null;
  const sentimentLabel = sentiment?.value_classification ?? sentiment?.classification ?? sentiment?.name ?? "Latest reading";

  return <section className="surface" style={{ padding: 18, display: "grid", gap: 14 }}>
    <div className="section-head"><div><div className="eyebrow">05 · CRYPTO MARKET INTELLIGENCE</div><h3>CoinMarketCap market monitor</h3><p>Global market conditions, sentiment and top-coin comparisons.</p></div><button className="button-primary" type="button" onClick={() => void load()} disabled={loading}>{loading ? "Refreshing…" : "Refresh data"}</button></div>
    {error && <div className="notice"><strong>Market feed unavailable</strong><p>{error}</p></div>}
    {data && <>
      <div className="settings-grid">
        {[
          ["Total crypto market cap", money(data.global.totalMarketCap)],
          ["24h trading volume", money(data.global.totalVolume24h)],
          ["Bitcoin dominance", data.global.btcDominance == null ? "—" : `${data.global.btcDominance.toFixed(2)}%`],
          ["Ethereum dominance", data.global.ethDominance == null ? "—" : `${data.global.ethDominance.toFixed(2)}%`],
        ].map(([label,value]) => <div key={label} style={{border:"1px solid var(--border)",borderRadius:12,padding:13}}><small style={{color:"var(--muted)"}}>{label}</small><div style={{fontSize:21,fontWeight:750,marginTop:6}}>{value}</div></div>)}
      </div>
      <div className="settings-grid">
        <div style={{border:"1px solid var(--border)",borderRadius:12,padding:13}}><small style={{color:"var(--muted)"}}>Market-cap change (24h)</small><div style={{fontSize:20,fontWeight:750,color:tone(data.global.marketCapChange24h)}}>{pct(data.global.marketCapChange24h)}</div><small style={{color:"var(--muted)"}}>Aggregate market direction</small></div>
        <div style={{border:"1px solid var(--border)",borderRadius:12,padding:13}}><small style={{color:"var(--muted)"}}>Fear & Greed Index</small><div style={{fontSize:20,fontWeight:750}}>{sentimentValue ?? "—"} <span style={{fontSize:12,fontWeight:500,color:"var(--muted)"}}>{sentimentLabel}</span></div><small style={{color:"var(--muted)"}}>Sentiment is not a timing signal</small></div>
      </div>
      <div className="notice"><strong>Quick market read</strong><p>{data.global.btcDominance != null && data.global.btcDominance > 55 ? "Bitcoin dominance is elevated, indicating a larger share of total crypto value is concentrated in BTC. " : data.global.btcDominance != null ? "Bitcoin dominance is below 55%; compare this with broader altcoin performance before inferring rotation. " : ""}{data.global.marketCapChange24h != null ? data.global.marketCapChange24h > 0 ? "Aggregate market capitalization is higher over the reported 24-hour period." : "Aggregate market capitalization is lower over the reported 24-hour period." : "Aggregate 24-hour market direction is not currently available."} Use volume, liquidity, token supply and project fundamentals to validate any apparent move.</p></div>
      <div className="section-head" style={{marginTop:4}}><div><h3>Top 25 by market cap</h3><p>CoinMarketCap rankings · USD quotes</p></div></div>
      <div className="record-fields"><input aria-label="Search crypto assets" placeholder="Search name or symbol…" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Sort crypto assets" value={sort} onChange={e=>setSort(e.target.value as typeof sort)}><option value="rank">CMC rank</option><option value="marketCap">Market cap</option><option value="change24h">24h change</option></select></div>
      <div style={{overflowX:"auto"}}>
        <table style={{width:"100%",borderCollapse:"collapse",fontSize:12,minWidth:700}}>
          <thead><tr>{["#","Asset","Price","Market cap","24h volume","1h","24h","7d"].map(h=><th key={h} style={{textAlign:"left",padding:"10px 7px",borderBottom:"1px solid var(--border)",color:"var(--muted)"}}>{h}</th>)}</tr></thead>
          <tbody>{coins.map(c=><tr key={c.id}>{[c.cmcRank,<strong>{c.name} <span style={{color:"var(--muted)"}}>{c.symbol}</span></strong>,money(c.price),compact(c.marketCap),compact(c.volume24h),pct(c.change1h),pct(c.change24h),pct(c.change7d)].map((v,i)=><td key={i} style={{padding:"10px 7px",borderBottom:"1px solid var(--border)",whiteSpace:"nowrap",color:i===6? tone(c.change24h):"inherit"}}>{v}</td>)}</tr>)}</tbody>
        </table>
      </div>
      {data.warnings?.map(w=><p key={w} className="page-subtitle">{w}</p>)}
      <small style={{color:"var(--muted)"}}>Updated {new Date(data.fetchedAt).toLocaleString()} · cached for 60 seconds · Source: CoinMarketCap public API.</small>
    </>}
    {loading && !data && <p className="page-subtitle">Loading global metrics, sentiment and coin rankings…</p>}
    <p className="page-subtitle">Data is informational, may be delayed or incomplete, and is not a trade recommendation. CoinMarketCap's keyless public API is rate-limited; repeated refreshes may be throttled.</p>
    <p><a href="https://coinmarketcap.com/" target="_blank" rel="noreferrer">Open CoinMarketCap ↗</a> · <a href="https://coinmarketcap.com/api/documentation/pro-api-reference/keyless-public-api" target="_blank" rel="noreferrer">API details ↗</a></p>
  </section>;
}
