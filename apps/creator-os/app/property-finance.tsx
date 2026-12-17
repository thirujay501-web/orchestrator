"use client";

import {useMemo,useState} from "react";

type RecordItem={id:string;title:string;detail:string;status:string};
export default function PropertyFinanceDesk({records,addRecord,removeRecord}:{records:RecordItem[];addRecord:(module:string,title:string,detail:string)=>void;removeRecord:(module:string,id:string)=>void}) {
 const [label,setLabel]=useState("");
 const [price,setPrice]=useState("650000");
 const [down,setDown]=useState("130000");
 const [rate,setRate]=useState("4.5");
 const [years,setYears]=useState("25");
 const [rent,setRent]=useState("3200");
 const [tax,setTax]=useState("350");
 const [insurance,setInsurance]=useState("150");
 const [maintenance,setMaintenance]=useState("250");
 const [condo,setCondo]=useState("0");
 const result=useMemo(()=>{
  const p=Math.max(0,Number(price)||0),d=Math.min(p,Math.max(0,Number(down)||0)),principal=Math.max(0,p-d);
  const r=Math.max(0,Number(rate)||0)/1200,n=Math.max(1,Math.round((Number(years)||1)*12));
  const payment=r===0?principal/n:principal*r/(1-Math.pow(1+r,-n));
  const expenses=(Number(tax)||0)+(Number(insurance)||0)+(Number(maintenance)||0)+(Number(condo)||0);
  const monthlyRent=Math.max(0,Number(rent)||0);
  const cashFlow=monthlyRent-payment-expenses;
  const noi=(monthlyRent-expenses)*12;
  return {principal,payment,totalInterest:payment*n-principal,expenses,cashFlow,capRate:p>0?noi/p*100:0,ltv:p>0?principal/p*100:0,noi};
 },[price,down,rate,years,rent,tax,insurance,maintenance,condo]);
 const money=(v:number)=>new Intl.NumberFormat("en-CA",{style:"currency",currency:"CAD",maximumFractionDigits:0}).format(v);
 function save(){const title=label.trim()||"Property scenario";const detail="Mortgage Empire scenario (CAD): purchase price "+money(Number(price)||0)+", down payment "+money(Number(down)||0)+", mortgage principal "+money(result.principal)+", annual rate "+rate+"%, amortization "+years+" years, estimated monthly payment "+money(result.payment)+", monthly rent "+money(Number(rent)||0)+", other monthly costs "+money(result.expenses)+", modeled monthly cash flow "+money(result.cashFlow)+", cap rate "+result.capRate.toFixed(2)+"%, loan-to-value "+result.ltv.toFixed(1)+"%. Planning estimate only; no financing application, payment or property action executed.";addRecord("property",title,detail);}
 return <section className="module-page property-finance">
  <div className="property-hero"><div><div className="eyebrow">MORTGAGE EMPIRE · PROPERTY FINANCE</div><h1>Property Empire</h1><p>Mortgage calculator, rental cash-flow analysis and property scenario tracking, consolidated into Orchestrator.</p></div><div className="property-hero-stat"><strong>{money(result.payment)}</strong><span>Estimated monthly mortgage</span></div></div>
  <div className="property-input-grid">
   <label>Property label<input value={label} onChange={e=>setLabel(e.target.value)} placeholder="e.g. Rental scenario"/></label>
   <label>Purchase price (CAD)<input type="number" min="0" value={price} onChange={e=>setPrice(e.target.value)}/></label>
   <label>Down payment (CAD)<input type="number" min="0" value={down} onChange={e=>setDown(e.target.value)}/></label>
   <label>Annual interest rate (%)<input type="number" min="0" step="0.01" value={rate} onChange={e=>setRate(e.target.value)}/></label>
   <label>Amortization (years)<input type="number" min="1" max="40" value={years} onChange={e=>setYears(e.target.value)}/></label>
   <label>Monthly rental income (CAD)<input type="number" min="0" value={rent} onChange={e=>setRent(e.target.value)}/></label>
   <label>Property tax / month (CAD)<input type="number" min="0" value={tax} onChange={e=>setTax(e.target.value)}/></label>
   <label>Insurance / month (CAD)<input type="number" min="0" value={insurance} onChange={e=>setInsurance(e.target.value)}/></label>
   <label>Maintenance / month (CAD)<input type="number" min="0" value={maintenance} onChange={e=>setMaintenance(e.target.value)}/></label>
   <label>Condo / other fees (CAD)<input type="number" min="0" value={condo} onChange={e=>setCondo(e.target.value)}/></label>
  </div>
  <div className="property-metrics">
   <div><span>Mortgage principal</span><strong>{money(result.principal)}</strong></div>
   <div><span>Monthly payment</span><strong>{money(result.payment)}</strong></div>
   <div><span>Modeled monthly cash flow</span><strong className={result.cashFlow>=0?"positive":"negative"}>{money(result.cashFlow)}</strong></div>
   <div><span>Annual cap rate</span><strong>{result.capRate.toFixed(2)}%</strong></div>
   <div><span>Loan-to-value</span><strong>{result.ltv.toFixed(1)}%</strong></div>
   <div><span>Total interest over amortization</span><strong>{money(result.totalInterest)}</strong></div>
  </div>
  <div className="property-actions"><p>Estimates exclude closing costs, vacancy, income tax, rate changes and lender-specific qualification rules. Not a mortgage approval or investment recommendation.</p><button className="button-primary" type="button" onClick={save}>Save property scenario</button></div>
  <section className="surface property-saved" style={{padding:18}}><div className="section-head"><div><h3>Saved property scenarios</h3><p>Synced through your Orchestrator workspace when cloud sign-in is active.</p></div><strong>{records.length}</strong></div>
   {records.length===0?<p className="page-subtitle">No property scenarios saved yet.</p>:<div className="property-records">{records.map(item=><article key={item.id}><div><strong>{item.title}</strong><small>{item.status}</small><p>{item.detail}</p></div><button type="button" className="button-secondary" onClick={()=>removeRecord("property",item.id)}>Delete</button></article>)}</div>}
  </section>
 </section>;
}
