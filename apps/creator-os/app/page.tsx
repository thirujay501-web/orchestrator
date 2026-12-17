"use client";

import { useEffect, useMemo, useState } from "react";
import AiAssistant from "./ai-assistant";
import CreatorGrowthEngine from "./creator-growth-engine";
import BusinessIntelligence from "./business-intelligence";
import DecisionGuides from "./decision-guides";
import StockResearch from "./stock-research";
import HREssayStudio from "./hr-studio";
import BusinessJourney from "./business-journey";
import MarketResearch from "./market-research";
import WorkflowRail from "./workflow-rail";
import AppSuggestions from "./app-suggestions";
import SupplierSourcing from "./supplier-sourcing";
import StripeBilling from "./stripe-billing";
import StudioV2 from "./studio-v2";
import { useCloudSync, type RecordItem, type Store } from "./cloud-sync";
import { GAME_CATALOG } from "./game-platform/catalog";

const modules = [
  { id: "overview", name: "Overview", icon: "⌂", group: "WORKSPACE", desc: "Your unified command centre" },
  { id: "rpg", name: "RPG Game Studio", icon: "⚔", group: "WORKSPACE", desc: "Build and play the Shattered Vale 3D RPG" },
  { id: "guides", name: "Guides & Intelligence", icon: "▤", group: "WORKSPACE", desc: "Side-by-side comparisons and decision support" },
  { id: "supplier", name: "Supplier Business", icon: "▣", group: "BUSINESS", desc: "Product sourcing, supplier comparison and profit modelling" },
  { id: "market", name: "Market Research Lab", icon: "⌕", group: "WORKSPACE", desc: "Demand, competitors, trends and opportunity validation" },
  { id: "creator", name: "Creator OS", icon: "◈", group: "WORKSPACE", desc: "Content, sponsorships and creator growth" },
  { id: "video", name: "Video Studio", icon: "▶", group: "WORKSPACE", desc: "Video ideas, clips and production queue" },
  { id: "social", name: "Social Manager", icon: "◎", group: "WORKSPACE", desc: "Plan and draft social posts" },
  { id: "business", name: "Business Empire", icon: "▦", group: "BUSINESS", desc: "Leads, customers and operations" },
  { id: "wealth", name: "Wealth Empire", icon: "↗", group: "BUSINESS", desc: "Portfolio watchlist and research notes" },
  { id: "hr", name: "HR Essay Studio", icon: "✎", group: "WORKSPACE", desc: "Essay writing, research and citations" },
  { id: "property", name: "Property Empire", icon: "⌂", group: "BUSINESS", desc: "Properties, tenants and rent tracking" },
  { id: "airbnb", name: "Airbnb Host OS", icon: "⌂", group: "BUSINESS", desc: "Listings, guest stays and hosting tasks" },
  { id: "turo", name: "Turo Fleet", icon: "▣", group: "BUSINESS", desc: "Vehicles, trips and fleet operations" },
  { id: "factory", name: "AI App Factory", icon: "✳", group: "AUTOMATION", desc: "Plan and track app projects" },
  { id: "automations", name: "Automations", icon: "⟳", group: "AUTOMATION", desc: "Workflow checklist and runbook" },
  { id: "studio", name: "Orchestrator Studio v2", icon: "✧", group: "AUTOMATION", desc: "Specialist agents, sequential pipelines and execution audit" },
  { id: "ai", name: "AI Assistant", icon: "✦", group: "AUTOMATION", desc: "Free-model business copilot" },
  { id: "integrations", name: "Integrations", icon: "⌘", group: "SYSTEM", desc: "Connected services and setup status" },
  { id: "settings", name: "Settings", icon: "⚙", group: "SYSTEM", desc: "Workspace and data preferences" },
];

