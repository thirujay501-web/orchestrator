import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const windows = new Map<string, { start: number; count: number }>();
function allowed(ip: string) {
  const now = Date.now();
  const entry = windows.get(ip);
  if (!entry || now - entry.start > 60_000) { windows.set(ip, { start: now, count: 1 }); return true; }
  if (entry.count >= 8) return false;
  entry.count += 1;
  return true;
}
async function json<T>(url: string): Promise<T | null> {
  try {
    const response = await fetch(url, { headers: { "User-Agent": "OrchestratorCreatorResearch/1.0 (free public API aggregation)" }, signal: AbortSignal.timeout(6500), cache: "no-store" });
    if (!response.ok) return null;
    return await response.json() as T;
  } catch { return null; }
}
function clean(value: string) { return value.replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim(); }

export async function GET(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allowed(ip)) return NextResponse.json({ error: "Research limit reached. Try again in a minute." }, { status: 429 });
  const topic = (request.nextUrl.searchParams.get("topic") || "").trim().slice(0, 100);
  if (topic.length < 2) return NextResponse.json({ error: "Enter a topic with at least two characters." }, { status: 400 });
  const q = encodeURIComponent(topic);
  const [hn, gdelt, wiki, trends] = await Promise.all([
    json<{ hits?: Array<{ title?: string; url?: string; points?: number; created_at?: string }> }>(`https://hn.algolia.com/api/v1/search?query=${q}&tags=story&hitsPerPage=8`),
    json<{ articles?: Array<{ title?: string; url?: string; domain?: string; seendate?: string }> }>(`https://api.gdeltproject.org/api/v2/doc/doc?query=${q}&mode=ArtList&format=json&maxrecords=8&sort=HybridRel`),
    json<{ items?: Array<{ title?: string; description?: string; url?: string }> }>(`https://en.wikipedia.org/w/api.php?action=opensearch&search=${q}&limit=6&namespace=0&format=json&origin=*`),
    fetch("https://trends.google.com/trending/rss?geo=CA", { headers: { "User-Agent": "Mozilla/5.0 OrchestratorCreatorResearch/1.0" }, signal: AbortSignal.timeout(6500), cache: "no-store" }).then(async r => r.ok ? r.text() : "").catch(() => ""),
  ]);
  const wikiTitles = Array.isArray(wiki) ? (wiki as unknown as [string,string[],string[],string[]])[1] || [] : [];
  const wikiUrls = Array.isArray(wiki) ? (wiki as unknown as [string,string[],string[],string[]])[3] || [] : [];
  const trendTitles = [...trends.matchAll(/<title>(?:<!\[CDATA\[)?(.*?)(?:\]\]>)?<\/title>/g)].map(m => clean(m[1])).filter(t => t && t.toLowerCase() !== "daily search trends");
  const sources = [
    { id: "hacker-news", name: "Hacker News", free: true, items: (hn?.hits || []).map(x => ({ title: x.title || "Untitled discussion", url: x.url || "https://news.ycombinator.com/", detail: `${x.points ?? 0} points · ${x.created_at || "recent"}` })) },
    { id: "gdelt", name: "GDELT global news", free: true, items: (gdelt?.articles || []).map(x => ({ title: x.title || "News article", url: x.url || "https://www.gdeltproject.org/", detail: x.domain || "News coverage" })) },
    { id: "wikipedia", name: "Wikipedia discovery", free: true, items: wikiTitles.map((title, i) => ({ title, url: wikiUrls[i] || "https://wikipedia.org/", detail: "Background topic for research" })) },
    { id: "google-trends-ca", name: "Google Trends · Canada", free: true, items: trendTitles.slice(0, 8).map(title => ({ title, url: "https://trends.google.com/trending?geo=CA", detail: "Current Canada trend · validate relevance to your niche" })) },
  ];
  const available = sources.filter(s => s.items.length);
  return NextResponse.json({
    topic, generatedAt: new Date().toISOString(), sources,
    summary: `Collected ${available.reduce((n,s) => n+s.items.length,0)} public signals from ${available.length} free sources. Treat them as research leads, not verified audience demand or guaranteed viral topics.`,
    limitations: ["Public APIs may rate-limit or change availability.", "Google Trends feed is a Canada-wide trend snapshot, not a keyword-volume report.", "No platform account data, private analytics, or publishing actions are accessed."],
  }, { headers: { "Cache-Control": "no-store" } });
}
