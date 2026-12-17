import type { Env } from "./env";

type JsonObject = Record<string, unknown>;
const API = "https://api.snaptrade.com";

function canonical(value: unknown): string {
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return "{" + Object.keys(obj).sort().map(k => JSON.stringify(k) + ":" + canonical(obj[k])).join(",") + "}";
  }
  return JSON.stringify(value) ?? "null";
}

function base64(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export function snapTradeConfigured(env: Env): boolean {
  return Boolean(env.SNAPTRADE_CLIENT_ID && env.SNAPTRADE_CONSUMER_KEY);
}

async function snapRequest<T>(env: Env, path: string, method = "GET", body?: JsonObject): Promise<T> {
  if (!snapTradeConfigured(env)) throw new Error("SnapTrade credentials are not configured on the backend Worker.");
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const query = new URLSearchParams({ clientId: env.SNAPTRADE_CLIENT_ID!, timestamp }).toString();
  const payload = canonical({ content: body && Object.keys(body).length ? body : null, path, query });
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(env.SNAPTRADE_CONSUMER_KEY!), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const digest = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload));
  const signature = base64(new Uint8Array(digest));
  const response = await fetch(API + path + "?" + query, {
    method,
    headers: { "Signature": signature, "Content-Type": "application/json", "Accept": "application/json" },
    body: body && Object.keys(body).length ? JSON.stringify(body) : undefined
  });
  const text = await response.text();
  if (!response.ok) {
    // Do not echo provider response bodies; they may contain account or authorization details.
    throw new Error("SnapTrade request failed (" + response.status + "). Check API key access, connection status and broker permissions.");
  }
  try { return JSON.parse(text) as T; } catch { throw new Error("SnapTrade returned an unreadable response."); }
}

function rows(value: unknown): JsonObject[] {
  if (Array.isArray(value)) return value as JsonObject[];
  if (value && typeof value === "object") {
    const obj = value as JsonObject;
    if (Array.isArray(obj.results)) return obj.results as JsonObject[];
    if (Array.isArray(obj.data)) return obj.data as JsonObject[];
  }
  return [];
}

export async function createSnapTradePortal(env: Env, broker: "WEALTHSIMPLE" | "MOOMOO") {
  const redirect = env.APP_WEB_URL ? new URL("/integrations?brokerage=connected", env.APP_WEB_URL).toString() : undefined;
  const body: JsonObject = { broker, connectionType: "trade-if-available", showCloseButton: true, locale: "en" };
  if (redirect) body.customRedirect = redirect;
  const response = await snapRequest<JsonObject>(env, "/snapTrade/login", "POST", body);
  const url = response.redirectURI ?? response.redirect_uri ?? response.loginLink;
  if (typeof url !== "string" || !url.startsWith("https://")) throw new Error("SnapTrade did not return a valid secure connection URL.");
  return { url, expiresInSeconds: 300, requestedAccess: "trade-if-available" as const };
}

export async function fetchSnapTradeSnapshot(env: Env) {
  const [accountsResponse, connectionsResponse] = await Promise.all([
    snapRequest<unknown>(env, "/accounts/all"),
    snapRequest<unknown>(env, "/authorizations")
  ]);
  const accounts = rows(accountsResponse);
  const connections = rows(connectionsResponse);
  if (accounts.length > 30) throw new Error("Too many brokerage accounts for a safe single sync. Contact support.");
  const enriched = await Promise.all(accounts.map(async account => {
    const id = typeof account.id === "string" ? account.id : "";
    if (!id) throw new Error("SnapTrade returned an account without an ID.");
    const balances = await snapRequest<unknown>(env, "/accounts/" + encodeURIComponent(id) + "/balances/v2");
    const investment = account.kind === "investment";
    const positions = investment
      ? await snapRequest<unknown>(env, "/accounts/" + encodeURIComponent(id) + "/positions/all")
      : [];
    return {
      account: {
        id,
        name: account.name ?? null,
        institutionName: account.institution_name ?? account.institutionName ?? null,
        currency: account.currency ?? null,
        kind: account.kind ?? null,
        cashOrMargin: account.cash_or_margin ?? null,
        status: account.status ?? null
      },
      balances,
      positions: rows(positions)
    };
  }));
  const safeConnections = connections.map(c => ({
    id: c.id ?? null,
    brokerageName: (c.brokerage as JsonObject | undefined)?.name ?? c.brokerage_name ?? null,
    disabled: c.disabled ?? null,
    createdDate: c.created_date ?? null
  }));
  return {
    provider: "snaptrade",
    fetchedAt: new Date().toISOString(),
    status: "provider_verified",
    connectionCount: safeConnections.length,
    accountCount: enriched.length,
    connections: safeConnections,
    accounts: enriched,
    dataFreshness: "Per-account balances include provider freshness metadata; positions may be cached depending on the SnapTrade plan and broker."
  };
}
