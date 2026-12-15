"use client";

import { useMemo, useState } from "react";

const modules = [
  { id: "overview", name: "Overview", icon: "⌂", group: "WORKSPACE" },
  { id: "creator", name: "Creator OS", icon: "◈", group: "WORKSPACE", desc: "Content, sponsorships and creator growth" },
  { id: "video", name: "Video Studio", icon: "▶", group: "WORKSPACE", desc: "Turn long videos into short-form content" },
  { id: "social", name: "Social Manager", icon: "◎", group: "WORKSPACE", desc: "Plan, organize and publish social content" },
  { id: "business", name: "Business Empire", icon: "▦", group: "BUSINESS", desc: "Leads, customers and operations" },
  { id: "ebay", name: "eBay Manager", icon: "◇", group: "BUSINESS", desc: "Orders, listings and seller performance" },
  { id: "wealth", name: "Wealth Empire", icon: "↗", group: "BUSINESS", desc: "Portfolio overview and research" },
  { id: "property", name: "Property Empire", icon: "⌂", group: "BUSINESS", desc: "Properties, tenants and rent tracking" },
  { id: "factory", name: "AI App Factory", icon: "✳", group: "AUTOMATION", desc: "Plan and manage app projects" },
  { id: "automations", name: "Automations", icon: "⟳", group: "AUTOMATION", desc: "Workflows, schedules and task runs" },
  { id: "integrations", name: "Integrations", icon: "⌘", group: "SYSTEM", desc: "Connect accounts and services" },
  { id: "settings", name: "Settings", icon: "⚙", group: "SYSTEM", desc: "Workspace and account preferences" },
];

const activities = [
  { icon: "◈", title: "Creator OS workspace", detail: "Content planning module ready to configure", time: "Workspace" },
  { icon: "◇", title: "eBay analytics", detail: "Connect seller accounts to import performance", time: "Integration" },
  { icon: "⟳", title: "Automation centre", detail: "Create your first workflow", time: "Getting started" },
];

const stats = [
  { label: "Connected apps", value: "0", note: "Connect your tools", icon: "⌘" },
  { label: "Active workflows", value: "0", note: "No automations running", icon: "⟳" },
  { label: "Tasks this week", value: "0", note: "Your activity will appear here", icon: "✓" },
  { label: "Workspace health", value: "Ready", note: "Waiting for integrations", icon: "◉" },
];

function ModulePanel({ active }: { active: string }) {
  const module = modules.find((item) => item.id === active) ?? modules[0];
  if (active === "overview") return null;
  if (active === "integrations") {
    const integrations = [
      ["YouTube", "Video channel, analytics and publishing"],
      ["Instagram", "Social account and content publishing"],
      ["TikTok", "Short-form video distribution"],
      ["eBay", "Seller orders, listings and traffic"],
      ["OpusClip", "AI-assisted video clipping"],
      ["vidIQ", "YouTube research and channel insights"],
      ["Database", "Application data and secure storage"],
    ];
    return <section className="module-page"><div className="page-heading"><div><div className="eyebrow">SYSTEM</div><h1>Integrations</h1><p>Connect the services that power your workspace. No accounts are connected yet.</p></div></div><div className="integration-grid">{integrations.map(([name, description]) => <article className="integration-card" key={name}><div className="integration-mark">{name.slice(0,1)}</div><div className="integration-copy"><h3>{name}</h3><p>{description}</p></div><span className="status pending">Not connected</span></article>)}</div><div className="notice"><strong>Secure by design</strong><p>Connection credentials belong in encrypted environment variables or approved OAuth flows. Never paste secret keys into this dashboard.</p></div></section>;
  }
  if (active === "settings") return <section className="module-page"><div className="eyebrow">SYSTEM</div><h1>Settings</h1><p className="page-subtitle">Manage your Orchestrator workspace.</p><div className="settings-grid"><article className="surface"><h3>Workspace</h3><p>Orchestrator Personal Workspace</p><span className="status ready">Active</span></article><article className="surface"><h3>Plan</h3><p>Free development setup. No paid services are required to explore the dashboard.</p><span className="status ready">Free-first</span></article><article className="surface"><h3>Security</h3><p>Keep provider secrets server-side and enable row-level access controls before adding real users.</p><span className="status pending">Setup required</span></article></div></section>;
  return <section className="module-page"><div className="page-heading"><div><div className="eyebrow">{module.group}</div><h1>{module.name}</h1><p>{module.desc}</p></div><span className="status pending">Setup required</span></div><div className="module-hero surface"><div className="module-icon">{module.icon}</div><div><h2>Your {module.name} workspace</h2><p>This module is included in your unified Orchestrator dashboard. Connect its required service or configure its data source to activate live features.</p></div></div><div className="settings-grid"><article className="surface"><h3>Workspace overview</h3><p>Module navigation and workspace shell are ready. Live records will appear when a supported data source is connected.</p></article><article className="surface"><h3>Next step</h3><p>Open Integrations to connect the services this module needs. Demo values are not presented as real account data.</p><button className="button-secondary" onClick={() => window.dispatchEvent(new CustomEvent("orchestrator:navigate", { detail: "integrations" }))}>View integrations</button></article></div></section>;
}

