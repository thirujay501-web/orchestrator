"use client";

export type InternalRecord = {
  id: string;
  title: string;
  detail: string;
  status: string;
  createdAt: string;
};
export type InternalStore = Record<string, InternalRecord[]>;
export type PendingChange =
  | { entityId: string; kind: "upsert"; module: string; record: InternalRecord; updatedAt: number }
  | { entityId: string; kind: "delete"; module: string; updatedAt: number };

const DB_NAME = "orchestrator-internal";
const DB_VERSION = 1;
const SNAPSHOT_KEY = "workspace";
const OUTBOX_FALLBACK_KEY = "orchestrator-internal-outbox-v1";

function openDatabase(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  return new Promise((resolve) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("snapshots")) db.createObjectStore("snapshots", { keyPath: "key" });
      if (!db.objectStoreNames.contains("outbox")) db.createObjectStore("outbox", { keyPath: "entityId" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}

export async function loadInternalStore(): Promise<InternalStore | null> {
  const db = await openDatabase();
  if (!db) return null;
  return new Promise((resolve) => {
    const request = db.transaction("snapshots", "readonly").objectStore("snapshots").get(SNAPSHOT_KEY);
    request.onsuccess = () => { db.close(); resolve(request.result?.value ?? null); };
    request.onerror = () => { db.close(); resolve(null); };
  });
}

export async function saveInternalStore(value: InternalStore): Promise<boolean> {
  const db = await openDatabase();
  if (!db) return false;
  return new Promise((resolve) => {
    const tx = db.transaction("snapshots", "readwrite");
    tx.objectStore("snapshots").put({ key: SNAPSHOT_KEY, value });
    tx.oncomplete = () => { db.close(); resolve(true); };
    tx.onerror = tx.onabort = () => { db.close(); resolve(false); };
  });
}

export async function queueInternalChange(change: PendingChange): Promise<void> {
  const db = await openDatabase();
  if (db) {
    const persisted = await new Promise<boolean>((resolve) => {
      const tx = db.transaction("outbox", "readwrite");
      tx.objectStore("outbox").put(change);
      tx.oncomplete = () => { db.close(); resolve(true); };
      tx.onerror = tx.onabort = () => { db.close(); resolve(false); };
    });
    if (persisted) return;
  }
  try {
    const current = JSON.parse(localStorage.getItem(OUTBOX_FALLBACK_KEY) ?? "[]") as PendingChange[];
    localStorage.setItem(OUTBOX_FALLBACK_KEY, JSON.stringify([...current.filter((item) => item.entityId !== change.entityId), change]));
  } catch { /* Snapshot storage remains available as the last-resort local copy. */ }
}

export async function readInternalOutbox(): Promise<PendingChange[]> {
  const db = await openDatabase();
  if (!db) {
    try { return JSON.parse(localStorage.getItem(OUTBOX_FALLBACK_KEY) ?? "[]") as PendingChange[]; }
    catch { return []; }
  }
  return new Promise((resolve) => {
    const request = db.transaction("outbox", "readonly").objectStore("outbox").getAll();
    request.onsuccess = () => {
      db.close();
      let fallback: PendingChange[] = [];
      try { fallback = JSON.parse(localStorage.getItem(OUTBOX_FALLBACK_KEY) ?? "[]") as PendingChange[]; } catch { /* Ignore malformed fallback queue. */ }
      const combined = new Map<string, PendingChange>();
      for (const item of fallback) combined.set(item.entityId, item);
      for (const item of (request.result ?? []) as PendingChange[]) combined.set(item.entityId, item);
      resolve([...combined.values()]);
    };
    request.onerror = () => { db.close(); resolve([]); };
  });
}

export async function acknowledgeInternalChanges(entityIds: string[]): Promise<void> {
  if (!entityIds.length) return;
  const db = await openDatabase();
  if (!db) {
    try {
      const current = JSON.parse(localStorage.getItem(OUTBOX_FALLBACK_KEY) ?? "[]") as PendingChange[];
      localStorage.setItem(OUTBOX_FALLBACK_KEY, JSON.stringify(current.filter((item) => !entityIds.includes(item.entityId))));
    } catch { /* Keep pending operations if fallback storage is unavailable. */ }
    return;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction("outbox", "readwrite");
    const store = tx.objectStore("outbox");
    entityIds.forEach((id) => store.delete(id));
    tx.oncomplete = () => { db.close(); resolve(); };
    tx.onerror = tx.onabort = () => { db.close(); resolve(); };
  });
  try {
    const current = JSON.parse(localStorage.getItem(OUTBOX_FALLBACK_KEY) ?? "[]") as PendingChange[];
    localStorage.setItem(OUTBOX_FALLBACK_KEY, JSON.stringify(current.filter((item) => !entityIds.includes(item.entityId))));
  } catch { /* Keep IndexedDB as the durable primary queue. */ }
}
