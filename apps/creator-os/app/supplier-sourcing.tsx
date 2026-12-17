"use client";

import { useMemo, useState } from "react";
import CommerceControlCenter from "./commerce-control-center";

type Saved = { id: string; title: string; detail: string; status: string; createdAt: string };
type Props = { records: Saved[]; addRecord: (module: string, title: string, detail: string) => void; removeRecord: (module: string, id: string) => void; updateStatus: (module: string, id: string, status: string) => void; isPrivate: boolean };
type Idea = { name: string; buyer: string; angle: string; caution: string };

const ideas: Idea[] = [
  { name: "Modular desk cable organizers", buyer: "Remote workers and small offices", angle: "Lightweight, compact, bundle-friendly accessory with low breakage risk.", caution: "Highly competitive; differentiate with fit, materials, cable capacity and bundle value." },
  { name: "Reusable pet-hair removal tools", buyer: "Pet owners and vehicle detailers", angle: "Demonstrable before/after use and potential repeat accessory sales.", caution: "Check durability, cleaning performance, material safety and customer reviews." },
  { name: "Travel packing organizers", buyer: "Frequent travellers and families", angle: "Bundle options, lightweight shipping and multiple sizes.", caution: "Seasonality and intense competition; test a niche audience and sample stitching." },
  { name: "Replacement filters and maintenance kits", buyer: "Owners of specific appliances or equipment", angle: "Repeat purchase potential when compatibility is exact.", caution: "Compatibility, certification, IP and product-liability checks are essential." },
  { name: "Small-business shipping supplies", buyer: "Marketplace sellers and local makers", angle: "B2B repeat orders and predictable replenishment needs.", caution: "Bulky products can erase margins; validate local delivery economics." },
  { name: "Non-electrical home organization accessories", buyer: "Renters, homeowners and dorm residents", angle: "Simple demonstrations and multi-item bundles.", caution: "Avoid generic commodity pricing; verify dimensions, materials and returns." }
];

const money = (n: number) => new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD", maximumFractionDigits: 2 }).format(Number.isFinite(n) ? n : 0);
const number = (value: string, fallback = 0) => { const parsed = Number(value); return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback; };

