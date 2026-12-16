"use client";

import { useEffect, useMemo, useState } from "react";
import AssistantPanel from "./components/AssistantPanel";
import AutomationConsole from "./components/AutomationConsole";

type RecordItem = { id: string; title: string; detail: string; status: string; createdAt: string };
type Store = Record<string, RecordItem[]>;

const modules = [
  { id: "overview", name: "Overview", icon: "⌂", group: "WORKSPACE", desc: "Your unified command centre" },
  { id: "creator", name: "Creator OS", icon: "◈", group: "WORKSPACE", desc: "Content, sponsorships and creator growth" },
  { id: "video", name: "Video Studio", icon: "▶", group: "WORKSPACE", desc: "Video ideas, clips and production queue" },
  { id: "social", name: "Social Manager", icon: "◎", group: "WORKSPACE", desc: "Plan and draft social posts" },
  { id: "business", name: "Business Empire", icon: "▦", group: "BUSINESS", desc: "Leads, customers and operations" },
  { id: "wealth", name: "Wealth Empire", icon: "↗", group: "BUSINESS", desc: "Portfolio watchlist and research notes" },
  { id: "property", name: "Property Empire", icon: "⌂", group: "BUSINESS", desc: "Properties, tenants and rent tracking" },
  { id: "airbnb", name: "Airbnb Host OS", icon: "⌂", group: "BUSINESS", desc: "Listings, guest stays and hosting tasks" },
  { id: "turo", name: "Turo Fleet", icon: "▣", group: "BUSINESS", desc: "Vehicles, trips and fleet operations" },
  { id: "factory", name: "AI App Factory", icon: "✳", group: "AUTOMATION", desc: "Plan and track app projects" },
  { id: "automations", name: "Automations", icon: "⟳", group: "AUTOMATION", desc: "Schedule and run AI workflows" },
  { id: "assistant", name: "AI Assistant", icon: "✦", group: "AUTOMATION", desc: "Ask Orchestrator AI for help" },
  { id: "integrations", name: "Integrations", icon: "⌘", group: "SYSTEM", desc: "Connected services and setup status" },
  { id: "settings", name: "Settings", icon: "⚙", group: "SYSTEM", desc: "Workspace and data preferences" },
];

const fieldHints: Record<string, { title: string; detail: string; status: string; action: string }> = {
  creator: { title: "Content idea", detail: "Platform, format, topic or brief", status: "Idea", action: "Add content" },
  video: { title: "Video / clip", detail: "Source video, hook or editing notes", status: "Queued", action: "Add to queue" },
  social: { title: "Social post", detail: "Caption, platform and publishing notes", status: "Draft", action: "Save draft" },
  business: { title: "Lead / customer", detail: "Company, contact and next step", status: "New lead", action: "Add record" },
  wealth: { title: "Ticker / research item", detail: "Symbol, asset class or research note", status: "Watchlist", action: "Add to watchlist" },
  property: { title: "Property / tenant", detail: "Address nickname, tenant or rent note", status: "Tracking", action: "Add property" },
  airbnb: { title: "Listing / reservation", detail: "Listing nickname, guest stay or turnover task", status: "Upcoming", action: "Add hosting record" },
  turo: { title: "Vehicle / trip", detail: "Vehicle nickname, trip or maintenance task", status: "Available", action: "Add fleet record" },
  factory: { title: "App project", detail: "App name, feature or build milestone", status: "Planning", action: "Add project" },
  automations: { title: "Workflow", detail: "Trigger, steps and what it should accomplish", status: "Planned", action: "Add workflow" },
};

const initialStore: Store = Object.fromEntries(Object.keys(fieldHints).map((key) => [key, []]));

