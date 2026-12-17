import { createClient } from "@supabase/supabase-js";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import type { RequestAuth } from "../_lib/auth";

export type ValuEdgeResource = "market-data" | "trading";
const ISSUER = "https://axmttnzfvzsfhcruhmce.supabase.co/auth/v1";
const RESOURCES: Record<ValuEdgeResource,string> = {
  "market-data": "https://valuedge.app/mcp/market-data",
  trading: "https://valuedge.app/mcp/trading",
};
const CLIENT_ID = process.env.VALUEDGE_OAUTH_CLIENT_ID || "ddd49fea-6345-4f66-8687-4735b599e220";

export function createValuEdgeAdmin() {
  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Server-side Supabase service credentials are missing in Vercel.");
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

function encryptionKey() {
  const encoded = process.env.VALUEDGE_TOKEN_ENCRYPTION_KEY;
  if (!encoded) throw new Error("VALUEDGE_TOKEN_ENCRYPTION_KEY is missing from Vercel.");
  const key = Buffer.from(encoded.trim(), "base64");
  if (key.length !== 32) throw new Error("VALUEDGE_TOKEN_ENCRYPTION_KEY must decode to 32 bytes.");
  return key;
}

export function encryptValuEdgeSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [iv.toString("base64"), cipher.getAuthTag().toString("base64"), ciphertext.toString("base64")].join(".");
}

export function decryptValuEdgeSecret(value: string) {
  const [iv, tag, ciphertext] = value.split(".");
  if (!iv || !tag || !ciphertext) throw new Error("Stored ValuEdge credential is malformed.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64")), decipher.final()]).toString("utf8");
}

export function hashValuEdgeState(value: string) {
  return createHash("sha256").update(value).digest("base64url");
}

export function makeValuEdgeRedirectUri() {
  const appUrl = process.env.APP_WEB_URL || "https://orchestrator2.vercel.app";
  return new URL("/integrations/valuedge/callback", appUrl).toString();
}

export async function getWorkspaceId(auth: RequestAuth) {
  let { data, error } = await auth.supabase.from("workspaces")
    .select("id").eq("owner_id", auth.user.id).limit(1).maybeSingle();
  if (error) throw new Error("Could not load your Orchestrator workspace.");
  if (!data) {
    const slug = "personal-" + auth.user.id.slice(0, 8) + "-" + randomBytes(4).toString("hex");
    const created = await auth.supabase.from("workspaces")
      .insert({ name: "Personal workspace", slug, owner_id: auth.user.id })
      .select("id").single();
    if (created.error || !created.data) throw new Error("Could not create your Orchestrator workspace.");
    data = created.data;
  }
  return data.id;
}

