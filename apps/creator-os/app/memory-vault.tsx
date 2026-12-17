"use client";

import { useCallback, useEffect, useMemo, useState } from "react";

type Memory = { id: string; title: string; content: string; memory_type: string; tags: string[]; importance: number; is_pinned: boolean; archived_at: string | null; updated_at: string };
const types = ["note", "decision", "preference", "project", "process", "customer", "idea"];

export default function MemoryVault() {
  const [items, setItems] = useState<Memory[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [kind, setKind] = useState("note");
  const [tags, setTags] = useState("");
  const [query, setQuery] = useState("");
  const [archived, setArchived] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("Loading private workspace memory…");

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (archived) params.set("archived", "true");
      const response = await fetch(`/api/memory?${params.toString()}`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not load Memory Vault.");
      setItems(data.memories ?? []);
      setMessage((data.memories ?? []).length ? "" : archived ? "No archived memories." : "No memories yet. Save decisions, project context, and reusable processes here.");
    } catch (error) { setMessage(error instanceof Error ? error.message : "Memory service unavailable."); }
    finally { setBusy(false); }
  }, [query, archived]);

  useEffect(() => { void load(); }, [load]);

  async function save() {
    if (!title.trim() || !content.trim()) return;
    setBusy(true);
    try {
      const response = await fetch("/api/memory", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title, content, memoryType: kind, tags: tags.split(",").map((v) => v.trim()).filter(Boolean) }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not save memory.");
      setTitle(""); setContent(""); setTags(""); setKind("note"); setArchived(false);
      setMessage("Memory saved to your private Supabase workspace.");
      await load();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Save failed."); }
    finally { setBusy(false); }
  }

  async function update(id: string, patch: Record<string, unknown>) {
    const response = await fetch("/api/memory", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, ...patch }) });
    const data = await response.json();
    if (!response.ok) { setMessage(data.error || "Update failed."); return; }
    await load();
  }

  async function remove(id: string) {
    if (!window.confirm("Permanently delete this memory?")) return;
    const response = await fetch(`/api/memory?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    const data = await response.json();
    if (!response.ok) { setMessage(data.error || "Delete failed."); return; }
    await load();
  }

  const pinned = useMemo(() => items.filter((item) => item.is_pinned).length, [items]);

  return <section className="module-page">
    <div className="page-heading"><div><div className="eyebrow">WORKSPACE KNOWLEDGE</div><h1>Memory Vault</h1><p>Keep decisions, project context, preferences, and repeatable processes searchable in one private place.</p></div><span className="muted-tag">{items.length} memories · {pinned} pinned</span></div>
    <div className="surface" style={{ padding: 20, marginBottom: 18 }}>
      <h2 style={{ marginTop: 0 }}>Capture a memory</h2>
      <div style={{ display: "grid", gridTemplateColumns: "minmax(180px,1fr) 180px", gap: 10 }}>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short, searchable title" aria-label="Memory title" />
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Memory type">{types.map((v) => <option key={v} value={v}>{v}</option>)}</select>
      </div>
      <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="What should Orchestrator remember? Include the decision, why it matters, and any next step." rows={4} style={{ width: "100%", marginTop: 10 }} />
      <div style={{ display: "flex", gap: 10, marginTop: 10, flexWrap: "wrap" }}>
        <input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Tags, comma separated" aria-label="Memory tags" style={{ flex: 1, minWidth: 180 }} />
        <button className="button-primary" disabled={busy || !title.trim() || !content.trim()} onClick={() => void save()}>Save memory</button>
      </div>
    </div>
    <div className="surface" style={{ padding: 18 }}>
      <div className="section-head" style={{ flexWrap: "wrap" }}><div><h2>{archived ? "Archived memories" : "Your knowledge base"}</h2><p>Private to your workspace owner account. Search titles, content, and tags.</p></div><button className="text-link" onClick={() => setArchived(!archived)}>{archived ? "View active memories" : "View archive"}</button></div>
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search memories…" aria-label="Search memories" style={{ width: "100%", marginBottom: 14 }} />
      {message && <p role="status">{message}</p>}
      {items.map((item) => <article key={item.id} style={{ borderTop: "1px solid var(--border, #293241)", padding: "15px 0" }}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}><div><div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}><strong>{item.title}</strong><span className="muted-tag">{item.memory_type}</span>{item.is_pinned && <span className="muted-tag">Pinned</span>}</div><p style={{ whiteSpace: "pre-wrap", margin: "8px 0" }}>{item.content}</p><small style={{ color: "var(--muted, #87909f)" }}>{(item.tags ?? []).join(" · ")} · Updated {new Date(item.updated_at).toLocaleString()}</small></div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", justifyContent: "flex-end" }}><button onClick={() => void update(item.id, { isPinned: !item.is_pinned })}>{item.is_pinned ? "Unpin" : "Pin"}</button><button onClick={() => void update(item.id, { archived: !archived })}>{archived ? "Restore" : "Archive"}</button><button onClick={() => void remove(item.id)}>Delete</button></div>
        </div>
      </article>)}
    </div>
  </section>;
}