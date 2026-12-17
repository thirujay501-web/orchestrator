import { createHmac } from "node:crypto";

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const object = value as Record<string, unknown>;
    return `{${Object.keys(object).sort().map(key => `${JSON.stringify(key)}:${canonical(object[key])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

export async function snaptradeRequest<T>(path: string, method: "GET" | "POST", body: Record<string, unknown> | null = null): Promise<T> {
  const clientId = process.env.SNAPTRADE_CLIENT_ID;
  const consumerKey = process.env.SNAPTRADE_CONSUMER_KEY;
  if (!clientId || !consumerKey) throw new Error("SnapTrade credentials are not configured.");
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const query = `clientId=${encodeURIComponent(clientId)}&timestamp=${timestamp}`;
  const signaturePayload = canonical({ content: body, path, query });
  const signature = createHmac("sha256", consumerKey).update(signaturePayload, "utf8").digest("base64");
  const response = await fetch(`https://api.snaptrade.com${path}?${query}`, {
    method,
    headers: { "Content-Type": "application/json", Signature: signature, Accept: "application/json" },
    body: method === "POST" && body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 300);
    throw new Error(`SnapTrade request failed (${response.status}). ${detail}`);
  }
  return await response.json() as T;
}