const fieldHints: Record<string, { title: string; detail: string; status: string; action: string }> = {
  creator: { title: "Content idea", detail: "Platform, format, topic or brief", status: "Idea", action: "Add content" },
  video: { title: "Video / clip", detail: "Source video, hook or editing notes", status: "Queued", action: "Add to queue" },
  social: { title: "Social post", detail: "Caption, platform and publishing notes", status: "Draft", action: "Save draft" },
  supplier: { title: "Product / supplier opportunity", detail: "Product, supplier, unit cost and sourcing notes", status: "Researching", action: "Save sourcing opportunity" },
  business: { title: "Lead / customer", detail: "Company, contact and next step", status: "New lead", action: "Add record" },
  wealth: { title: "Ticker / research item", detail: "Symbol, asset class or research note", status: "Watchlist", action: "Add to watchlist" },
  hr: { title: "HR essay / research", detail: "Assignment, source or writing note", status: "Draft", action: "Add HR record" },
  property: { title: "Property / tenant", detail: "Address nickname, tenant or rent note", status: "Tracking", action: "Add property" },
  airbnb: { title: "Listing / reservation", detail: "Listing nickname, guest stay or turnover task", status: "Upcoming", action: "Add hosting record" },
  turo: { title: "Vehicle / trip", detail: "Vehicle nickname, trip or maintenance task", status: "Available", action: "Add fleet record" },
  factory: { title: "App project", detail: "App name, feature or build milestone", status: "Planning", action: "Add project" },
  automations: { title: "Workflow", detail: "Trigger, steps and what it should accomplish", status: "Planned", action: "Add workflow" },
};

const initialStore: Store = Object.fromEntries(Object.keys(fieldHints).map((key) => [key, []]));

