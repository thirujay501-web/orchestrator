"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createBrowserClient } from "@supabase/ssr";
import type { User } from "@supabase/supabase-js";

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
  const [status, setStatus] = useState(supabase ? "Checking sign-in…" : "Supabase environment variables missing");
  const [message, setMessage] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setRecords({ ...initialStore, ...JSON.parse(raw) });
    } catch {
      setMessage("Local backup could not be read.");
    }
    setLoaded(true);
  }, [initialStore]);

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) setMessage(error.message);
      setUser(data.session?.user ?? null);
      if (!data.session?.user) setStatus("Sign in required");
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      if (!session?.user) {
        setWorkspaceId(null);
        setStatus("Sign in required");
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  useEffect(() => {
    if (!loaded) return;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(records)); } catch {
      setMessage("Local backup could not be saved.");
    }
  }, [records, loaded]);

  useEffect(() => {
    if (!supabase || !user) return;
    let active = true;
    async function loadCloud() {
      setStatus("Connecting to cloud database…");
      setMessage("");
      try {
        let { data: workspace, error } = await supabase!
          .from("workspaces").select("id").eq("owner_id", user!.id).limit(1).maybeSingle();
        if (error) throw error;
        if (!workspace) {
          const slug = "personal-" + user!.id.slice(0, 8) + "-" + crypto.randomUUID().slice(0, 8);
          const created = await supabase!.from("workspaces")
            .insert({ name: "Personal workspace", slug, owner_id: user!.id })
            .select("id").single();
          if (created.error) throw created.error;
          workspace = created.data;
        }
        if (!active) return;
        setWorkspaceId(workspace.id);

        const result = await supabase!.from("app_records")
          .select("id,app_key,record_type,title,data,created_at")
          .eq("workspace_id", workspace.id).is("deleted_at", null)
          .order("created_at", { ascending: true });
        if (result.error) throw result.error;

        if (result.data.length === 0) {
          let local: Store = initialStore;
          try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) local = { ...initialStore, ...JSON.parse(raw) };
          } catch { /* Keep the in-memory backup if parsing fails. */ }
          const rows = Object.entries(local).flatMap(([module, items]) =>
            (items ?? []).map((item) => ({
              id: item.id,
              workspace_id: workspace.id,
              app_key: APP_KEYS[module] ?? "business",
              record_type: module,
              title: item.title,
              data: { module, detail: item.detail, status: item.status, createdAt: item.createdAt },
            }))
          );
          if (rows.length) {
            const response = await fetch("/api/sync", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ records: rows.map((row) => ({
                id: row.id, module: row.record_type, title: row.title,
                detail: String(row.data.detail ?? ""), status: String(row.data.status ?? "open"),
                createdAt: String(row.data.createdAt ?? new Date().toISOString()),
              })) }),
            });
            if (!response.ok) throw new Error("Cloud migration failed (" + response.status + ").");
          }
          if (active) {
            setRecords(local);
            setStatus("Synced to Supabase");
            setMessage(rows.length ? "Your browser records were copied to your cloud workspace." : "Cloud workspace connected. New records will sync automatically.");
          }
          return;
        }

        const cloud: Store = { ...initialStore };
        for (const row of result.data as CloudRow[]) {
          const data = row.data ?? {};
          const module = typeof data.module === "string" ? data.module : row.record_type;
          const item: RecordItem = {
            id: row.id,
            title: row.title,
            detail: typeof data.detail === "string" ? data.detail : "",
            status: typeof data.status === "string" ? data.status : "Saved",
            createdAt: typeof data.createdAt === "string" ? data.createdAt : new Date(row.created_at).toLocaleDateString(),
          };
          cloud[module] = [...(cloud[module] ?? []), item];
        }
        if (active) {
          setRecords(cloud);
          setStatus("Synced to Supabase");
          setMessage("Cloud records loaded successfully.");
        }
      } catch (error) {
        if (active) {
          setStatus("Cloud sync error");
          setMessage(error instanceof Error ? error.message : "Could not load cloud workspace.");
        }
      }
    }
    void loadCloud();
    return () => { active = false; };
  }, [supabase, user, loaded, initialStore]);

  const sendSignInLink = useCallback(async () => {
    if (!supabase) return;
    if (!email.trim()) { setMessage("Enter your email address to receive a secure sign-in link."); return; }
    setMessage("");
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin + "/auth/callback?next=/" },
    });
    if (error) {
      setStatus("Sign-in link could not be sent");
      setMessage(error.message);
    } else {
      setStatus("Check your email");
      setMessage("A secure sign-in link has been sent. Open it in this browser to activate cloud sync.");
    }
  }, [supabase, email]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
  }, [supabase]);

  const addRecord = useCallback(async (module: string, title: string, detail: string, defaultStatus: string) => {
    const item: RecordItem = { id: crypto.randomUUID(), title, detail, status: defaultStatus, createdAt: new Date().toLocaleDateString() };
    setRecords((prev) => ({ ...prev, [module]: [...(prev[module] ?? []), item] }));
    if (supabase && workspaceId && user) {
      try {
        const response = await fetch("/api/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ records: [{
            id: item.id, module, title, detail, status: defaultStatus, createdAt: item.createdAt,
          }] }),
        });
        if (!response.ok) {
          const result = await response.json().catch(() => ({}));
          setStatus("Cloud sync error");
          setMessage("Record saved locally, but cloud sync failed: " + (result.error ?? response.statusText));
        } else {
          const result = await response.json();
          setStatus("Synced to Supabase");
          if (result.automationDispatch === "delivery_failed_retry_sync") {
            setMessage("Record synced. Background event delivery failed; retry the sync to dispatch it.");
          }
        }
      } catch {
        setStatus("Cloud sync error");
        setMessage("Record saved locally, but the cloud sync endpoint could not be reached.");
      }
    }
  }, [supabase, workspaceId, user]);

  const removeRecord = useCallback(async (module: string, id: string) => {
    setRecords((prev) => ({ ...prev, [module]: (prev[module] ?? []).filter((item) => item.id !== id) }));
    if (supabase && workspaceId && user) {
      const { error } = await supabase.from("app_records").delete().eq("id", id).eq("workspace_id", workspaceId);
      if (error) { setStatus("Cloud sync error"); setMessage("Delete did not sync: " + error.message); }
    }
  }, [supabase, workspaceId, user]);

  const updateStatus = useCallback(async (module: string, id: string, nextStatus: string) => {
    const item = records[module]?.find((entry) => entry.id === id);
    if (!item) return;
    setRecords((prev) => ({ ...prev, [module]: (prev[module] ?? []).map((entry) => entry.id === id ? { ...entry, status: nextStatus } : entry) }));
    if (supabase && workspaceId && user) {
      const { error } = await supabase.from("app_records")
        .update({ data: { module, detail: item.detail, status: nextStatus, createdAt: item.createdAt } })
        .eq("id", id).eq("workspace_id", workspaceId);
      if (error) { setStatus("Cloud sync error"); setMessage("Status change did not sync: " + error.message); }
    }
  }, [records, supabase, workspaceId, user]);

  return {
    records, setRecords, user, email, setEmail, status, message,
    cloudConfigured: Boolean(supabase), sendSignInLink, signOut,
    addRecord, removeRecord, updateStatus,
  };
}