export default function Home() {
  const [active, setActive] = useState("overview");
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);
  const filtered = useMemo(() => modules.filter((item) => item.name.toLowerCase().includes(query.toLowerCase())), [query]);
  const groups = ["WORKSPACE", "BUSINESS", "AUTOMATION", "SYSTEM"];
  const current = modules.find((item) => item.id === active) ?? modules[0];
  const navigate = (id: string) => { setActive(id); setMobileOpen(false); };
  if (typeof window !== "undefined") window.onpopstate = () => setActive(window.location.hash.replace("#", "") || "overview");
  return <main className="app-shell">
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="brand-row"><div className="brand-symbol">O</div><div><div className="brand-name">ORCHESTRATOR</div><div className="brand-caption">AI BUSINESS SUITE</div></div><button className="mobile-close" onClick={() => setMobileOpen(false)}>×</button></div>
      <div className="workspace-switch"><div className="workspace-avatar">A</div><div className="workspace-label"><strong>Personal workspace</strong><span>Free plan</span></div><span className="chevron">⌄</span></div>
      <label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search modules..." /></label>
      <nav className="side-nav">{groups.map((group) => <div className="nav-group" key={group}><div className="nav-label">{group}</div>{filtered.filter((item) => item.group === group).map((item) => <button key={item.id} onClick={() => navigate(item.id)} className={`nav-item ${active === item.id ? "active" : ""}`}><span className="nav-icon">{item.icon}</span><span>{item.name}</span>{item.id === "integrations" && <i className="nav-dot" />}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon">✦</div><strong>Build something great</strong><p>Your connected tools and workflows will live here.</p><button onClick={() => navigate("integrations")}>Set up integrations ↗</button></div><div className="profile-row"><div className="profile-avatar">A</div><div><strong>Workspace owner</strong><span>Administrator</span></div><button onClick={() => navigate("settings")}>···</button></div></div>
    </aside>
    {mobileOpen && <button className="scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
    <section className="main-area"><header className="topbar"><button className="mobile-menu" onClick={() => setMobileOpen(true)}>☰</button><div className="breadcrumbs">Workspace <span>/</span> <strong>{current.name}</strong></div><div className="top-actions"><span className="live-indicator"><i /> All systems ready</span><button className="icon-button" aria-label="Notifications">♧</button><button className="top-avatar" onClick={() => navigate("settings")}>A</button></div></header>
      {active === "overview" ? <div className="dashboard-content"><div className="welcome-row"><div><div className="eyebrow">TUESDAY · YOUR COMMAND CENTRE</div><h1>Good to see you.</h1><p>Here's your business at a glance. Connect your tools to bring your workspace to life.</p></div><button className="button-primary" onClick={() => navigate("integrations")}>＋ Connect an app</button></div>
        <div className="stat-grid">{stats.map((stat) => <article className="stat-card" key={stat.label}><div className="stat-top"><span>{stat.label}</span><span className="stat-icon">{stat.icon}</span></div><div className="stat-value">{stat.value}</div><div className="stat-note">{stat.note}</div></article>)}</div>
        <div className="content-grid"><section className="surface modules-surface"><div className="section-head"><div><h2>Your applications</h2><p>Everything you need, in one place.</p></div><span className="muted-tag">10 modules</span></div><div className="app-grid">{modules.filter((m) => !["overview", "integrations", "settings"].includes(m.id)).map((item) => <button className="app-tile" key={item.id} onClick={() => navigate(item.id)}><span className="tile-icon">{item.icon}</span><span className="tile-text"><strong>{item.name}</strong><small>{item.desc}</small></span><span className="tile-arrow">↗</span></button>)}</div></section>
        <section className="surface activity-surface"><div className="section-head"><div><h2>Getting started</h2><p>Your next steps</p></div></div><div className="activity-list">{activities.map((item) => <div className="activity-item" key={item.title}><div className="activity-icon">{item.icon}</div><div className="activity-copy"><strong>{item.title}</strong><p>{item.detail}</p></div><span className="activity-time">{item.time}</span></div>)}</div><button className="text-link" onClick={() => navigate("integrations")}>Configure integrations ↗</button></section></div>
        <section className="bottom-banner"><div className="banner-orb">✦</div><div><strong>Your command centre is ready for setup.</strong><p>Connect your accounts to replace setup prompts with live business data.</p></div><button onClick={() => navigate("integrations")}>Get started ↗</button></section>
      </div> : <div className="dashboard-content"><ModulePanel active={active} /></div>}
      <footer className="app-footer"><span>ORCHESTRATOR <i>·</i> Unified AI workspace</span><span>Free-first infrastructure <i>·</i> v0.1</span></footer>
    </section>
  </main>;
}