export default function SupplierSourcing({ records, addRecord, removeRecord, updateStatus, isPrivate }: Props) {
  const [product, setProduct] = useState("");
  const [supplier, setSupplier] = useState("");
  const [unitCost, setUnitCost] = useState("3");
  const [inbound, setInbound] = useState("1");
  const [duty, setDuty] = useState("0.5");
  const [packaging, setPackaging] = useState("0.5");
  const [sale, setSale] = useState("24.99");
  const [feeRate, setFeeRate] = useState("15");
  const [fulfil, setFulfil] = useState("4");
  const [ads, setAds] = useState("2");
  const [moq, setMoq] = useState("100");
  const [market, setMarket] = useState("");
  const [notes, setNotes] = useState("");
  const [aiIdeas, setAiIdeas] = useState<Idea[]>([]);
  const [loading, setLoading] = useState(false);
  const [aiError, setAiError] = useState("");
  const [filter, setFilter] = useState("All");
  const [saved, setSaved] = useState<string[]>([]);
  const [retailReference, setRetailReference] = useState("24.99");
  const [retailSource, setRetailSource] = useState("Manual retailer observation");
  const [marketplaceChannel, setMarketplaceChannel] = useState("Orchestrator Marketplace");
  const [listingDescription, setListingDescription] = useState("");
  const [listingCondition, setListingCondition] = useState("New");
  const [orderTitle, setOrderTitle] = useState("");
  const [orderDetail, setOrderDetail] = useState("");

  const costs = useMemo(() => {
    const landed = number(unitCost) + number(inbound) + number(duty) + number(packaging);
    const price = number(sale);
    const fee = Math.min(90, number(feeRate)) / 100;
    const variable = number(fulfil) + number(ads);
    const profit = price * (1 - fee) - landed - variable;
    const roi = landed > 0 ? profit / landed * 100 : 0;
    const breakEven = (landed + variable) / Math.max(0.01, 1 - fee);
    const target100xPrice = (landed * 101 + variable) / Math.max(0.01, 1 - fee);
    const quantity = Math.max(1, Math.floor(number(moq, 1)));
    return { landed, profit, roi, breakEven, target100xPrice, quantity, investment: landed * quantity, totalProfit: profit * quantity, fee };
  }, [unitCost, inbound, duty, packaging, sale, feeRate, fulfil, ads, moq]);

  const searchTerm = product.trim() || "product sourcing";
  const retailPrice = number(retailReference);
  const markupPrice = Math.round(retailPrice * 1.1 * 100) / 100;
  const markupNet = markupPrice * (1 - Math.min(90, number(feeRate)) / 100) - costs.landed - number(fulfil) - number(ads);
  const markupVerdict = markupNet > 0 ? "Potentially worth testing" : "Not worth buying at these costs";
  const retailerSearches = [
    { label: "Amazon Canada", url: "https://www.amazon.ca/s?k=" + encodeURIComponent(searchTerm) },
    { label: "Walmart Canada", url: "https://www.walmart.ca/search?q=" + encodeURIComponent(searchTerm) },
    { label: "Canadian Tire", url: "https://www.canadiantire.ca/en/search-results.html?q=" + encodeURIComponent(searchTerm) },
    { label: "Best Buy Canada", url: "https://www.bestbuy.ca/en-ca/search?search=" + encodeURIComponent(searchTerm) },
    { label: "Costco Canada", url: "https://www.costco.ca/CatalogSearch?keyword=" + encodeURIComponent(searchTerm) },
    { label: "Home Depot Canada", url: "https://www.homedepot.ca/search?q=" + encodeURIComponent(searchTerm) },
    { label: "Staples Canada", url: "https://www.staples.ca/search?query=" + encodeURIComponent(searchTerm) },
    { label: "IKEA Canada", url: "https://www.ikea.com/ca/en/search/?q=" + encodeURIComponent(searchTerm) },
    { label: "Indigo", url: "https://www.indigo.ca/en-ca/search?q=" + encodeURIComponent(searchTerm) },
    { label: "London Drugs", url: "https://www.londondrugs.com/search?q=" + encodeURIComponent(searchTerm) }
  ];
  const supplierLinks = [
    { label: "Alibaba", url: "https://www.alibaba.com/trade/search?SearchText=" + encodeURIComponent(searchTerm) },
    { label: "Global Sources", url: "https://www.globalsources.com/searchList?query=" + encodeURIComponent(searchTerm) },
    { label: "AliExpress", url: "https://www.aliexpress.com/w/wholesale-" + encodeURIComponent(searchTerm).replace(/%20/g, "-") + ".html" },
    { label: "Faire", url: "https://www.faire.com/search?q=" + encodeURIComponent(searchTerm) },
    { label: "1688", url: "https://s.1688.com/selloffer/offer_search.htm?keywords=" + encodeURIComponent(searchTerm) }
  ];

  async function generateIdeas() {
    setLoading(true); setAiError("");
    const prompt = "Suggest 5 product sourcing hypotheses for a small Canadian first-time seller with low starting capital. Prefer compact, lightweight, non-fragile, non-electrical, non-regulated, non-branded products with clear buyer problems and bundle or repeat-purchase potential. Avoid supplements, cosmetics, food, medical devices, batteries, counterfeit/IP-sensitive goods and safety-critical products. Return ONLY JSON array objects with name, buyer, angle, caution. Do not claim verified demand, supplier availability, prices, margins or guaranteed returns. Make each a hypothesis to validate with sample orders and competitor research.";
    try {
      const response = await fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: [{ role: "user", content: prompt }] }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "AI product research unavailable.");
      const raw = String(data.answer || "").replace(/^\u0060\u0060\u0060(?:json)?/i, "").replace(/\u0060\u0060\u0060$/i, "").trim();
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) throw new Error("AI returned an unexpected format.");
      setAiIdeas(parsed.filter((x) => x && typeof x.name === "string").slice(0, 5).map((x) => ({ name: x.name.slice(0, 100), buyer: String(x.buyer || "Target customer to validate").slice(0, 150), angle: String(x.angle || "Validate the product proposition.").slice(0, 240), caution: String(x.caution || "Validate demand and quality before buying.").slice(0, 240) })));
    } catch (error) { setAiError(error instanceof Error ? error.message : "AI product ideas unavailable."); }
    finally { setLoading(false); }
  }

  function useIdea(idea: Idea) {
    setProduct(idea.name);
    setMarket(idea.buyer + ". " + idea.angle);
    setNotes("Validation required: " + idea.caution);
  }
  function save() {
    if (!product.trim()) return;
    const title = product.trim() + (supplier.trim() ? " · " + supplier.trim() : "");
    const detail = "Supplier: " + (supplier.trim() || "Not yet verified") + " | Unit cost: " + money(number(unitCost)) + " | Inbound shipping/unit: " + money(number(inbound)) + " | Duties/tax allowance/unit: " + money(number(duty)) + " | Packaging/unit: " + money(number(packaging)) + " | Landed/unit: " + money(costs.landed) + " | Sale price assumption: " + money(number(sale)) + " | Fee rate: " + feeRate + "% | Fulfilment/unit: " + money(number(fulfil)) + " | Ads/unit: " + money(number(ads)) + " | Estimated net/unit: " + money(costs.profit) + " | Estimated ROI: " + costs.roi.toFixed(1) + "% | MOQ: " + costs.quantity + " | Initial inventory cash: " + money(costs.investment) + " | Market notes: " + market + " | Due diligence: " + notes;
    addRecord("supplier", title, detail);
    setSaved((prev) => [...prev, title]);
  }

  const suggestions = aiIdeas.length ? aiIdeas : ideas;
  const filtered = filter === "All" ? records : records.filter((item) => item.status === filter);

  if (!isPrivate) return <section className="module-page"><div className="notice"><strong>Private Supplier Business</strong><p>Sign in to your Orchestrator account to access sourcing assessments, retailer price research and saved supplier records. This workspace is restricted to the authenticated account.</p></div></section>;

  return <div style={{ display: "grid", gap: 16, marginTop: 16 }}>
    <div className="page-heading" style={{ marginBottom: 0 }}><div><div className="eyebrow">BUSINESS EMPIRE · SOURCING & COMMERCE</div><h2>Supplier Business</h2><p>Find product hypotheses, compare supplier quotes and model realistic unit economics before committing capital.</p></div></div>
    <div className="notice"><strong>100x is a scenario target, not a promise.</strong><p>No supplier, product or market can guarantee 100x profit. This workspace separates estimated margins from verified facts. AI ideas are hypotheses, supplier pages are search links, and all pricing, demand, shipping and duty inputs must be confirmed independently.</p></div>

    <CommerceControlCenter />

    <article className="surface" style={{ padding: 18, display: "grid", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}><div><div className="eyebrow">01 · PRODUCT OPPORTUNITY FINDER</div><h3 style={{ margin: "5px 0" }}>What could be worth sourcing?</h3><p className="page-subtitle">Generate low-capital product hypotheses. Validate real demand before placing an order.</p></div><button type="button" className="button-primary" onClick={() => void generateIdeas()} disabled={loading}>{loading ? "Researching ideas…" : "✦ Generate AI product ideas"}</button></div>
      {aiError && <p role="status" className="page-subtitle">{aiError} Showing the built-in idea list instead.</p>}
      <div className="settings-grid">{suggestions.map((idea) => <article key={idea.name} style={{ border: "1px solid var(--line)", borderRadius: 12, padding: 13, display: "grid", gap: 7 }}><strong>{idea.name}</strong><p style={{ margin: 0, fontSize: 12, color: "var(--muted)" }}>Buyer: {idea.buyer}</p><p style={{ margin: 0, fontSize: 12 }}>{idea.angle}</p><small style={{ color: "var(--muted)" }}>Risk to validate: {idea.caution}</small><button type="button" className="button-secondary" onClick={() => useIdea(idea)}>Model this product →</button></article>)}</div>
    </article>

    <article className="surface" style={{ padding: 18, display: "grid", gap: 12 }}>
      <div><div className="eyebrow">02 · SUPPLIER DISCOVERY</div><h3>Find and compare suppliers</h3><p className="page-subtitle">Search established supplier marketplaces. These are search pages, not verified supplier endorsements.</p></div>
      <div className="record-fields"><input value={product} onChange={(e) => setProduct(e.target.value)} placeholder="Product to source" aria-label="Product to source" /><input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Supplier / factory name (optional)" aria-label="Supplier name" /><button type="button" className="button-primary" onClick={() => { if (product.trim()) window.open(supplierLinks[0].url, "_blank", "noopener,noreferrer"); }}>Search suppliers ↗</button></div>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>{supplierLinks.map((link) => <a key={link.label} className="button-secondary" href={link.url} target="_blank" rel="noreferrer">{link.label} ↗</a>)}</div>
      <div className="notice"><strong>Supplier due diligence checklist</strong><p>Request a business registration and factory address, product specifications, sample, independent inspection, references, written Incoterms, production lead time, defect/returns terms and a pro-forma invoice. Verify certificates and import requirements with the relevant Canadian authorities. Never rely on marketplace badges alone.</p></div>
    </article>

    <article className="surface" style={{ padding: 18, display: "grid", gap: 12 }}>
      <div><div className="eyebrow">03 · LANDED COST & PROFIT CALCULATOR · CAD</div><h3>Will this product actually make money?</h3><p className="page-subtitle">Enter supplier quotes and your expected selling costs. Estimates are per unit unless stated.</p></div>
      <div className="settings-grid">
        <label>Product<input value={product} onChange={(e) => setProduct(e.target.value)} placeholder="Product name" style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Supplier<input value={supplier} onChange={(e) => setSupplier(e.target.value)} placeholder="Factory / wholesaler" style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Unit purchase cost (CAD)<input type="number" min="0" step="0.01" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Inbound shipping per unit (CAD)<input type="number" min="0" step="0.01" value={inbound} onChange={(e) => setInbound(e.target.value)} style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Duties / tax allowance per unit (CAD)<input type="number" min="0" step="0.01" value={duty} onChange={(e) => setDuty(e.target.value)} style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Packaging per unit (CAD)<input type="number" min="0" step="0.01" value={packaging} onChange={(e) => setPackaging(e.target.value)} style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Expected selling price (CAD)<input type="number" min="0" step="0.01" value={sale} onChange={(e) => setSale(e.target.value)} style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Marketplace + payment fees (%)<input type="number" min="0" max="90" step="0.1" value={feeRate} onChange={(e) => setFeeRate(e.target.value)} style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Fulfilment / delivery per unit (CAD)<input type="number" min="0" step="0.01" value={fulfil} onChange={(e) => setFulfil(e.target.value)} style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Advertising cost per sale (CAD)<input type="number" min="0" step="0.01" value={ads} onChange={(e) => setAds(e.target.value)} style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Minimum order quantity<input type="number" min="1" step="1" value={moq} onChange={(e) => setMoq(e.target.value)} style={{ width: "100%", marginTop: 5 }} /></label>
      </div>
      <div className="settings-grid">
        <div className="stat-card"><div className="stat-top"><span>Landed cost / unit</span></div><div className="stat-value">{money(costs.landed)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Estimated net profit / unit</span></div><div className="stat-value" style={{ color: costs.profit >= 0 ? "#8ed5ad" : "#ef9ca6" }}>{money(costs.profit)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Estimated ROI on landed cost</span></div><div className="stat-value">{costs.roi.toFixed(1)}%</div></div>
        <div className="stat-card"><div className="stat-top"><span>Break-even sale price</span></div><div className="stat-value">{money(costs.breakEven)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Inventory cash at MOQ</span></div><div className="stat-value">{money(costs.investment)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Profit if MOQ all sells</span></div><div className="stat-value">{money(costs.totalProfit)}</div></div>
      </div>
      <div className="notice"><strong>What a true 100x profit target would require</strong><p>At these cost assumptions, the sale price would need to be approximately <b>{money(costs.target100xPrice)}</b> per unit to produce net profit equal to 100 times the landed unit cost, before any omitted overhead, returns, income tax, financing, storage, compliance or unsold stock. This is a mathematical stress-test, not a realistic forecast or recommendation. A high ROI estimate is meaningless without verified demand and sell-through.</p></div>
      <label>Market demand evidence / competitor pricing<textarea value={market} onChange={(e) => setMarket(e.target.value)} rows={3} placeholder="Add links, observed competitor prices, search interest, customer interviews or sales evidence." style={{ width: "100%", marginTop: 5 }} /></label>
      <label>Supplier quote, sample results and risks<textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} placeholder="Add quote date, currency, Incoterms, MOQ, sample inspection, certifications, defects, lead time and refund terms." style={{ width: "100%", marginTop: 5 }} /></label>
      <button type="button" className="button-primary" disabled={!product.trim()} onClick={save}>Save sourcing model to Supplier Business</button>
    </article>


    <article className="surface" style={{ padding: 18, display: "grid", gap: 12 }}>
      <div><div className="eyebrow">04 · CANADIAN RETAIL PRICE SCAN</div><h3>Compare major Canadian retailers</h3><p className="page-subtitle">Open retailer searches, record a verified comparable price and calculate the requested 10% markup. These are search links, not retailer API connections or live price feeds.</p></div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{retailerSearches.map((item) => <a key={item.label} href={item.url} target="_blank" rel="noreferrer" className="button-secondary">{item.label} ↗</a>)}</div>
      <div className="settings-grid">
        <label>Observed comparable retail price (CAD)<input type="number" min="0" step="0.01" value={retailReference} onChange={(e) => setRetailReference(e.target.value)} style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Price source / product match<input value={retailSource} onChange={(e) => setRetailSource(e.target.value)} placeholder="Retailer, URL, SKU and date checked" style={{ width: "100%", marginTop: 5 }} /></label>
      </div>
      <div className="settings-grid">
        <div className="stat-card"><div className="stat-top"><span>Reference retail price</span></div><div className="stat-value">{money(retailPrice)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Suggested price (+10%)</span></div><div className="stat-value">{money(markupPrice)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Estimated net/unit at markup</span></div><div className="stat-value" style={{ color: markupNet >= 0 ? "#8ed5ad" : "#ef9ca6" }}>{money(markupNet)}</div></div>
        <div className="stat-card"><div className="stat-top"><span>Buy decision</span></div><div className="stat-value" style={{ fontSize: 18 }}>{markupVerdict}</div></div>
      </div>
      <p className="page-subtitle">The calculation uses your current landed-cost, marketplace-fee, fulfilment and advertising assumptions. A 10% markup over another retailer's price is not automatically competitive or profitable. Match exact model, condition, shipping, taxes and stock status before relying on the comparison.</p>
    </article>
    <article className="surface" style={{ padding: 18, display: "grid", gap: 12 }}>
      <div><div className="eyebrow">05 · ORCHESTRATOR MARKETPLACE</div><h3>Create a private listing draft</h3><p className="page-subtitle">Prepare a catalogue listing for your own workspace. Public marketplace publishing, checkout, payment capture and retailer dropshipping are not activated by this draft tool.</p></div>
      <div className="settings-grid">
        <label>Sales channel<select value={marketplaceChannel} onChange={(e) => setMarketplaceChannel(e.target.value)} style={{ width: "100%", marginTop: 5 }}><option>Orchestrator Marketplace</option><option>Direct buyer / invoice</option><option>Third-party marketplace draft</option><option>Wholesale / B2B buyer</option></select></label>
        <label>Listing condition<select value={listingCondition} onChange={(e) => setListingCondition(e.target.value)} style={{ width: "100%", marginTop: 5 }}><option>New</option><option>Used</option><option>Refurbished</option><option>Made to order</option></select></label>
      </div>
      <label>Buyer-facing description<textarea value={listingDescription} onChange={(e) => setListingDescription(e.target.value)} rows={3} placeholder="Describe the item accurately, include dimensions, materials, compatibility, what's included, shipping and return terms." style={{ width: "100%", marginTop: 5 }} /></label>
      <button type="button" className="button-primary" disabled={!product.trim()} onClick={() => addRecord("supplier", "MARKETPLACE DRAFT · " + product.trim(), "Channel: " + marketplaceChannel + " | Condition: " + listingCondition + " | Listing price CAD: " + money(markupPrice) + " | Pricing rule: 10% above observed reference price | Reference: " + retailSource + " at " + money(retailPrice) + " | Estimated net/unit: " + money(markupNet) + " | Description: " + listingDescription + " | Status: Draft only; not published, no checkout or payment integration.")}>Save private marketplace listing draft</button>
    </article>
    <article className="surface" style={{ padding: 18, display: "grid", gap: 12 }}>
      <div><div className="eyebrow">06 · BUYER & ORDER PIPELINE</div><h3>Track direct and third-party orders</h3><p className="page-subtitle">Create an internal order record after a buyer places an order through an approved channel. This does not charge a buyer or notify a supplier.</p></div>
      <div className="settings-grid">
        <label>Buyer / order reference<input value={orderTitle} onChange={(e) => setOrderTitle(e.target.value)} placeholder="Buyer name or order ID" style={{ width: "100%", marginTop: 5 }} /></label>
        <label>Order details<input value={orderDetail} onChange={(e) => setOrderDetail(e.target.value)} placeholder="Product, quantity, channel, amount, delivery details" style={{ width: "100%", marginTop: 5 }} /></label>
      </div>
      <button type="button" className="button-primary" disabled={!orderTitle.trim()} onClick={() => { addRecord("supplier", "ORDER · " + orderTitle.trim(), "Order details: " + orderDetail + " | Fulfilment status: Awaiting review | Payment status: Not verified | External actions: none."); setOrderTitle(""); setOrderDetail(""); }}>Save order for fulfilment review</button>
      <p className="page-subtitle">Payment verification, shipping labels, inventory reservation, refunds and buyer notifications need authenticated provider integrations.</p>
    </article>

    <article className="surface" style={{ padding: 18, display: "grid", gap: 10 }}>
      <div><div className="eyebrow">05 · SAVED SOURCING PIPELINE</div><h3>Product opportunities & supplier quotes</h3><p className="page-subtitle">{records.length} saved sourcing record{records.length === 1 ? "" : "s"} · update status as you validate each opportunity.</p></div>
      <select aria-label="Filter sourcing records" value={filter} onChange={(e) => setFilter(e.target.value)} style={{ maxWidth: 220 }}><option>All</option>{Array.from(new Set(records.map((item) => item.status))).map((status) => <option key={status}>{status}</option>)}</select>
      {filtered.length ? filtered.map((item) => <div className="record-row" key={item.id}><div className="record-main"><strong>{item.title}</strong><p>{item.detail}</p><small>{item.createdAt}</small></div><select aria-label={"Sourcing status for " + item.title} value={item.status} onChange={(event) => updateStatus("supplier", item.id, event.target.value)}>{["Researching","Sample ordered","Validated","Ready to launch","Order received","Payment verified","Picking / packing","Shipped","Delivered","Refund requested","Refunded","Rejected","Archived"].map((status) => <option key={status}>{status}</option>)}</select><button className="delete-record" type="button" onClick={() => removeRecord("supplier", item.id)}>Delete</button></div>) : <p className="page-subtitle">No sourcing opportunities saved yet.</p>}
    </article>
    <div className="notice"><strong>Recommended purchasing sequence</strong><p>1. Define the buyer and problem. 2. Compare at least three independent suppliers. 3. Order a sample. 4. Confirm landed costs, import rules and product liability. 5. Test demand with a small batch or preorders where lawful. 6. Reorder only after real sell-through and net margin are measured.</p></div>
  </div>;
}
