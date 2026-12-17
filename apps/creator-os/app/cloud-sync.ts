"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";
import {
  acknowledgeInternalChanges,
  loadInternalStore,
  queueInternalChange,
  readInternalOutbox,
  saveInternalStore,
  type PendingChange,
} from "./internal-store";

export type RecordItem = {
  id: string;
  title: string;
  detail: string;
  status: string;
  createdAt: string;
};
export type Store = Record<string, RecordItem[]>;
type CloudRow = {
  id: string;
  app_key: string;
  record_type: string;
  title: string;
  data: Record<string, unknown> | null;
  created_at: string;
};

const STORAGE_KEY = "orchestrator-workspace-v1";
const APP_KEYS: Record<string, string> = {
  creator: "creator", video: "creator", social: "creator",
  business: "business", turo: "business", airbnb: "property",
  wealth: "wealth", property: "property", factory: "factory",
  automations: "business",
};

function readLegacySnapshot(initialStore: Store): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...initialStore, ...JSON.parse(raw) } : initialStore;
  } catch {
    return initialStore;
  }
}

export function useCloudSync(initialStore: Store) {
  const supabase = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    return url && key ? createBrowserClient(url, key) : null;
  }, []);
  const [records, setRecords] = useState<Store>(initialStore);
  const [loaded, setLoaded] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState("Starting internal storage…");
  const [message, setMessage] = useState("");
  const [pendingCount, setPendingCount] = useState(0);

  // Internal storage loads first and remains usable even if Supabase is unavailable.
  useEffect(() => {
    let active = true;
    void (async () => {
      const [internal, pending] = await Promise.all([loadInternalStore(), readInternalOutbox()]);
      const snapshot = { ...initialStore, ...(internal ?? readLegacySnapshot(initialStore)) };
      for (const change of pending) {
        if (change.kind === "delete") {
          for (const key of Object.keys(snapshot)) snapshot[key] = snapshot[key].filter((item) => item.id !== change.entityId);
        } else {
          snapshot[change.module] = [...(snapshot[change.module] ?? []).filter((item) => item.id !== change.entityId), change.record];
        }
      }
      if (!active) return;
      setRecords(snapshot);
      setPendingCount(pending.length);
      setStatus("Internal storage active · offline-ready");
      setLoaded(true);
    })();
    return () => { active = false; };
  }, [initialStore]);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); }
    catch { setMessage("IndexedDB is the primary local copy; browser localStorage is full or unavailable."); }
    void saveInternalStore(records);
  }, [records, loaded]);

  useEffect(() => {
    if (!supabase) {
      setStatus("Internal storage active · cloud not configured");
      return;
    }
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setMessage("Cloud sign-in check failed. Internal storage remains available.");
      setUser(data.session?.user ?? null);
      if (!data.session?.user) setStatus("Internal storage active · sign-in optional");
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session?.user) {
        setWorkspaceId(null);
        setStatus("Internal storage active · signed out");
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  const flushPending = useCallback(async () => {
    if (!user || !workspaceId || !navigator.onLine) return;
    const pending = await readInternalOutbox();
    setPendingCount(pending.length);
    if (!pending.length) {
      setStatus("Internal + cloud storage synced");
      return;
    }
    const recordsToSync = pending
      .filter((change): change is Extract<PendingChange, { kind: "upsert" }> => change.kind === "upsert")
      .map((change) => ({
        id: change.record.id,
        module: change.module,
        title: change.record.title,
        detail: change.record.detail,
        status: change.record.status,
        createdAt: change.record.createdAt,
      }));
    const deleteIds = pending.filter((change) => change.kind === "delete").map((change) => change.entityId);
    try {
      setStatus("Syncing internal changes to cloud…");
      const response = await fetch("/api/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records: recordsToSync, deleteIds }),
      });
      if (!response.ok) throw new Error("Cloud sync returned " + response.status);
      const result = await response.json();
      await acknowledgeInternalChanges(pending.map((change) => change.entityId));
      setPendingCount(0);
      setStatus("Internal + cloud storage synced");
      setMessage(result.automationDispatch === "delivery_failed_retry_sync"
        ? "Your data is safe in both stores. Background automation delivery needs a retry."
        : "Your internal workspace is backed up to your cloud workspace.");
    } catch {
      setPendingCount((await readInternalOutbox()).length);
      setStatus("Internal storage active · cloud retry queued");
      setMessage("Your changes are safely stored on this device and queued for cloud sync. They will retry when the connection returns.");
    }
  }, [user, workspaceId]);

  // Restore the cloud copy, preserve local-only records, then queue missing records for backup.
  useEffect(() => {
    if (!supabase || !user || !loaded) return;
    let active = true;
    let connecting = false;
    async function connectCloud() {
      if (connecting || !active) return;
      connecting = true;
      try {
        setStatus("Checking cloud workspace…");
        const { data: workspace, error: workspaceError } = await supabase!
          .from("workspaces").select("id").eq("owner_id", user!.id).limit(1).maybeSingle();
        if (workspaceError) throw workspaceError;
        let resolvedWorkspace = workspace;
        if (!resolvedWorkspace) {
          const slug = "personal-" + user!.id.slice(0, 8) + "-" + crypto.randomUUID().slice(0, 8);
          const created = await supabase!.from("workspaces")
            .insert({ name: "Personal workspace", slug, owner_id: user!.id })
            .select("id").single();
          if (created.error) throw created.error;
          resolvedWorkspace = created.data;
        }

        const result = await supabase!.from("app_records")
          .select("id,app_key,record_type,title,data,created_at")
          .eq("workspace_id", resolvedWorkspace.id).is("deleted_at", null)
          .order("created_at", { ascending: true });
        if (result.error) throw result.error;

        const cloud: Store = { ...initialStore };
        const cloudIds = new Set<string>();
        for (const row of result.data as CloudRow[]) {
          cloudIds.add(row.id);
          const data = row.data ?? {};
          const module = typeof data.module === "string" ? data.module : row.record_type;
          const item: RecordItem = {
            id: row.id,
            title: row.title,
            detail: typeof data.detail === "string" ? data.detail : "",
            status: typeof data.status === "string" ? data.status : "Saved",
            createdAt: typeof data.createdAt === "string" ? data.createdAt : row.created_at,
          };
          cloud[module] = [...(cloud[module] ?? []), item];
        }

        const local = (await loadInternalStore()) ?? readLegacySnapshot(initialStore);
        const pending = await readInternalOutbox();
        const pendingIds = new Set(pending.map((change) => change.entityId));
        const merged: Store = { ...cloud };
        for (const [module, items] of Object.entries(local)) {
          for (const item of items ?? []) {
            if (!cloudIds.has(item.id) || pendingIds.has(item.id)) {
              merged[module] = [...(merged[module] ?? []).filter((entry) => entry.id !== item.id), item];
              if (!pendingIds.has(item.id) && !cloudIds.has(item.id)) {
                await queueInternalChange({ entityId: item.id, kind: "upsert", module, record: item, updatedAt: Date.now() });
              }
            }
          }
        }
        for (const change of pending) {
          if (change.kind === "delete") {
            for (const key of Object.keys(merged)) merged[key] = merged[key].filter((item) => item.id !== change.entityId);
          } else {
            merged[change.module] = [...(merged[change.module] ?? []).filter((item) => item.id !== change.entityId), change.record];
          }
        }

        if (!active) return;
        setRecords(merged);
        setWorkspaceId(resolvedWorkspace.id);
        setPendingCount((await readInternalOutbox()).length);
        setStatus("Cloud connected · internal backup active");
        setMessage("Internal storage stays available if the cloud is interrupted.");
      } catch {
        if (active) {
          setStatus("Internal storage active · cloud unavailable");
          setMessage("Cloud connection failed. Your records remain available locally and will sync when the cloud returns.");
        }
      } finally {
        connecting = false;
      }
    }
    const retryConnection = () => { void connectCloud(); };
    void connectCloud();
    window.addEventListener("online", retryConnection);
    window.addEventListener("focus", retryConnection);
    return () => {
      active = false;
      window.removeEventListener("online", retryConnection);
      window.removeEventListener("focus", retryConnection);
    };
  }, [supabase, user, loaded, initialStore]);

  useEffect(() => {
    if (!workspaceId || !user) return;
    void flushPending();
    const retry = () => { void flushPending(); };
    window.addEventListener("online", retry);
    window.addEventListener("focus", retry);
    const interval = window.setInterval(retry, 30000);
    return () => {
      window.removeEventListener("online", retry);
      window.removeEventListener("focus", retry);
      window.clearInterval(interval);
    };
  }, [workspaceId, user, flushPending]);

  const sendSignInLink = useCallback(async () => {
    if (!supabase) {
      setMessage("Internal storage works without sign-in. Configure Supabase to enable cloud backup.");
      return;
    }
    if (!email.trim()) { setMessage("Enter your email address to receive a secure sign-in link."); return; }
    setMessage("");
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin + "/auth/callback?next=/" },
    });
    if (error) {
      setStatus("Internal storage active · sign-in link failed");
      setMessage(error.message);
    } else {
      setStatus("Check your email");
      setMessage("A secure sign-in link has been sent. Your internal workspace remains available.");
    }
  }, [supabase, email]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
  }, [supabase]);

  const addRecord = useCallback(async (module: string, title: string, detail: string, defaultStatus: string) => {
    const item: RecordItem = { id: crypto.randomUUID(), title, detail, status: defaultStatus, createdAt: new Date().toISOString() };
    setRecords((prev) => ({ ...prev, [module]: [...(prev[module] ?? []), item] }));
    await queueInternalChange({ entityId: item.id, kind: "upsert", module, record: item, updatedAt: Date.now() });
    setPendingCount((await readInternalOutbox()).length);
    setStatus("Saved internally · cloud backup queued");
    await flushPending();
  }, [flushPending]);

  const removeRecord = useCallback(async (module: string, id: string) => {
    setRecords((prev) => ({ ...prev, [module]: (prev[module] ?? []).filter((item) => item.id !== id) }));
    await queueInternalChange({ entityId: id, kind: "delete", module, updatedAt: Date.now() });
    setPendingCount((await readInternalOutbox()).length);
    setStatus("Deleted internally · cloud update queued");
    await flushPending();
  }, [flushPending]);

  const updateStatus = useCallback(async (module: string, id: string, nextStatus: string) => {
    const item = records[module]?.find((entry) => entry.id === id);
    if (!item) return;
    const updated = { ...item, status: nextStatus };
    setRecords((prev) => ({ ...prev, [module]: (prev[module] ?? []).map((entry) => entry.id === id ? updated : entry) }));
    await queueInternalChange({ entityId: id, kind: "upsert", module, record: updated, updatedAt: Date.now() });
    setPendingCount((await readInternalOutbox()).length);
    setStatus("Updated internally · cloud backup queued");
    await flushPending();
  }, [records, flushPending]);

  return {
    records, setRecords, user, email, setEmail, status, message, pendingCount,
    cloudConfigured: Boolean(supabase), sendSignInLink, signOut,
    addRecord, removeRecord, updateStatus,
  };
}
