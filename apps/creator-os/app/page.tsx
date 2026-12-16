"use client";

import { useEffect, useMemo, useState } from "react";

type RecordItem = { id: string; title: string; detail: string; status: string; createdAt: string };
type Store = Record<string, RecordItem[]>;

const modules = [
  { id: "overview", name: "Overview", icon: "⌂", group: "WORKSPACE", desc: "Your unified command centre" },
  { id: "assistant", name: "ChatGPT Assistant", icon: "✦", group: "WORKSPACE", desc: "Ask AI to help across all your workspaces" },
  { id: "creator", name: "Creator OS", icon: "◈", group: "WORKSPACE", desc: "Content, sponsorships and creator growth" },
  { id: "video", name: "Video Studio", icon: "▶", group: "WORKSPACE", desc: "Video ideas, clips and production queue" },
  { id: "social", name: "Social Manager", icon: "◎", group: "WORKSPACE", desc: "Plan and draft social posts" },
  { id: "business", name: "Business Empire", icon: "▦", group: "BUSINESS", desc: "Leads, customers and operations" },
  { id: "wealth", name: "Wealth Empire", icon: "↗", group: "BUSINESS", desc: "Portfolio watchlist and research notes" },
  { id: "property", name: "Property Empire", icon: "⌂", group: "BUSINESS", desc: "Properties, tenants and rent tracking" },
  { id: "airbnb", name: "Airbnb Host OS", icon: "⌂", group: "BUSINESS", desc: "Listings, guest stays and hosting tasks" },
  { id: "turo", name: "Turo Fleet", icon: "▣", group: "BUSINESS", desc: "Vehicles, trips and fleet operations" },
  { id: "factory", name: "AI App Factory", icon: "✳", group: "AUTOMATION", desc: "Plan and track app projects" },
  { id: "automations", name: "Automations", icon: "⟳", group: "AUTOMATION", desc: "Workflow checklist and runbook" },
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

function AssistantPanel() {
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function sendMessage(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    const next = [...messages, { role: "user" as const, content: text }];
    setMessages(next);
    setInput("");
    setError("");
    setBusy(true);
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "The assistant could not respond.");
      setMessages([...next, { role: "assistant", content: data.answer }]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return <section className="module-page assistant-page">
    <div className="page-heading"><div><div className="eyebrow">ORCHESTRATOR AI</div><h1>ChatGPT Assistant</h1><p>One AI assistant for CreatorOS, Business Empire, AI App Factory, Wealth Empire and Property Empire.</p></div><span className="status pending">AI setup required</span></div>
    <div className="assistant-shell surface">
      <div className="assistant-intro"><div className="assistant-logo">✦</div><div><h2>Connect your free AI assistant</h2><p>AI is paused until the authenticated Cloudflare Workers AI backend is connected.</p></div></div>
      <div className="assistant-messages" aria-live="polite">
        {messages.length === 0 && <div className="assistant-empty"><strong>AI is not connected yet</strong><p>To avoid unexpected charges, this deployment does not send prompts to a paid provider.</p><div className="assistant-prompts"><button type="button" disabled>Build a weekly plan</button><button type="button" disabled>Create a content calendar</button><button type="button" disabled>Prioritize my projects</button></div></div>}
        {messages.map((message, index) => <div className={`assistant-message ${message.role}`} key={index}><span>{message.role === "user" ? "YOU" : "CHATGPT"}</span><p>{message.content}</p></div>)}
        {busy && <div className="assistant-message assistant"><span>CHATGPT</span><p>Thinking…</p></div>}
      </div>
      {error && <p className="assistant-error" role="alert">{error}</p>}
      <form className="assistant-compose" onSubmit={sendMessage}><textarea value={input} onChange={(event) => setInput(event.target.value)} placeholder="AI setup required before messaging…" rows={2} maxLength={8000} disabled /><button className="button-primary" type="submit" disabled>{busy ? "Thinking…" : "Send ↑"}</button></form>
      <p className="assistant-footnote">AI is paused on this deployment to prevent unexpected API charges. Connect an authenticated Cloudflare Workers AI backend on the free plan to enable it. No paid AI provider is called.</p>
    </div>
  </section>;
}

function ModulePanel({ active, records, addRecord, removeRecord, updateStatus, onNavigate, onExportBackup, onImportBackup, backupStatus }: {
  active: string; records: Store;
  addRecord: (module: string, title: string, detail: string) => void;
  removeRecord: (module: string, id: string) => void;
  updateStatus: (module: string, id: string, status: string) => void;
  onNavigate: (id: string) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
  backupStatus: string;
}) {
  const module = modules.find((item) => item.id === active) ?? modules[0];
  const [title, setTitle] = useState("");
  const [detail, setDetail] = useState("");
  const [filter, setFilter] = useState("All");
  useEffect(() => { setTitle(""); setDetail(""); setFilter("All"); }, [active]);
  if (active === "assistant") return <AssistantPanel />;
  if (active === "integrations") return <section className="module-page">
    <div className="page-heading"><div><div className="eyebrow">SYSTEM</div><h1>Integrations</h1><p>Account connections in ChatGPT are separate from connections inside this website.</p></div></div>
    <div className="integration-grid">
      {[
        ["YouTube / vidIQ","HyperPwr channel found; 616 subscribers, 419 videos.","ChatGPT connected · App OAuth not configured"],
        ["Instagram / vidIQ","PowerfulGamer30 account is connected in ChatGPT.","ChatGPT connected · App OAuth not configured"],
        ["TikTok / vidIQ","PowerfulGamer30 account is connected in ChatGPT.","ChatGPT connected · App OAuth not configured"],
        ["Brokerage / ValuEdge","No active synchronized brokerage accounts found.","Connect brokerage in ValuEdge"],
        ["OpusClip","Current plan is Free; API access is not included.","Unavailable on current plan"],
        ["Neon / Better Auth","Backend code exists, but production database/auth variables are not configured here.","Backend setup required"],
        ["Airbnb","Host workspace tracker is ready; no Airbnb account API is connected.","Tracker only · API not connected"],
        ["Turo","Fleet workspace tracker is ready; no Turo account API is connected.","Tracker only · API not connected"],
        ["Cloudflare R2","Storage bucket exists outside this Vercel app; no app credential binding verified.","Backend setup required"],
      ].map(([name,desc,status]) => <article className="integration-card" key={name}><div className="integration-mark">{name.slice(0,1)}</div><div className="integration-copy"><h3>{name}</h3><p>{desc}</p></div><span className="status pending">{status}</span></article>)}
    </div>
    <div className="notice"><strong>Security and billing</strong><p>No credentials are exposed in the browser. This dashboard does not pretend that ChatGPT connector access automatically grants your website API access. No paid plans or upgrades have been enabled.</p></div>
  </section>;
  if (active === "settings") return <section className="module-page"><div className="eyebrow">SYSTEM</div><h1>Settings</h1><p className="page-subtitle">Orchestrator Personal Workspace · Free-first configuration.</p><div className="surface backup-panel"><div><h3>Workspace backup</h3><p>Export a copy of your records or restore a previous Orchestrator JSON backup. Restoring replaces the records currently in this browser.</p></div><div className="backup-actions"><button className="button-primary" type="button" onClick={onExportBackup}>Download backup</button><label className="button-secondary backup-upload">Restore backup<input type="file" accept="application/json,.json" onChange={(event) => { const file = event.target.files?.[0]; if (file) onImportBackup(file); event.currentTarget.value = ""; }} /></label></div>{backupStatus && <p className="backup-status" role="status">{backupStatus}</p>}</div><div className="settings-grid"><article className="surface"><h3>Workspace storage</h3><p>Records are saved in this browser on this device. Cloud sync is not active yet.</p><span className="status pending">Local storage</span></article><article className="surface"><h3>Backend</h3><p>Neon and Better Auth code exists in GitHub, but production database secrets and migrations still need secure setup.</p><span className="status pending">Not connected</span></article><article className="surface"><h3>Plan</h3><p>Vercel Hobby and free-tier services only. No paid upgrade was purchased.</p><span className="status ready">Free-first</span></article><article className="surface"><h3>Data safety</h3><p>Do not enter passwords, API keys, banking credentials or sensitive personal information into local notes.</p><span className="status ready">Browser-only</span></article></div></section>;
  if (active === "overview") return null;
  const hint = fieldHints[active];
  const items = records[active] ?? [];
  const statuses = ["All", ...Array.from(new Set(items.map((item) => item.status)))];
  const visible = filter === "All" ? items : items.filter((item) => item.status === filter);
  return <section className="module-page">
    <div className="page-heading"><div><div className="eyebrow">{module.group}</div><h1>{module.name}</h1><p>{module.desc}</p></div><span className="status ready">Workspace active</span></div>
    <div className="module-hero surface"><div className="module-icon">{module.icon}</div><div><h2>{module.name} workspace</h2><p>Add and manage your own records below. Changes save automatically in this browser. External account data is not imported until its provider is properly connected.</p></div></div>
    <form className="record-form surface" onSubmit={(event) => { event.preventDefault(); if (title.trim()) { addRecord(active, title.trim(), detail.trim()); setTitle(""); setDetail(""); } }}>
      <h3>{hint.action}</h3><div className="record-fields"><input aria-label={hint.title} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={hint.title} required /><input aria-label={hint.detail} value={detail} onChange={(e) => setDetail(e.target.value)} placeholder={hint.detail} /><button className="button-primary" type="submit">{hint.action}</button></div>
    </form>
    <div className="records-heading"><div><h2>Workspace records</h2><p>{items.length} saved item{items.length === 1 ? "" : "s"} · Stored on this device</p></div><select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filter records">{statuses.map((s) => <option key={s}>{s}</option>)}</select></div>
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
  const [backupStatus, setBackupStatus] = useState("");
  useEffect(() => {
    try { const raw = localStorage.getItem("orchestrator-workspace-v1"); if (raw) setRecords({ ...initialStore, ...JSON.parse(raw) }); } catch {}
    setLoaded(true);
  }, []);
  useEffect(() => { if (loaded) { try { localStorage.setItem("orchestrator-workspace-v1", JSON.stringify(records)); } catch {} } }, [records, loaded]);
  const filtered = useMemo(() => modules.filter((item) => item.name.toLowerCase().includes(query.toLowerCase())), [query]);
  const groups = ["WORKSPACE", "BUSINESS", "AUTOMATION", "SYSTEM"];
  const current = modules.find((item) => item.id === active) ?? modules[0];
  const navigate = (id: string) => { setActive(id); setMobileOpen(false); };
  useEffect(() => {
    if (!mobileOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") setMobileOpen(false); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [mobileOpen]);
  const addRecord = (key: string, title: string, detail: string) => setRecords((prev) => ({...prev,[key]:[...(prev[key]??[]),{id:crypto.randomUUID(),title,detail,status:fieldHints[key].status,createdAt:new Date().toLocaleDateString()}]}));
  const removeRecord = (key: string,id: string) => setRecords((prev) => ({...prev,[key]:(prev[key]??[]).filter((x) => x.id !== id)}));
  const updateStatus = (key: string,id: string,status: string) => setRecords((prev) => ({...prev,[key]:(prev[key]??[]).map((x) => x.id===id?{...x,status}:x)}));
  const exportBackup = () => {
    const payload = { format: "orchestrator-workspace-backup", version: 1, exportedAt: new Date().toISOString(), records };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url; link.download = `orchestrator-backup-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(link); link.click(); link.remove(); URL.revokeObjectURL(url);
    setBackupStatus("Backup downloaded. Store it somewhere private and secure.");
  };
  const importBackup = async (file: File) => {
    try {
      if (file.size > 5_000_000) throw new Error("Backup must be smaller than 5 MB.");
      const parsed = JSON.parse(await file.text());
      const source = parsed?.records;
      if (parsed?.format !== "orchestrator-workspace-backup" || parsed?.version !== 1 || !source || typeof source !== "object" || Array.isArray(source)) throw new Error("This is not a supported Orchestrator backup.");
      const allowed = Object.keys(fieldHints);
      const restored: Store = { ...initialStore };
      for (const key of allowed) {
        const list = source[key];
        if (list === undefined) continue;
        if (!Array.isArray(list) || list.length > 10000) throw new Error(`Invalid records in ${key}.`);
        restored[key] = list.map((item: unknown) => {
          if (!item || typeof item !== "object") throw new Error(`Invalid record in ${key}.`);
          const row = item as Record<string, unknown>;
          if (typeof row.id !== "string" || typeof row.title !== "string" || typeof row.detail !== "string" || typeof row.status !== "string" || typeof row.createdAt !== "string") throw new Error(`Invalid record fields in ${key}.`);
          return { id: row.id.slice(0, 120), title: row.title.slice(0, 500), detail: row.detail.slice(0, 5000), status: row.status.slice(0, 80), createdAt: row.createdAt.slice(0, 80) };
        });
      }
      if (Object.keys(source).some((key) => !allowed.includes(key))) throw new Error("Backup contains unknown workspace sections.");
      setRecords(restored);
      setBackupStatus("Backup restored in this browser. Your previous local records were replaced.");
    } catch (error) { setBackupStatus(error instanceof Error ? error.message : "Could not restore this backup."); }
  };
  const total = Object.values(records).reduce((sum,items) => sum+items.length,0);
  const activeWorkflows = (records.automations??[]).filter((x) => x.status!=="Done" && x.status!=="Archived").length;
  const appModules = modules.filter((m) => !["overview","integrations","settings"].includes(m.id));
  const statValues = [{label:"Workspace records",value:String(total),note:"Saved in this browser",icon:"▦"},{label:"Workflow plans",value:String(activeWorkflows),note:"Manual plans · not auto-running",icon:"⟳"},{label:"App-connected services",value:"0",note:"Provider connections not configured",icon:"◎"},{label:"Storage mode",value:"Local",note:"Cloud sync is not active",icon:"◉"}];
  return <main className="app-shell">
    <aside className={`sidebar ${mobileOpen ? "sidebar-open" : ""}`}>
      <div className="brand-row"><div className="brand-symbol">O</div><div><div className="brand-name">ORCHESTRATOR</div><div className="brand-caption">AI BUSINESS SUITE</div></div><button className="mobile-close" aria-label="Close navigation" onClick={() => setMobileOpen(false)}>×</button></div>
      <div className="workspace-switch"><div className="workspace-avatar">A</div><div className="workspace-label"><strong>Personal workspace</strong><span>Free plan</span></div><span className="chevron">⌄</span></div>
      <label className="search-box"><span>⌕</span><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search modules..." /></label>
      <nav className="side-nav">{groups.map((group) => <div className="nav-group" key={group}><div className="nav-label">{group}</div>{filtered.filter((item) => item.group === group).map((item) => <button key={item.id} aria-current={active === item.id ? "page" : undefined} onClick={() => navigate(item.id)} className={`nav-item ${active === item.id ? "active" : ""}`}><span className="nav-icon">{item.icon}</span><span>{item.name}</span>{item.id === "integrations" && <i className="nav-dot" />}</button>)}</div>)}</nav>
      <div className="sidebar-bottom"><div className="help-card"><div className="help-icon">✦</div><strong>Build something great</strong><p>Your workspaces are ready for manual tracking. Connect providers to enable live data.</p><button onClick={() => navigate("integrations")}>View integrations ↗</button></div><div className="profile-row"><div className="profile-avatar">A</div><div><strong>Workspace owner</strong><span>Administrator</span></div><button onClick={() => navigate("settings")}>···</button></div></div>
    </aside>
    {mobileOpen && <button className="scrim" aria-label="Close menu" onClick={() => setMobileOpen(false)} />}
    <section className="main-area"><header className="topbar"><button className="mobile-menu" aria-label="Open navigation" aria-expanded={mobileOpen} onClick={() => setMobileOpen(true)}>☰</button><div className="breadcrumbs">Workspace <span>/</span> <strong>{current.name}</strong></div><div className="top-actions"><span className="live-indicator"><i /> Local workspace</span><button className="top-avatar" onClick={() => navigate("settings")}>A</button></div></header>
      {active === "overview" ? <div className="dashboard-content"><div className="welcome-row"><div><div className="eyebrow">YOUR COMMAND CENTRE</div><h1>Orchestrator is ready.</h1><p>Manage your projects, content, business operations and workflows in one place.</p></div><button className="button-primary" onClick={() => navigate("integrations")}>＋ View connections</button></div>
        <div className="stat-grid">{statValues.map((stat) => <article className="stat-card" key={stat.label}><div className="stat-top"><span>{stat.label}</span><span className="stat-icon">{stat.icon}</span></div><div className="stat-value">{stat.value}</div><div className="stat-note">{stat.note}</div></article>)}</div>
        <div className="content-grid"><section className="surface modules-surface"><div className="section-head"><div><h2>Your applications</h2><p>Open a module to add and manage workspace records.</p></div><span className="muted-tag">{appModules.length} modules</span></div><div className="app-grid">{appModules.map((item) => <button className="app-tile" key={item.id} onClick={() => navigate(item.id)}><span className="tile-icon">{item.icon}</span><span className="tile-text"><strong>{item.name}</strong><small>{item.desc}</small></span><span className="tile-arrow">↗</span></button>)}</div></section>
        <section className="surface activity-surface"><div className="section-head"><div><h2>Getting started</h2><p>Useful next steps</p></div></div><div className="activity-list"><div className="activity-item"><div className="activity-icon">◎</div><div className="activity-copy"><strong>Social accounts</strong><p>Channel details were found through ChatGPT connectors. They are not connected to this website.</p></div></div><div className="activity-item"><div className="activity-icon">⟳</div><div className="activity-copy"><strong>Automations</strong><p>Plan workflows here; background execution still needs backend setup.</p></div></div></div><button className="text-link" onClick={() => navigate("integrations")}>Review connection status ↗</button></section></div>
        <section className="bottom-banner"><div className="banner-orb">✦</div><div><strong>Your records stay on this device for now.</strong><p>Cloud database sync and sign-in are the next backend milestone.</p></div><button onClick={() => navigate("settings")}>Workspace settings ↗</button></section>
      </div> : <div className="dashboard-content"><ModulePanel active={active} records={records} addRecord={addRecord} removeRecord={removeRecord} updateStatus={updateStatus} onNavigate={navigate} onExportBackup={exportBackup} onImportBackup={importBackup} backupStatus={backupStatus} /></div>}
      <footer className="app-footer"><span>ORCHESTRATOR <i>·</i> Unified workspace</span><span>Local browser storage <i>·</i> Cloud sync not connected</span></footer>
    </section>
  </main>;
}