async function exchangeToken(form: URLSearchParams) {
  const response = await fetch(ISSUER + "/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: form.toString(),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  const raw = await response.text();
  if (!response.ok) throw new Error("ValuEdge OAuth token exchange failed (" + response.status + "). Reconnect and retry.");
  try { return JSON.parse(raw) as Record<string, unknown>; }
  catch { throw new Error("ValuEdge returned an invalid OAuth token response."); }
}

export async function refreshValuEdgeAccessToken(workspaceId: string, resource: ValuEdgeResource) {
  const admin = createValuEdgeAdmin();
  const { data: row, error } = await admin.from("oauth_connections")
    .select("id,encrypted_access_token,encrypted_refresh_token,expires_at,status")
    .eq("workspace_id", workspaceId).eq("provider", "valuedge")
    .eq("external_account_id", resource).maybeSingle();
  if (error) throw new Error("Could not read the saved ValuEdge connection.");
  if (!row || row.status !== "connected" || !row.encrypted_access_token) throw new Error("Connect ValuEdge " + resource + " from the Integrations page first.");
  const expiry = row.expires_at ? new Date(row.expires_at).getTime() : 0;
  if (expiry > Date.now() + 90_000) return decryptValuEdgeSecret(row.encrypted_access_token);
  if (!row.encrypted_refresh_token) throw new Error("ValuEdge access expired. Reconnect this resource.");
  const refreshToken = decryptValuEdgeSecret(row.encrypted_refresh_token);
  const token = await exchangeToken(new URLSearchParams({
    grant_type: "refresh_token",
    client_id: CLIENT_ID,
    refresh_token: refreshToken,
    resource: RESOURCES[resource],
  }));
  if (typeof token.access_token !== "string" || typeof token.expires_in !== "number") {
    throw new Error("ValuEdge refresh response was incomplete. Reconnect this resource.");
  }
  const expiresAt = new Date(Date.now() + Math.max(60, token.expires_in - 60) * 1000).toISOString();
  const update = await admin.from("oauth_connections").update({
    encrypted_access_token: encryptValuEdgeSecret(token.access_token),
    encrypted_refresh_token: typeof token.refresh_token === "string" ? encryptValuEdgeSecret(token.refresh_token) : row.encrypted_refresh_token,
    expires_at: expiresAt,
    scopes: String(token.scope || "").split(/\\s+/).filter(Boolean),
    status: "connected",
    updated_at: new Date().toISOString(),
  }).eq("id", row.id);
  if (update.error) throw new Error("ValuEdge refreshed, but the secure token record could not be updated.");
  return token.access_token;
}

export async function completeValuEdgeOAuth(code: string, state: string) {
  if (code.length > 4096 || state.length > 512) throw new Error("Invalid ValuEdge OAuth callback.");
  const admin = createValuEdgeAdmin();
  const stateHash = hashValuEdgeState(state);
  const { data: stateRow, error: stateError } = await admin.from("valuedge_oauth_states")
    .select("state_hash,user_id,workspace_id,resource,code_verifier_ciphertext")
    .eq("state_hash", stateHash).gt("expires_at", new Date().toISOString()).maybeSingle();
  if (stateError || !stateRow) throw new Error("ValuEdge OAuth state is invalid or expired. Start the connection again.");
  const resource = stateRow.resource as ValuEdgeResource;
  const verifier = decryptValuEdgeSecret(stateRow.code_verifier_ciphertext);
  const token = await exchangeToken(new URLSearchParams({
    grant_type: "authorization_code",
    client_id: CLIENT_ID,
    code,
    redirect_uri: makeValuEdgeRedirectUri(),
    code_verifier: verifier,
    resource: RESOURCES[resource],
  }));
  if (typeof token.access_token !== "string" || typeof token.refresh_token !== "string" || typeof token.expires_in !== "number") {
    throw new Error("ValuEdge did not return refreshable credentials. Reconnect with offline access enabled.");
  }
  const expiresAt = new Date(Date.now() + Math.max(60, token.expires_in - 60) * 1000).toISOString();
  const payload = {
    workspace_id: stateRow.workspace_id,
    provider: "valuedge",
    account_handle: resource === "market-data" ? "ValuEdge Market Data" : "ValuEdge Trading Tools",
    external_account_id: resource,
    scopes: String(token.scope || "openid profile offline_access").split(/\\s+/).filter(Boolean),
    encrypted_access_token: encryptValuEdgeSecret(token.access_token),
    encrypted_refresh_token: encryptValuEdgeSecret(token.refresh_token),
    expires_at: expiresAt,
    status: "connected",
    updated_at: new Date().toISOString(),
  };
  const existing = await admin.from("oauth_connections").select("id")
    .eq("workspace_id", stateRow.workspace_id).eq("provider", "valuedge")
    .eq("external_account_id", resource).maybeSingle();
  if (existing.error) throw new Error("Could not check the existing ValuEdge connection.");
  const saved = existing.data
    ? await admin.from("oauth_connections").update(payload).eq("id", existing.data.id)
    : await admin.from("oauth_connections").insert(payload);
  if (saved.error) throw new Error("ValuEdge connected, but the encrypted account record could not be saved.");
  await admin.from("valuedge_oauth_states").delete().eq("state_hash", stateHash);
  return { resource, expiresAt };
}