function ModulePanel({ active, records, addRecord, removeRecord, updateStatus, onNavigate, isAuthenticated }: {
  active: string; records: Store; isAuthenticated: boolean;
  addRecord: (module: string, title: string, detail: string) => void;
  removeRecord: (module: string, id: string) => void;
  updateStatus: (module: string, id: string, status: string) => void;
  onNavigate: (id: string) => void;
}) {
  const module = modules.find((item) => item.id === active) ?? modules[0];
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [filter, setFilter] = useState("All");
  useEffect(() => { setTitle(""); setDetail(""); setFilter("All"); }, [active]);
  if (active === "rpg") return <section className="module-page">
    <div className="page-heading"><div><div className="eyebrow">GAME STUDIO · REUSABLE GAME PLATFORM</div><h1>The Shattered Vale</h1><p>Third-person 3D fantasy RPG with authenticated multiplayer, AI dialogue and cloud-backed character progression.</p></div><span className="status ready">{GAME_CATALOG.length} game in catalog</span></div>
    <div className="module-hero surface"><div className="module-icon">⚔</div><div><h2>Enter the open world</h2><p>Explore the village, meet Elder Rowan, defeat the Vale Stalker, collect its fang and earn experience. Signed-in players get private multiplayer rooms and cross-device character saves; local saves remain available as a fallback.</p><a className="button-primary" href={GAME_CATALOG[0].route} style={{display:"inline-flex",marginTop:12,textDecoration:"none"}}>Launch The Shattered Vale ↗</a></div></div>
    <div className="settings-grid"><article className="surface"><h3>3D world</h3><p>Procedural terrain, village, forest, mountains, third-person movement and mobile touch controls.</p><span className="status ready">Playable</span></article><article className="surface"><h3>AI characters</h3><p>Gemini-powered Elder Rowan dialogue with scripted fallback and request limits.</p><span className="status ready">Integrated</span></article><article className="surface"><h3>Multiplayer</h3><p>Authenticated private Supabase Realtime room, player presence and position broadcasts.</p><span className="status ready">Integrated</span></article><article className="surface"><h3>Persistent progression</h3><p>RLS-protected cloud character, quest and inventory records with local backup and autosave.</p><span className="status ready">Integrated</span></article></div>
    <div className="notice"><strong>Reusable platform foundation</strong><p>Game Studio separates world routes, AI NPC services, player persistence and realtime networking so additional game worlds can reuse the same account and service layers. Production-grade authoritative combat, matchmaking, realistic asset packs and payments remain future milestones.</p></div>
  </section>;
  if (active === "studio") return <StudioV2 />;
  if (active === "ai") return <section className="module-page"><AiAssistant /></section>;
  if (active === "supplier") return <section className="module-page"><SupplierSourcing records={records.supplier ?? []} addRecord={addRecord} removeRecord={removeRecord} updateStatus={updateStatus} isPrivate={isAuthenticated} /></section>;
  if (active === "guides") return <DecisionGuides />;
  if (active === "market") return <><AppSuggestions active="market" records={records} onApply={(target, title, detail) => { addRecord(target, title, detail); onNavigate(target); }} /><MarketResearch records={records.business ?? []} addRecord={addRecord} removeRecord={removeRecord} /></>;
  if (active === "wealth") return <section className="module-page"><AppSuggestions active="wealth" records={records} onApply={(target, title, detail) => { addRecord(target, title, detail); onNavigate(target); }} /><StockResearch records={records.wealth ?? []} addRecord={addRecord} removeRecord={removeRecord} /></section>;
  if (active === "hr") return <><AppSuggestions active="hr" records={records} onApply={(target, title, detail) => { addRecord(target, title, detail); onNavigate(target); }} /><HREssayStudio records={records.hr ?? []} addRecord={addRecord} removeRecord={removeRecord} /></>;
  if (active === "integrations") return <section className="module-page">
    <div className="page-heading"><div><div className="eyebrow">SYSTEM</div><h1>Integrations</h1><p>Account connections in ChatGPT are separate from connections inside this website.</p></div></div>
    <div className="integration-grid">
      {[
        ["YouTube / vidIQ","HyperPwr (@pwrfulgg) is actively connected. vidIQ confirms owner access and publishing permission for the connected channel. The 616-subscriber / 419-video figures are the last supplied channel snapshot, not a live website feed.","Active in vidIQ · publish permission confirmed · website OAuth separate"],
        ["Instagram / vidIQ","PowerfulGamer30 is actively connected. Granted vidIQ scopes include business profile access, content publishing and insights. Website-side Meta OAuth is not configured.","Active in vidIQ · publishing + insights permission · website OAuth separate"],
        ["TikTok / vidIQ","PowerfulGamer30 is actively connected. Granted vidIQ scopes include video listing, upload and publishing. Website-side TikTok OAuth is not configured.","Active in vidIQ · upload + publish permission · website OAuth separate"],
        ["Brokerage / ValuEdge","ValuEdge reports zero active brokerage connections and zero synchronized accounts. Its current free signup trial allows supported-broker checks; brokerage sync requires a paid ValuEdge plan. No upgrade was made.","Not connected · free tier does not include sync"],
        ["OpusClip","The connected OpusClip organization is on the Free plan and explicitly reports that MCP / API access is unavailable. Manual use remains possible in OpusClip itself.","Free plan · API unavailable"],
        ["Vercel AI Gateway","Gemini 2.5 Flash Lite is the active model. No automatic fallback is configured. The project spend cap is $5; usage remains metered within that cap.","Active · metered · $5 project cap"],
        ["Neon PostgreSQL / Cloudflare Worker","Neon is configured in the shared backend architecture. The Worker health route is designed to run a real database SELECT 1 check, but its deployed version, secret binding and frontend use still need live verification.","Backend configured · Worker verification pending"],
        ["Supabase Database / Auth","Supabase remains the current app sign-in and cloud-records provider. Email-link authentication is required to sync each user's private workspace. Existing data is being preserved during backend work.","Database configured · sign-in required"],
        ["Airbnb","Airbnb Host OS supports manual listing, reservation and turnover tracking. No Airbnb API connection or guest-data sync is active.","Tracker only · API not connected"],
        ["Turo","Turo Fleet supports manual vehicle, trip and maintenance tracking. No Turo API connection or trip-data sync is active.","Tracker only · API not connected"],
        ["Cloudflare R2","The storage bucket exists, but the app's R2 credentials, upload endpoint and access policies have not been verified. Do not upload private files until those are configured.","Bucket exists · app binding pending"],
        ["Free Creator Research APIs","Creator Growth Engine queries Hacker News Algolia, GDELT global news, Wikipedia search and Google Trends Canada public feed. Gemini can turn the collected signals into a draft content plan through the existing Gateway route.","Available · free public APIs · rate limits apply"],
        ["Free Business Intelligence APIs","Business Empire can query Open-Meteo weather, Frankfurter reference FX, Nager.Date Canadian holidays and public GitHub repository metadata. No API keys or subscriptions are required for these public endpoints.","Available · free public APIs · cached · rate limits apply"],
      ].map(([name,desc,status]) => <article className="integration-card" key={name}><div className="integration-mark">{name.slice(0,1)}</div><div className="integration-copy"><h3>{name}</h3><p>{desc}</p></div><span className={`status ${status.startsWith("Active") ? "ready" : "pending"}`}>{status}</span></article>)}
    </div>
    <div className="notice"><strong>Security and billing</strong><p>Social publishing permissions are confirmed inside vidIQ, not inside this website. Website OAuth tokens must be stored server-side before app-side publishing or analytics can run. No brokerage upgrade, OpusClip upgrade, paid service, or external publishing action has been authorized. Keep provider secrets out of browser code and workspace notes.</p></div>
  </section>;
  if (active === "settings") return <section className="module-page"><div className="eyebrow">SYSTEM</div><h1>Settings</h1><p className="page-subtitle">Orchestrator Personal Workspace · Free-first configuration.</p><StripeBilling /><div className="settings-grid"><article className="surface"><h3>Workspace storage</h3><p>Records are saved locally and synced to the cloud after sign-in.</p><span className="status pending">Local backup enabled</span></article><article className="surface"><h3>Backend</h3><p>Supabase database is provisioned. Sign in from the dashboard header to connect this browser.</p><span className="status pending">Sign-in required</span></article><article className="surface"><h3>Plan</h3><p>Vercel Hobby and free-tier services only. No paid upgrade was purchased.</p><span className="status ready">Free-first</span></article><article className="surface"><h3>Data safety</h3><p>Do not enter passwords, API keys, banking credentials or sensitive personal information into local notes.</p><span className="status ready">Browser-only</span></article></div></section>;
  if (active === "overview") return null;
  const hint = fieldHints[active];
  const items = records[active] ?? [];
  const statuses = ["All", ...Array.from(new Set(items.map((item) => item.status)))];
  const visible = filter === "All" ? items : items.filter((item) => item.status === filter);
  return <section className="module-page">
    <div className="page-heading"><div><div className="eyebrow">{module.group}</div><h1>{module.name}</h1><p>{module.desc}</p></div><span className="status ready">Workspace active</span></div>
    <div className="module-hero surface"><div className="module-icon">{module.icon}</div><div><h2>{module.name} workspace</h2><p>Add and manage your own records below. Changes save in this browser and sync after sign-in. External account data is not imported until its provider is properly connected.</p></div></div>
    {active === "creator" && <CreatorGrowthEngine />}
    {active === "business" && <BusinessIntelligence />}
    <AppSuggestions active={active} records={records} onApply={(target, title, detail) => { addRecord(target, title, detail); onNavigate(target); }} />
    <form className="record-form surface" onSubmit={(event) => { event.preventDefault(); if (title.trim()) { addRecord(active, title.trim(), detail.trim()); setTitle(""); setDetail(""); } }}>
      <h3>{hint.action}</h3><div className="record-fields"><input aria-label={hint.title} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={hint.title} required /><input aria-label={hint.detail} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={hint.detail} /><button className="button-primary" type="submit">{hint.action}</button></div>
    </form>
    <div className="records-heading"><div><h2>Workspace records</h2><p>{items.length} saved item{items.length === 1 ? "" : "s"} · Local backup / cloud sync</p></div><select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter records">{statuses.map((s) => <option key={s}>{s}</option>)}</select></div>
    {visible.length ? <div className="record-list">{visible.map((item) => <article className="record-row surface" key={item.id}><div className="record-main"><strong>{item.title}</strong><p>{item.detail || "No extra details"}</p><small>Added {item.createdAt}</small></div><select aria-label={"Status for " + item.title} value={item.status} onChange={(e) => updateStatus(active, item.id, e.target.value)}>{[hint.status,"In progress","Waiting","Done","Archived"].map((s) => <option key={s}>{s}</option>)}</select><button className="delete-record" onClick={() => removeRecord(active,item.id)} type="button" aria-label={"Delete " + item.title}>Delete</button></article>)}</div> : <div className="empty-state surface"><div className="module-icon">{module.icon}</div><strong>No records yet</strong><p>Add your first item above to start using this workspace.</p></div>}
    {active === "wealth" && <div className="notice"><strong>Research workspace only</strong><p>Watchlist entries are notes, not live market quotes or investment recommendations.</p></div>}
    {active === "automations" && <div className="notice"><strong>Manual workflow tracker</strong><p>These are saved workflow plans, not background jobs. Scheduled execution requires the app backend and secure credentials.</p></div>}
    {active === "property" && <div className="notice"><strong>Property records</strong><p>Use non-sensitive labels and operational notes. No tenant notices, payments or lease actions are sent.</p></div>}
    {active === "airbnb" && <div className="notice"><strong>Airbnb host tracker</strong><p>Track listings, reservations and turnover tasks manually. No Airbnb reservations, guest messages or pricing are accessed or changed.</p></div>}
    {active === "turo" && <div className="notice"><strong>Turo fleet tracker</strong><p>Track vehicles, trips, maintenance and availability manually. No Turo trips, pricing or vehicle settings are accessed or changed.</p></div>}
  </section>;
}

