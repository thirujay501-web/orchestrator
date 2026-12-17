"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient, type User } from "@supabase/supabase-js";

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
    return url && key ? createClient(url, key, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    }) : null;
  }, []);
  const [records, setRecords] = useState<Store>(initialStore);
  const [loaded, setLoaded] = useState(false);
  const [loadedStorageKey, setLoadedStorageKey] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState(supabase ? "Checking sign-in…" : "Supabase environment variables missing");
  const [message, setMessage] = useState("");

  const activeStorageKey = user ? `${STORAGE_KEY}:${user.id}` : `${STORAGE_KEY}:guest`;

  useEffect(() => {
    setLoadedStorageKey(null);
    try {
      let raw = localStorage.getItem(activeStorageKey);
      // Preserve the legacy shared backup as guest-only data. Never silently
      // attach it to a newly signed-in account.
      if (!raw && !user) raw = localStorage.getItem(STORAGE_KEY);
      setRecords(raw ? { ...initialStore, ...JSON.parse(raw) } : initialStore);
    } catch {
      setMessage("Local backup could not be read.");
      setRecords(initialStore);
    }
    setLoaded(true);
    setLoadedStorageKey(activeStorageKey);
  }, [initialStore, activeStorageKey, user]);

  useEffect(() => {
    if (!loaded || loadedStorageKey !== activeStorageKey) return;
    try { localStorage.setItem(activeStorageKey, JSON.stringify(records)); } catch {
      setMessage("Local backup could not be saved.");
    }
  }, [records, loaded, loadedStorageKey, activeStorageKey]);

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

        const local: Store = { ...initialStore };
        try {
          const raw = localStorage.getItem(`${STORAGE_KEY}:${user!.id}`);
          if (raw) {
            const parsed = JSON.parse(raw) as Store;
            for (const [module, items] of Object.entries(parsed)) {
              if (Array.isArray(items)) local[module] = items;
            }
          }
        } catch { /* Keep the in-memory account backup if parsing fails. */ }

        const cloudIds = new Set((result.data as CloudRow[]).map(row => row.id));
        const pendingRows = Object.entries(local).flatMap(([module, items]) =>
          (items ?? []).filter(item => !cloudIds.has(item.id)).map(item => ({
            id: item.id,
            workspace_id: workspace.id,
            app_key: APP_KEYS[module] ?? "business",
            record_type: module,
            title: item.title,
            data: { module, detail: item.detail, status: item.status, createdAt: item.createdAt },
          }))
        );
        if (pendingRows.length) {
          const inserted = await supabase!.from("app_records").insert(pendingRows);
          if (inserted.error) throw inserted.error;
        }
        const synced = await supabase!.from("app_records")
          .select("id,app_key,record_type,title,data,created_at")
          .eq("workspace_id", workspace.id).is("deleted_at", null)
          .order("created_at", { ascending: true });
        if (synced.error) throw synced.error;

        const cloud: Store = { ...initialStore };
        for (const row of (synced.data ?? []) as CloudRow[]) {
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
          setMessage(pendingRows.length ? "Your account-specific local records were merged into the cloud workspace." : "Cloud records loaded successfully.");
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
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) {
      setStatus("Sign-in link could not be sent");
      setMessage(error.message);
    } else {
      setStatus("Check your email");
      setMessage("A secure sign-in link has been sent. Open it in this browser to activate cloud sync.");
    }
  }, [supabase, email]);

  const getAccessToken = useCallback(async () => {
    if (!supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error) { setMessage(error.message); return null; }
    if (!data.session) return null;

    const expiresAt = data.session.expires_at ?? 0;
    const refreshSoon = expiresAt > 0 && expiresAt <= Math.floor(Date.now() / 1000) + 60;
    if (refreshSoon) {
      const refreshed = await supabase.auth.refreshSession();
      if (refreshed.error) {
        setMessage("Your sign-in session expired. Sign in again to reconnect integrations.");
        return null;
      }
      return refreshed.data.session?.access_token ?? null;
    }
    return data.session.access_token;
  }, [supabase]);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) setMessage(error.message);
  }, [supabase]);

  const addRecord = useCallback(async (module: string, title: string, detail: string, defaultStatus: string) => {
    const item: RecordItem = { id: crypto.randomUUID(), title, detail, status: defaultStatus, createdAt: new Date().toLocaleDateString() };
    setRecords((prev) => ({ ...prev, [module]: [...(prev[module] ?? []), item] }));
    if (supabase && workspaceId && user) {
      const { error } = await supabase.from("app_records").insert({
        id: item.id, workspace_id: workspaceId, app_key: APP_KEYS[module] ?? "business",
        record_type: module, title, data: { module, detail, status: defaultStatus, createdAt: item.createdAt },
      });
      if (error) { setStatus("Cloud sync error"); setMessage("Record saved locally, but cloud sync failed: " + error.message); }
      else { setStatus("Synced to Supabase"); }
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
    cloudConfigured: Boolean(supabase), sendSignInLink, signOut, getAccessToken,
    addRecord, removeRecord, updateStatus,
  };
}
