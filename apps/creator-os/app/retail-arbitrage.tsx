"use client";

import { useMemo, useState } from "react";

type Props = { addRecord: (module: string, title: string, detail: string) => void };

const retailers = [
  ["Amazon Canada", "amazon.ca"], ["Walmart Canada", "walmart.ca"], ["Best Buy Canada", "bestbuy.ca"],
  ["Canadian Tire", "canadiantire.ca"], ["Costco Canada", "costco.ca"], ["Home Depot Canada", "homedepot.ca"],
  ["RONA", "rona.ca"], ["Staples Canada", "staples.ca"], ["Shoppers Drug Mart", "shoppersdrugmart.ca"],
  ["London Drugs", "londondrugs.com"], ["IKEA Canada", "ikea.com/ca"], ["Giant Tiger", "gianttiger.com"],
  ["Sport Chek", "sportchek.ca"], ["The Source", "thesource.ca"], ["Indigo", "indigo.ca"],
] as const;

const cad = (n: number) => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number.isFinite(n) ? n : 0);
const num = (v: string) => Math.max(0, Number.isFinite(Number(v)) ? Number(v) : 0);

export default function RetailArbitrage({ addRecord }: Props) {
  const [query, setQuery] = useState("");
  const [retailer, setRetailer] = useState("Amazon Canada");
  const [productUrl, setProductUrl] = useState("");
  const [sourcePrice, setSourcePrice] = useState("50");
  const [inbound, setInbound] = useState("2");
  const [fees, setFees] = useState("12");
  const [fulfilment, setFulfilment] = useState("5");
  const [other, setOther] = useState("0");
  const [competitor, setCompetitor] = useState("60");
  const [quantity, setQuantity] = useState("1");
  const [saved, setSaved] = useState(false);

  const calc = useMemo(() => {
    const cost = num(sourcePrice);
    const price = cost * 1.10;
    const fee = Math.min(90, num(fees)) / 100;
    const totalCost = cost + num(inbound) + num(fulfilment) + num(other);
    const profit = price * (1 - fee) - totalCost;
    const margin = price > 0 ? profit / price * 100 : 0;
    const roi = totalCost > 0 ? profit / totalCost * 100 : 0;
    const competitorPrice = num(competitor);
    const competitive = competitorPrice > 0 && price <= competitorPrice;
    const decision = cost <= 0 ? "Needs verification" : profit <= 0 || margin < 5 ? "Not worth buying" : !competitorPrice ? "Needs verification" : competitive ? "Worth buying" : "Not worth buying";
    return { price, totalCost, profit, margin, roi, competitive, decision, totalCash: totalCost * Math.max(1, Math.floor(num(quantity) || 1)) };
  }, [sourcePrice, inbound, fees, fulfilment, other, competitor, quantity]);

  const openRetailer = (domain: string) => {
    const term = query.trim() || "popular products";
    const url = "https://www.google.com/search?q=" + encodeURIComponent("site:" + domain + " " + term + " Canada price CAD");
    window.open(url, "_blank", "noopener,noreferrer");
  };

  function save() {
    const title = (query.trim() || "Retail product") + " · " + retailer;
    const detail = [
      "Source retailer: " + retailer,
      "Source URL: " + (productUrl.trim() || "Not supplied"),
      "Source price: " + cad(num(sourcePrice)),
      "Markup: 10%",
      "Proposed sale price: " + cad(calc.price),
      "Inbound cost: " + cad(num(inbound)),
      "Selling fees: " + fees + "%",
      "Fulfilment: " + cad(num(fulfilment)),
      "Other costs: " + cad(num(other)),
      "Estimated net profit/unit: " + cad(calc.profit),
      "Estimated margin: " + calc.margin.toFixed(1) + "%",
      "Estimated ROI: " + calc.roi.toFixed(1) + "%",
      "Competitor price: " + (num(competitor) ? cad(num(competitor)) : "Not checked"),
      "Decision: " + calc.decision,
      "Price source and competitor price must be rechecked before purchase. Retailer search links are not live API connections."
    ].join(" | ");
    addRecord("supplier", title, detail);
    setSaved(true);
  }

  return <article className="surface" style={{ padding: 18, display: "grid", gap: 13 }}>
    <div>
      <div className="eyebrow">05 · CANADIAN RETAIL PRICE SCOUT</div>
      <h3>Retailer comparison · 10% resale markup</h3>
      <p className="page-subtitle">Search major Canadian retailer catalogues, enter a verified source price and compare the 10%-markup resale case after costs.</p>
    </div>
    <div className="notice">
      <strong>Private workspace · research access only</strong>
      <p>Retailer sites are opened as public product searches. This is not an authenticated retailer API connection and does not scrape, reserve, purchase or list products. Only the signed-in Orchestrator account can open this workspace.</p>
    </div>
    <div className="record-fields">
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search product (e.g. cordless drill, headphones)" aria-label="Retail product search" />
      <select value={retailer} onChange={(e) => setRetailer(e.target.value)} aria-label="Source retailer">{retailers.map(([name]) => <option key={name}>{name}</option>)}</select>
      <button className="button-primary" type="button" onClick={() => openRetailer(retailers.find(([name]) => name === retailer)?.[1] || "amazon.ca")}>Search selected retailer ↗</button>
    </div>
    <div className="settings-grid">
      {retailers.map(([name, domain]) => <button key={name} type="button" className="button-secondary" onClick={() => { setRetailer(name); openRetailer(domain); }}>{name} ↗</button>)}
    </div>
    <div className="notice"><strong>Retailer coverage</strong><p>15 Canadian retailer search shortcuts are available. Automated product feeds, stock checks and price refreshes require each retailer's approved API, affiliate feed or licensed data provider. No retailer has been represented as connected until that access is actually authorized.</p></div>
    <div className="settings-grid">
      <label>Product / model<input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Exact product + model" style={{ width: "100%", marginTop: 5 }} /></label>
      <label>Retailer product URL<input value={productUrl} onChange={(e) => setProductUrl(e.target.value)} placeholder="Paste the exact retailer product link" style={{ width: "100%", marginTop: 5 }} /></label>
      <label>Retailer price (CAD)<input type="number" min="0" step="0.01" value={sourcePrice} onChange={(e) => { setSourcePrice(e.target.value); setSaved(false); }} style={{ width: "100%", marginTop: 5 }} /></label>
      <label>Inbound cost / unit (CAD)<input type="number" min="0" step="0.01" value={inbound} onChange={(e) => { setInbound(e.target.value); setSaved(false); }} style={{ width: "100%", marginTop: 5 }} /></label>
      <label>Marketplace + payment fees (%)<input type="number" min="0" max="90" step="0.1" value={fees} onChange={(e) => { setFees(e.target.value); setSaved(false); }} style={{ width: "100%", marginTop: 5 }} /></label>
      <label>Fulfilment / delivery (CAD)<input type="number" min="0" step="0.01" value={fulfilment} onChange={(e) => { setFulfilment(e.target.value); setSaved(false); }} style={{ width: "100%", marginTop: 5 }} /></label>
      <label>Other costs / unit (CAD)<input type="number" min="0" step="0.01" value={other} onChange={(e) => { setOther(e.target.value); setSaved(false); }} style={{ width: "100%", marginTop: 5 }} /></label>
      <label>Competitor resale price (CAD)<input type="number" min="0" step="0.01" value={competitor} onChange={(e) => { setCompetitor(e.target.value); setSaved(false); }} style={{ width: "100%", marginTop: 5 }} /></label>
      <label>Units to evaluate<input type="number" min="1" step="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} style={{ width: "100%", marginTop: 5 }} /></label>
    </div>
    <div className="settings-grid">
      <div className="stat-card"><div className="stat-top"><span>Proposed resale price (+10%)</span></div><div className="stat-value">{cad(calc.price)}</div></div>
      <div className="stat-card"><div className="stat-top"><span>All-in cost / unit</span></div><div className="stat-value">{cad(calc.totalCost)}</div></div>
      <div className="stat-card"><div className="stat-top"><span>Estimated net / unit</span></div><div className="stat-value" style={{ color: calc.profit >= 0 ? "#8ed5ad" : "#ef9ca6" }}>{cad(calc.profit)}</div></div>
      <div className="stat-card"><div className="stat-top"><span>Net margin</span></div><div className="stat-value">{calc.margin.toFixed(1)}%</div></div>
      <div className="stat-card"><div className="stat-top"><span>ROI on total cost</span></div><div className="stat-value">{calc.roi.toFixed(1)}%</div></div>
      <div className="stat-card"><div className="stat-top"><span>Cash needed</span></div><div className="stat-value">{cad(calc.totalCash)}</div></div>
    </div>
    <div className="notice">
      <strong>Purchase assessment: {calc.decision}</strong>
      <p>{calc.decision === "Worth buying" ? "The entered assumptions show positive estimated profit, at least 5% net margin and a resale price no higher than the entered competitor price. Verify live stock, final checkout cost, authenticity, warranty, returns and resale permission before buying." : calc.decision === "Not worth buying" ? "At a 10% markup, the entered costs leave too little profit or the proposed price is above the competitor price. Do not buy on these assumptions." : "Enter a verified competitor resale price and confirm the retailer's current price and all selling costs before treating this as a buy decision."}</p>
    </div>
    <button type="button" className="button-primary" onClick={save} disabled={!query.trim() || num(sourcePrice) <= 0}>{saved ? "Saved to Supplier Business ✓" : "Save private opportunity"}</button>
  </article>;
}