export default function Home() {
  const [active, setActive] = useState("overview");
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const cloud = useCloudSync(initialStore);
  const { records, user, email, setEmail, status: cloudStatus, message: cloudMessage, cloudConfigured, sendSignInLink, signOut } = cloud;
  const filtered = useMemo(() => modules.filter((item) => item.name.toLowerCase().includes(query.toLowerCase())), [query]);
  const groups = ["WORKSPACE", "BUSINESS", "AUTOMATION", "SYSTEM"];
  const current = modules.find((item) => item.id === active) ?? modules[0];
  const navigate = (id: string) => { setActive(id); setMobileOpen(false); };
  const addRecord = (key: string, title: string, detail: string) => cloud.addRecord(key, title, detail, fieldHints[key].status);
  const removeRecord = (key: string,id: string) => cloud.removeRecord(key, id);
  const updateStatus = (key: string,id: string,status: string) => cloud.updateStatus(key, id, status);
  const total = Object.values(records).reduce((sum,items) => sum+items.length,0);
  const activeWorkflows = (records.automations??[]).filter((x) => x.status!=="Done" && x.status!=="Archived").length;
  const statValues = [{label:"Workspace records",value:String(total),note:"Saved in this browser",icon:"▦"},{label:"Workflow plans",value:String(activeWorkflows),note:"Not yet auto-running",icon:"⟳"},{label:"Social accounts linked",value:"3",note:"3 active vidIQ accounts · website OAuth separate",icon:"◎"},{label:"Workspace health",value:user ? "Cloud synced" : "Local backup",note:cloudStatus,icon:"◉"}];
  return <main className="app-shell">
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="brand-row"><div className="brand-symbol">O</div><div><div className="brand-name">ORCHESTRATOR</div><div className="brand-caption">AI BUSINESS SUITE</div></div><button className="mobile-close" onClick={() => setMobileOpen(false)}>×</button></div>
      <div className="workspace-switch"><div className="workspace-avatar">A</div><div className="workspace-label"><strong>Personal workspace</strong><span>Free plan</span></div><span className="chevron">⌄</span></div>
      <label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search modules..." /></label>
      <nav className="side-nav">{groups.map((group) => <div className="nav-group" key={group}><div className="nav-label">{group}</div>{filtered.filter((item) => item.group === group).map((item) => <button key={item.id} onClick={() => navigate(item.id)} className={`nav-item ${active === item.id ? "active" : ""}`}><span className="nav-icon">{item.icon}</span><span>{item.name}</span>{item.id === "integrations" && <i className="nav-dot" />}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon">✦</div><strong>Build something great</strong><p>Your workspaces are ready. Connect live data sources when provider access is available.</p><button onClick={() => navigate("integrations")}>View integrations ↗</button></div><div className="profile-row"><div className="profile-avatar">A</div><div><strong>Workspace owner</strong><span>Administrator</span></div><button onClick={() => navigate("settings")}>···</button></div></div>
    </aside>
    {mobileOpen && <button className="scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
    <section className="main-area"><header className="topbar"><button className="mobile-menu" onClick={() => setMobileOpen(true)}>☰</button><div className="breadcrumbs">Workspace <span>/</span> <strong>{current.name}</strong></div><div className="top-actions"><span className="live-indicator"><i /> {user ? "Cloud connected" : "Local workspace"}</span><button className="top-avatar" onClick={() => navigate("settings")}>A</button></div></header>
      <section className="surface" style={{ margin: "16px 28px 0", padding: 16, display: "flex", gap: 14, alignItems: "center", justifyContent: "space-between", flexWrap: "wrap" }} aria-live="polite">
        <div style={{ minWidth: 220, flex: 1 }}><strong>Cloud database · {cloudStatus}</strong><p style={{ margin: "5px 0 0", color: "var(--muted, #87909f)" }}>{user ? `Signed in as ${user.email ?? "your account"}. Your records sync to your private workspace.` : cloudMessage || "Sign in with your email to enable secure cloud sync. Your local backup is preserved."}</p></div>
        {user ? <button className="button-primary" type="button" onClick={() => void signOut()}>Sign out</button> : <form onSubmit={(event) => { event.preventDefault(); void sendSignInLink(); }} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}><input aria-label="Email for cloud sign-in" type="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" style={{ minWidth: 210, border: "1px solid var(--border, #d9dee7)", borderRadius: 10, padding: 10, font: "inherit" }} /><button className="button-primary" type="submit" disabled={!cloudConfigured}>Send sign-in link</button></form>}
      </section>
      {cloudMessage && !user && <p role="status" style={{ margin: "6px 28px 0", color: "var(--muted, #87909f)", fontSize: 13 }}>{cloudMessage}</p>}
      {active === "overview" ? <div className="dashboard-content"><div className="welcome-row"><div><div className="eyebrow">YOUR COMMAND CENTRE</div><h1>Orchestrator is ready.</h1><p>Manage your projects, content, business operations and workflows from one workspace.</p></div><button className="button-primary" onClick={() => navigate("integrations")}>＋ View connections</button></div>
        <div className="stat-grid">{statValues.map((stat) => <article className="stat-card" key={stat.label}><div className="stat-top"><span>{stat.label}</span><span className="stat-icon">{stat.icon}</span></div><div className="stat-value">{stat.value}</div><div className="stat-note">{stat.note}</div></article>)}</div>
        <BusinessJourney records={records} addRecord={addRecord} onNavigate={navigate} />
        <AppSuggestions active="overview" records={records} onApply={(target, title, detail) => { addRecord(target, title, detail); navigate(target); }} />
        <div className="content-grid"><section className="surface modules-surface"><div className="section-head"><div><h2>Your applications</h2><p>Open a module to add and manage workspace records.</p></div><span className="muted-tag">{modules.filter((m) => !["overview","integrations","settings"].includes(m.id)).length} modules</span></div><div className="app-grid">{modules.filter((m) => !["overview","integrations","settings"].includes(m.id)).map((item) => <button className="app-tile" key={item.id} onClick={() => navigate(item.id)}><span className="tile-icon">{item.icon}</span><span className="tile-text"><strong>{item.name}</strong><small>{item.desc}</small></span><span className="tile-arrow">↗</span></button>)}</div></section>
        <section className="surface activity-surface"><div className="section-head"><div><h2>Getting started</h2><p>Useful next steps</p></div></div><div className="activity-list"><div className="activity-item"><div className="activity-icon">◎</div><div className="activity-copy"><strong>Social accounts</strong><p>HyperPwr, PowerfulGamer30 Instagram and TikTok are linked in ChatGPT.</p></div></div><div className="activity-item"><div className="activity-icon">⟳</div><div className="activity-copy"><strong>Automations</strong><p>Plan workflows here; background execution still needs backend setup.</p></div></div></div><button className="text-link" onClick={() => navigate("integrations")}>Review connection status ↗</button></section></div>
        <section className="bottom-banner"><div className="banner-orb">✦</div><div><strong>{user ? "Your workspace is connected to the cloud." : "Your records are backed up on this device."}</strong><p>{user ? "Changes sync to Supabase while local backup remains enabled." : "Sign in above to enable secure cloud sync across devices."}</p></div><button onClick={() => navigate("settings")}>Workspace settings ↗</button></section>
      </div> : <div className="dashboard-content"><WorkflowRail active={active} onNavigate={navigate} /><ModulePanel active={active} records={records} addRecord={addRecord} removeRecord={removeRecord} updateStatus={updateStatus} onNavigate={navigate} isAuthenticated={!!user} /></div>}
      <footer className="app-footer"><span>ORCHESTRATOR <i>·</i> Unified AI workspace</span><span>Free-first infrastructure <i>·</i> {user ? "Supabase cloud sync" : "Local backup mode"}</span></footer>
    </section>
  </main>;
}
