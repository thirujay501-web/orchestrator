import http from "node:http";
import { randomUUID, timingSafeEqual } from "node:crypto";

const PORT = Number(process.env.PORT || 8080);
const SECRET = process.env.MATCHMAKER_SECRET || "";
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "";
const TTL = Math.max(30, Number(process.env.SESSION_TTL_SECONDS || 75));
const sessions = new Map();
const tickets = new Map();
const accounts = new Map();

function authorized(req) {
  const supplied = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!SECRET || supplied.length !== SECRET.length) return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(SECRET));
}
function send(res, code, body) {
  res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*" });
  res.end(JSON.stringify(body));
}
async function readBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
}
function prune() {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.heartbeat > TTL * 1000) {
      sessions.delete(id);
      for (const [key, account] of accounts) if (account.session_id === id) accounts.delete(key);
      for (const [ticket, pending] of tickets) if (pending.session_id === id) tickets.delete(ticket);
    }
  }
  for (const [ticket, pending] of tickets) if (pending.expires_at <= now) tickets.delete(ticket);
}
async function verifySupabaseToken(token) {
  if (!SUPABASE_URL || !SUPABASE_KEY || !token) return null;
  const response = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + token }
  });
  if (!response.ok) return null;
  const user = await response.json();
  return user && user.id ? user : null;
}
async function supabaseRequest(account, path, method, body, prefer = "") {
  const headers = {
    apikey: SUPABASE_KEY,
    Authorization: "Bearer " + account.token,
    "Content-Type": "application/json"
  };
  if (prefer) headers.Prefer = prefer;
  return fetch(SUPABASE_URL + "/rest/v1/" + path, {
    method,
    headers,
    body: body === null ? undefined : JSON.stringify(body)
  });
}
const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, { "access-control-allow-origin": "*", "access-control-allow-methods": "GET,POST,DELETE,OPTIONS", "access-control-allow-headers": "authorization,content-type" });
    return res.end();
  }
  const url = new URL(req.url || "/", "http://localhost");
  prune();
  if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true, sessions: sessions.size });

  if (req.method === "GET" && url.pathname === "/sessions/find") {
    const session = [...sessions.values()].filter(s => s.players < s.capacity).sort((a,b) => a.players - b.players)[0];
    if (!session) return send(res, 404, { error: "No public sessions are available." });
    return send(res, 200, { id: session.id, host: session.host, port: session.port, players: session.players, capacity: session.capacity, region: session.region });
  }

  const ticketRoute = url.pathname.match(/^\/sessions\/([0-9a-f-]+)\/tickets$/i);
  if (req.method === "POST" && ticketRoute) {
    const session = sessions.get(ticketRoute[1]);
    if (!session) return send(res, 404, { error: "Session not found or expired." });
    if (session.players >= session.capacity) return send(res, 409, { error: "This co-op world is full." });
    const token = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    const user = await verifySupabaseToken(token);
    if (!user) return send(res, 401, { error: "Supabase account session is invalid or expired." });
    const alreadyConnected = [...accounts.values()].some(account => account.session_id === session.id && account.user_id === user.id);
    const alreadyReserved = [...tickets.values()].some(pending => pending.session_id === session.id && pending.user_id === user.id && pending.expires_at > Date.now());
    if (alreadyConnected || alreadyReserved) return send(res, 409, { error: "This account already has a player or pending join ticket in that world." });
    const ticket = randomUUID();
    tickets.set(ticket, { session_id: session.id, user_id: user.id, token, expires_at: Date.now() + 60000 });
    return send(res, 201, { ticket, expires_in: 60 });
  }

  if (!authorized(req)) return send(res, 401, { error: "Unauthorized server operation." });
  let body = {};
  try {
    body = await readBody(req);
  } catch {
    return send(res, 400, { error: "Invalid JSON body." });
  }

  if (req.method === "POST" && url.pathname === "/sessions/register") {
    const host = String(body.host || "");
    const port = Number(body.port || 0);
    const capacity = Math.min(7, Math.max(2, Number(body.capacity || 7)));
    if (!host || host.length > 253 || !Number.isInteger(port) || port < 1 || port > 65535) return send(res, 400, { error: "A reachable host and valid UDP port are required." });
    const id = randomUUID();
    sessions.set(id, { id, host, port, capacity, players: 0, region: String(body.region || "global").slice(0, 32), heartbeat: Date.now() });
    return send(res, 201, { id, heartbeat_interval_seconds: 20 });
  }

  const consumeRoute = url.pathname.match(/^\/sessions\/([0-9a-f-]+)\/tickets\/consume$/i);
  if (req.method === "POST" && consumeRoute) {
    const session = sessions.get(consumeRoute[1]);
    const ticket = tickets.get(String(body.ticket || ""));
    const peerId = Number(body.peer_id || 0);
    if (!session || !ticket || ticket.session_id !== session.id || ticket.expires_at <= Date.now() || !Number.isInteger(peerId) || peerId <= 1) return send(res, 401, { error: "Join ticket is invalid, expired or already used." });
    tickets.delete(String(body.ticket));
    accounts.set(session.id + ":" + peerId, { session_id: session.id, peer_id: peerId, user_id: ticket.user_id, token: ticket.token });
    return send(res, 200, { user_id: ticket.user_id });
  }

  const accountRoute = url.pathname.match(/^\/sessions\/([0-9a-f-]+)\/accounts\/([0-9]+)\/(load|save|leave)$/i);
  if (accountRoute && req.method === "POST") {
    const sessionId = accountRoute[1];
    const peerId = Number(accountRoute[2]);
    const action = accountRoute[3];
    const key = sessionId + ":" + peerId;
    const account = accounts.get(key);
    if (!account || !sessions.has(sessionId)) return send(res, 404, { error: "Verified player session not found." });
    if (action === "leave") {
      accounts.delete(key);
      return send(res, 200, { ok: true });
    }
    if (action === "load") {
      const [characterResponse, questResponse, inventoryResponse] = await Promise.all([
        supabaseRequest(account, "rpg_characters?select=name,level,xp,health,position_x,position_z,quest_state&limit=1", "GET", null),
        supabaseRequest(account, "rpg_quest_progress?select=progress,status&quest_key=eq.clear_the_grove&limit=1", "GET", null),
        supabaseRequest(account, "rpg_inventory?select=item_key,quantity,metadata", "GET", null)
      ]);
      if (![characterResponse, questResponse, inventoryResponse].every(response => response.ok)) return send(res, 502, { error: "Could not load verified player data from Supabase." });
      const [characters, quests, inventoryRows] = await Promise.all([characterResponse.json(), questResponse.json(), inventoryResponse.json()]);
      const character = characters[0] || { name: "Wanderer", level: 1, xp: 0, health: 100, position_x: 0, position_z: 8, quest_state: "available" };
      const quest = quests[0] || { progress: { kills: 0 }, status: "active" };
      const inventory = { items: { moss_bark: 0, iron_shard: 0, healing_tonic: 2 }, equipment: { weapon: "training_blade", armor: "trail_leathers" }, gold: 100, class_id: "warrior", story_flags: {}, guild_id: "" };
      for (const row of inventoryRows) {
        if (row.item_key === "wallet_equipment") {
          const meta = row.metadata || {};
          inventory.equipment = { weapon: meta.weapon || "training_blade", armor: meta.armor || "trail_leathers" };
          inventory.gold = Number(meta.gold ?? row.quantity ?? 100);
          inventory.class_id = meta.class_id || "warrior";
          inventory.story_flags = meta.story_flags || {};
          inventory.guild_id = meta.guild_id || "";
        } else inventory.items[row.item_key] = Number(row.quantity || 0);
      }
      return send(res, 200, { character, quest_progress: quest.progress || { kills: 0 }, inventory });
    }
    const character = body.character || {};
    const questProgress = body.quest_progress || {};
    const inventory = body.inventory || {};
    const characterRow = { ...character, user_id: account.user_id };
    const questRow = { user_id: account.user_id, quest_key: "clear_the_grove", status: Number(questProgress.kills || 0) >= 3 ? "complete" : "active", progress: questProgress };
    const gear = inventory.equipment || {};
    const wallet = { weapon: gear.weapon || "training_blade", armor: gear.armor || "trail_leathers", class_id: inventory.class_id || "warrior", gold: Math.max(0, Number(inventory.gold || 100)), story_flags: inventory.story_flags || {}, guild_id: inventory.guild_id || "" };
    const rows = [{ user_id: account.user_id, item_key: "wallet_equipment", quantity: Math.min(9999, wallet.gold), metadata: wallet }];
    for (const [itemKey, quantity] of Object.entries(inventory.items || {})) rows.push({ user_id: account.user_id, item_key: itemKey, quantity: Math.max(0, Math.min(9999, Number(quantity) || 0)), metadata: {} });
    const responses = await Promise.all([
      supabaseRequest(account, "rpg_characters?on_conflict=user_id", "POST", characterRow, "resolution=merge-duplicates,return=minimal"),
      supabaseRequest(account, "rpg_quest_progress?on_conflict=user_id,quest_key", "POST", questRow, "resolution=merge-duplicates,return=minimal"),
      supabaseRequest(account, "rpg_inventory?on_conflict=user_id,item_key", "POST", rows, "resolution=merge-duplicates,return=minimal")
    ]);
    if (!responses.every(response => response.ok)) return send(res, 502, { error: "Could not save verified player data to Supabase." });
    return send(res, 200, { ok: true });
  }

  const heartbeatRoute = url.pathname.match(/^\/sessions\/([0-9a-f-]+)\/(heartbeat|leave)$/i);
  if (heartbeatRoute && req.method === "POST") {
    const session = sessions.get(heartbeatRoute[1]);
    if (!session) return send(res, 404, { error: "Session not found or expired." });
    if (heartbeatRoute[2] === "heartbeat") {
      session.heartbeat = Date.now();
      session.players = Math.max(0, Math.min(session.capacity, Number(body.players || 0)));
      return send(res, 200, { ok: true });
    }
    sessions.delete(heartbeatRoute[1]);
    for (const [key, account] of accounts) if (account.session_id === session.id) accounts.delete(key);
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: "Not found." });
});
server.listen(PORT, "0.0.0.0", () => console.log("Sunken Grove matchmaker listening on " + PORT));
