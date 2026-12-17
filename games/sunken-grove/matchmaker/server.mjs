import http from "node:http";
import { randomUUID, timingSafeEqual } from "node:crypto";

const PORT = Number(process.env.PORT || 8080);
const SECRET = process.env.MATCHMAKER_SECRET || "";
const TTL = Math.max(30, Number(process.env.SESSION_TTL_SECONDS || 75));
const sessions = new Map();

function authorized(req) {
  const supplied = (req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!SECRET || supplied.length !== SECRET.length) return false;
  return timingSafeEqual(Buffer.from(supplied), Buffer.from(SECRET));
}
function send(res, code, body) {
  res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store", "access-control-allow-origin": "*" });
  res.end(JSON.stringify(body));
}
function prune() {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.heartbeat > TTL * 1000 || session.players >= session.capacity) sessions.delete(id);
  }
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
    const session = [...sessions.values()].filter(s => s.players < s.capacity).sort((a,b) => b.players - a.players)[0];
    if (!session) return send(res, 404, { error: "No public sessions are available." });
    return send(res, 200, { id: session.id, host: session.host, port: session.port, players: session.players, capacity: session.capacity, region: session.region });
  }
  if (!authorized(req)) return send(res, 401, { error: "Unauthorized server operation." });
  let body = {};
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    if (chunks.length) body = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    return send(res, 400, { error: "Invalid JSON body." });
  }
  if (req.method === "POST" && url.pathname === "/sessions/register") {
    const host = String(body.host || "");
    const port = Number(body.port || 0);
    const capacity = Math.min(8, Math.max(2, Number(body.capacity || 8)));
    if (!host || host.length > 253 || !Number.isInteger(port) || port < 1 || port > 65535) return send(res, 400, { error: "A reachable host and valid UDP port are required." });
    const id = randomUUID();
    const session = { id, host, port, capacity, players: 0, region: String(body.region || "global").slice(0, 32), game: "sunken-grove", heartbeat: Date.now() };
    sessions.set(id, session);
    return send(res, 201, { id, heartbeat_interval_seconds: 20 });
  }
  const match = url.pathname.match(/^\/sessions\/([0-9a-f-]+)\/(heartbeat|leave)$/i);
  if (match && req.method === "POST") {
    const session = sessions.get(match[1]);
    if (!session) return send(res, 404, { error: "Session not found or expired." });
    if (match[2] === "heartbeat") {
      session.heartbeat = Date.now();
      session.players = Math.max(0, Math.min(session.capacity, Number(body.players || 0)));
      return send(res, 200, { ok: true });
    }
    sessions.delete(match[1]);
    return send(res, 200, { ok: true });
  }
  return send(res, 404, { error: "Not found." });
});
server.listen(PORT, "0.0.0.0", () => console.log("Sunken Grove matchmaker listening on " + PORT));
