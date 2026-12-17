import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { Snaptrade, SnaptradeAuth } from "snaptrade-typescript-sdk";
import { createSupabaseServerClient } from "./supabase/server";

export function createSnaptradeClient() {
  const clientId = process.env.SNAPTRADE_CLIENT_ID;
  const consumerKey = process.env.SNAPTRADE_CONSUMER_KEY;
  if (!clientId || !consumerKey) throw new Error("SnapTrade server credentials are not configured.");
  return new Snaptrade({ auth: SnaptradeAuth.commercialApiKey({ clientId, consumerKey }) });
}

function encryptionKey() {
  const raw = process.env.TOKEN_ENCRYPTION_KEY ?? "";
  if (!/^[0-9a-fA-F]{64}$/.test(raw)) throw new Error("TOKEN_ENCRYPTION_KEY must be a 32-byte hexadecimal value.");
  return Buffer.from(raw, "hex");
}

export function encryptSnaptradeSecret(value: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return ["v1", iv.toString("hex"), cipher.getAuthTag().toString("hex"), encrypted.toString("hex")].join(":");
}

export function decryptSnaptradeSecret(value: string) {
  const [version, ivHex, tagHex, dataHex] = value.split(":");
  if (version !== "v1" || !ivHex || !tagHex || !dataHex) throw new Error("Stored SnapTrade secret has an unsupported format.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  return Buffer.concat([decipher.update(Buffer.from(dataHex, "hex")), decipher.final()]).toString("utf8");
}

export async function getSnaptradeUser() {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return { error: "Unauthorized", status: 401 as const };
  const { data: workspace, error: workspaceError } = await supabase
    .from("workspaces").select("id").eq("owner_id", user.id).limit(1).maybeSingle();
  if (workspaceError) return { error: "Unable to load workspace.", status: 500 as const };
  if (!workspace) return { error: "Workspace not found. Sign in and finish cloud setup first.", status: 404 as const };

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return { error: "Secure server-side Supabase storage is not configured.", status: 503 as const };
  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: row, error } = await admin.from("oauth_connections")
    .select("id,account_handle,encrypted_access_token,status")
    .eq("workspace_id", workspace.id).eq("provider", "snaptrade")
    .eq("external_account_id", "snaptrade-user").maybeSingle();
  if (error) return { error: "Unable to read the encrypted brokerage connection.", status: 500 as const };
  return { user, workspaceId: workspace.id, admin, row };
}
