"use client";

import IntegrationTools from "./integration-tools";

const connections=[
 {name:"Wealthsimple + moomoo",group:"Brokerage",detail:"Secure SnapTrade read-only connection for account balances and holdings.",state:"Authorize account",tone:"attention"},
 {name:"ValuEdge",group:"Market intelligence",detail:"Separate OAuth resources for TSX / US market data and backtesting tools.",state:"Authorize resources",tone:"attention"},
 {name:"Apollo",group:"CRM & prospecting",detail:"Server-side prospect search and deliberate manual lead saving.",state:"Run live search",tone:"attention"},
 {name:"Supabase",group:"Identity & cloud",detail:"Sign-in, user-scoped records and encrypted provider connection storage.",state:"Sign in to verify",tone:"neutral"},
 {name:"Vercel",group:"Application backend",detail:"Production Next.js runtime and authenticated server routes.",state:"Production runtime",tone:"good"},
 {name:"vidIQ",group:"Creator channels",detail:"YouTube, Instagram and TikTok permissions are held in vidIQ; not website OAuth.",state:"External connection",tone:"neutral"},
 {name:"Stripe",group:"Billing audit",detail:"Legacy billing verification only. Orchestrator remains free; paid checkout and Tax are off.",state:"Read-only tools",tone:"neutral"},
 {name:"OpusClip",group:"Video production",detail:"Manual workflow only while the connected Free plan has no MCP/API access.",state:"Manual workflow",tone:"neutral"},
 {name:"Airbnb + Turo",group:"Operations",detail:"Local operational trackers; no direct provider API or live reservation sync.",state:"Manual trackers",tone:"neutral"},
 {name:"Public research APIs",group:"Research data",detail:"Creator and business research sources with caching and provider rate limits.",state:"Public endpoints",tone:"good"},
];

export default function IntegrationsWorkspace({getAccessToken}:{getAccessToken:()=>Promise<string|null>}) {
 return <section className="module-page integrations-workspace">
  <div className="integrations-hero">
   <div><div className="eyebrow">SYSTEM · PROVIDER CONTROL CENTRE</div><h1>Connections & integrations</h1><p>One control centre for brokerage, market intelligence, CRM, cloud storage and creator tools. Provider access is shown separately from code availability—nothing is labelled connected until the signed-in account can verify it.</p></div>
   <div className="integrations-hero-mark"><span>O</span><small>CONTROL<br/>PLANE</small></div>
  </div>
  <div className="integration-metrics">
   <div><span>Core providers</span><strong>10</strong><small>Tracked in one place</small></div>
   <div><span>Account authorization</span><strong>Required</strong><small>Per user and provider</small></div>
   <div><span>Order execution</span><strong>Off</strong><small>Read-only brokerage design</small></div>
   <div><span>Billing</span><strong>Free</strong><small>No paid checkout or Tax</small></div>
  </div>
  <div className="integration-section-heading"><div><div className="eyebrow">PROVIDER DIRECTORY</div><h2>Connection overview</h2><p>These are honest setup states, not simulated green health checks.</p></div></div>
  <div className="integration-modern-grid">{connections.map(item=><article className="integration-modern-card" key={item.name}>
   <div className="integration-modern-top"><span className="integration-category">{item.group}</span><span className={"integration-state "+item.tone}>{item.state}</span></div>
   <h3>{item.name}</h3><p>{item.detail}</p>
  </article>)}</div>
  <div className="integration-section-heading tools-heading"><div><div className="eyebrow">LIVE CONTROLS</div><h2>Authorize, test and sync</h2><p>Actions below call the Vercel backend using your signed-in account.</p></div></div>
  <IntegrationTools getAccessToken={getAccessToken}/>
  <div className="integration-security-note"><strong>Security boundaries</strong><p>Brokerage data is read-only. ValuEdge is used for research and backtesting, not order placement. Apollo saves only prospects you explicitly select. Provider secrets and OAuth tokens stay server-side. Never paste credentials into workspace notes.</p></div>
 </section>;
}