function ModulePanel({ active, records, addRecord, removeRecord, updateStatus, onNavigate }: {
  active: string; records: Store;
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
  if (active === "assistant") return <section className="module-page"><div className="eyebrow">ORCHESTRATOR AI</div><h1>AI Assistant</h1><p className="page-subtitle">Your AI operations partner. Sign in to your cloud account to chat.</p><AssistantPanel /></section>;
  if (active === "automations") return <section className="module-page"><div className="eyebrow">AUTOMATION ENGINE</div><h1>Automations</h1><p className="page-subtitle">Queue AI tasks and let the background worker execute them.</p><AutomationConsole /></section>;
  if (active === "integrations") return <section className="module-page">
    <div className="page-heading"><div><div className="eyebrow">SYSTEM</div><h1>Integrations</h1><p>Account connections in ChatGPT are separate from connections inside this website.</p></div></div>
    <div className="integration-grid">
      {[
        ["YouTube / vidIQ","HyperPwr channel found; 616 subscribers, 149,634 views and 419 videos.","ChatGPT connected · Website OAuth not configured"],
        ["Instagram / vidIQ","Social account tools are available through the connected creator plugin.","ChatGPT connector available · Website OAuth not configured"],
        ["TikTok / vidIQ","Short-form research and creator tools are available through the connected creator plugin.","ChatGPT connector available · Website OAuth not configured"],
        ["Apollo","AI prospect research, lead qualification and sales workflow tools are available.","ChatGPT connector active · Website OAuth/API not configured"],
        ["Gmail","Email search, drafting and approved follow-up tools are available.","ChatGPT connector available · Website OAuth not configured"],
        ["Canva","Design generation and brand asset workflows are available; no Brand Kit was found.","Connector available · Brand Kit not configured"],
        ["Replit","AI app editing is available, but no matching Orchestrator app was found.","Connector available · No Orchestrator app found"],
        ["GitHub","Orchestrator source repository is connected and code updates are available.","Connected · Repository access verified"],
        ["Vercel","Orchestrator project is connected with deployment and runtime monitoring access.","Connected · Project access verified"],
        ["Cloudflare Workers AI","Orchestrator AI is configured to use the Cloudflare Workers AI free allocation with no paid-provider fallback.","Code prepared · Worker deployment and account setup required"],
        ["Automations","Task scheduling and recurring workflow tools are available in ChatGPT.","Connector available · No app schedule configured"],
        ["OpusClip","Video repurposing tools are available through the connected plugin.","ChatGPT connector available · Website API not configured"],
        ["Brokerage / ValuEdge","Read-only brokerage portfolio and activity tools are available.","Read-only connector available · No portfolio data accessed"],
        ["Supabase Cloud Backend","Backend code exists, but production database/auth variables are not configured here.","Sign in to enable cloud backup"],
        ["Airbnb","Host workspace tracker is ready; no Airbnb account API is connected.","Tracker only · API not connected"],
        ["Turo","Fleet workspace tracker is ready; no Turo account API is connected.","Tracker only · API not connected"],
        ["Cloudflare R2","Storage bucket exists outside this Vercel app; no app credential binding verified.","Backend setup required"],
      ].map(([name,desc,status]) => <article className="integration-card" key={name}><div className="integration-mark">{name.slice(0,1)}</div><div className="integration-copy"><h3>{name}</h3><p>{desc}</p></div><span className="status pending">{status}</span></article>)}
    </div>
    <div className="notice"><strong>Security and billing</strong><p>No credentials are exposed in the browser. ChatGPT connector access does not automatically grant this website API access. External write actions require separate authorization and approval. Workers AI is intended for the Cloudflare Workers Free plan. Requests stop when the daily free AI allocation is exhausted; do not upgrade to a paid plan. eBay is intentionally excluded.</p></div>
  </section>;
  if (active === "settings") return <section className="module-page"><div className="eyebrow">SYSTEM</div><h1>Settings</h1><p className="page-subtitle">Orchestrator Personal Workspace · Free-first configuration.</p><div className="settings-grid"><article className="surface"><h3>Workspace storage</h3><p>Records stay available in this browser and are backed up to your private Supabase workspace when you sign in.</p><span className="status ready">Local + cloud backup</span></article><article className="surface"><h3>Backend</h3><p>Supabase sign-in, database sync and private file storage are available through the Cloud Backend panel.</p><span className="status pending">Sign in to connect</span></article><article className="surface"><h3>Plan</h3><p>Vercel Hobby and free-tier services only. No paid upgrade was purchased.</p><span className="status ready">Free-first</span></article><article className="surface"><h3>Data safety</h3><p>Do not enter passwords, API keys, banking credentials or sensitive personal information into local notes.</p><span className="status ready">Browser-only</span></article></div></section>;
  if (active === "overview") return null;
  const hint = fieldHints[active];
  const items = records[active] ?? [];
  const statuses = ["All", ...Array.from(new Set(items.map((item) => item.status)))];
  const visible = filter === "All" ? items : items.filter((item) => item.status === filter);
  return <section className="module-page">
    <div className="page-heading"><div><div className="eyebrow">{module.group}</div><h1>{module.name}</h1><p>{module.desc}</p></div><span className="status ready">Workspace active</span></div>
    <div className="module-hero surface"><div className="module-icon">{module.icon}</div><div><h2>{module.name} workspace</h2><p>Add and manage your own records below. Changes save in this browser and sync to your cloud workspace when signed in. External account data is not imported until its provider is properly connected.</p></div></div>
    <form className="record-form surface" onSubmit={(event) => { event.preventDefault(); if (title.trim()) { addRecord(active, title.trim(), detail.trim()); setTitle(""); setDetail(""); } }}>
      <h3>{hint.action}</h3><div className="record-fields"><input aria-label={hint.title} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={hint.title} required /><input aria-label={hint.detail} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={hint.detail} /><button className="button-primary" type="submit">{hint.action}</button></div>
    </form>
    <div className="records-heading"><div><h2>Workspace records</h2><p>{items.length} saved item{items.length === 1 ? "" : "s"} · Browser + cloud backup</p></div><select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter records">{statuses.map((s) => <option key={s}>{s}</option>)}</select></div>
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
  const [records, setRecords] = useState<Store>(initialStore);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    try { const raw = localStorage.getItem("orchestrator-workspace-v1"); if (raw) setRecords({ ...initialStore, ...JSON.parse(raw) }); } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem("orchestrator-workspace-v1", JSON.stringify(records)); window.dispatchEvent(new Event("orchestrator-records-changed")); } catch {} } }, [records, loaded]);
  useEffect(() => { const onCloudRecords = (event: Event) => { const detail = (event as CustomEvent<Store>).detail; if (detail) setRecords({ ...initialStore, ...detail }); }; window.addEventListener("orchestrator-cloud-records", onCloudRecords); return () => window.removeEventListener("orchestrator-cloud-records", onCloudRecords); }, []);
  const filtered = useMemo(() => modules.filter((item) => item.name.toLowerCase().includes(query.toLowerCase())), [query]);
  const groups = ["WORKSPACE", "BUSINESS", "AUTOMATION", "SYSTEM"];
  const current = modules.find((item) => item.id === active) ?? modules[0];
  const navigate = (id: string) => { setActive(id); setMobileOpen(false); };
  const addRecord = (key: string, title: string, detail: string) => setRecords((prev) => ({...prev,[key]:[...(prev[key]??[]),{id:crypto.randomUUID(),title,detail,status:fieldHints[key].status,createdAt:new Date().toLocaleDateString()}]}));
  const removeRecord = (key: string,id: string) => setRecords((prev) => ({...prev,[key]:(prev[key]??[]).filter((x) => x.id !== id)}));
  const updateStatus = (key: string,id: string,status: string) => setRecords((prev) => ({...prev,[key]:(prev[key]??[]).map((x) => x.id===id?{...x,status}:x)}));
  const total = Object.values(records).reduce((sum,items) => sum+items.length,0);
  const activeWorkflows = (records.automations??[]).filter((x) => x.status!=="Done" && x.status!=="Archived").length;
  const statValues = [{label:"Workspace records",value:String(total),note:"Saved in this browser",icon:"▦"},{label:"Workflow plans",value:String(activeWorkflows),note:"Not yet auto-running",icon:"⟳"},{label:"Connected social accounts",value:"3",note:"Connected in ChatGPT / vidIQ",icon:"◎"},{label:"Workspace health",value:"Ready",note:"Cloud backup activates after sign-in",icon:"◉"}];
  return <main className="app-shell">
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="brand-row"><div className="brand-symbol">O</div><div><div className="brand-name">ORCHESTRATOR</div><div className="brand-caption">AI BUSINESS SUITE</div></div><button className="mobile-close" onClick={() => setMobileOpen(false)}>×</button></div>
      <div className="workspace-switch"><div className="workspace-avatar">A</div><div className="workspace-label"><strong>Personal workspace</strong><span>Free plan</span></div><span className="chevron">⌄</span></div>
      <label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search modules..." /></label>
      <nav className="side-nav">{groups.map((group) => <div className="nav-group" key={group}><div className="nav-label">{group}</div>{filtered.filter((item) => item.group === group).map((item) => <button key={item.id} onClick={() => navigate(item.id)} className={`nav-item ${active === item.id ? "active" : ""}`}><span className="nav-icon">{item.icon}</span><span>{item.name}</span>{item.id === "integrations" && <i className="nav-dot" />}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon">✦</div><strong>Build something great</strong><p>Your workspaces are ready. Connect live data sources when provider access is available.</p><button onClick={() => navigate("integrations")}>View integrations ↗</button></div><div className="profile-row"><div className="profile-avatar">A</div><div><strong>Workspace owner</strong><span>Administrator</span></div><button onClick={() => navigate("settings")}>···</button></div></div>
    </aside>
    {mobileOpen && <button className="scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
    <section className="main-area"><header className="topbar"><button className="mobile-menu" onClick={() => setMobileOpen(true)}>☰</button><div className="breadcrumbs">Workspace <span>/</span> <strong>{current.name}</strong></div><div className="top-actions"><span className="live-indicator"><i /> Workspace ready</span><button className="top-avatar" onClick={() => navigate("settings")}>A</button></div></header>
      {active === "overview" ? <div className="dashboard-content"><div className="welcome-row"><div><div className="eyebrow">YOUR COMMAND CENTRE</div><h1>Orchestrator is ready.</h1><p>Manage your projects, content, business operations and workflows from one workspace.</p></div><button className="button-primary" onClick={() => navigate("integrations")}>＋ View connections</button></div>
        <div className="stat-grid">{statValues.map((stat) => <article className="stat-card" key={stat.label}><div className="stat-top"><span>{stat.label}</span><span className="stat-icon">{stat.icon}</span></div><div className="stat-value">{stat.value}</div><div className="stat-note">{stat.note}</div></article>)}</div>
        <div className="content-grid"><section className="surface modules-surface"><div className="section-head"><div><h2>Your applications</h2><p>Open a module to add and manage workspace records.</p></div><span className="muted-tag">10 modules</span></div><div className="app-grid">{modules.filter((m) => !["overview","integrations","settings"].includes(m.id)).map((item) => <button className="app-tile" key={item.id} onClick={() => navigate(item.id)}><span className="tile-icon">{item.icon}</span><span className="tile-text"><strong>{item.name}</strong><small>{item.desc}</small></span><span className="tile-arrow">↗</span></button>)}</div></section>
        <section className="surface activity-surface"><div className="section-head"><div><h2>Getting started</h2><p>Useful next steps</p></div></div><div className="activity-list"><div className="activity-item"><div className="activity-icon">◎</div><div className="activity-copy"><strong>Social accounts</strong><p>HyperPwr, PowerfulGamer30 Instagram and TikTok are linked in ChatGPT.</p></div></div><div className="activity-item"><div className="activity-icon">⟳</div><div className="activity-copy"><strong>Automations</strong><p>Plan workflows here; background execution still needs backend setup.</p></div></div></div><button className="text-link" onClick={() => navigate("integrations")}>Review connection status ↗</button></section></div>
        <section className="bottom-banner"><div className="banner-orb">✦</div><div><strong>Your records can be backed up to your private cloud.</strong><p>Sign in with the Cloud Backend panel to enable cloud backup and private file storage.</p></div><button onClick={() => navigate("settings")}>Workspace settings ↗</button></section>
      </div> : <div className="dashboard-content"><ModulePanel active={active} records={records} addRecord={addRecord} removeRecord={removeRecord} updateStatus={updateStatus} onNavigate={navigate} /></div>}
      <footer className="app-footer"><span>ORCHESTRATOR <i>·</i> Unified AI workspace</span><span>Free-first infrastructure <i>·</i> Browser storage MVP</span></footer>
    </section>
  </main>;
}
