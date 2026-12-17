import { NextRequest, NextResponse } from "next/server";
import { authenticateRequest } from "../../_lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const windows = new Map<string, { start: number; count: number }>();
function allowed(userId: string) {
  const now = Date.now();
  const current = windows.get(userId);
  if (!current || now - current.start >= 60_000) {
    windows.set(userId, { start: now, count: 1 });
    return true;
  }
  if (current.count >= 8) return false;
  current.count += 1;
  return true;
}

export async function POST(request: NextRequest) {
  const auth = await authenticateRequest(request);
  if (!auth) return NextResponse.json({ error: "Sign in to use Apollo prospect research." }, { status: 401 });
  if (!allowed(auth.user.id)) return NextResponse.json({ error: "Apollo search limit reached. Try again in a minute." }, { status: 429 });

  const apiKey = process.env.APOLLO_API_KEY || process.env.Apollo_Master_Key || process.env.MasterKeyApollo;
  if (!apiKey) return NextResponse.json({ error: "Apollo API key is not configured on the server." }, { status: 503 });

  let body: { keywords?: string; titles?: string[]; locations?: string[]; page?: number };
  try { body = await request.json(); } catch {
    return NextResponse.json({ error: "Invalid JSON request." }, { status: 400 });
  }
  const keywords = typeof body.keywords === "string" ? body.keywords.trim().slice(0, 120) : "";
  const titles = Array.isArray(body.titles) ? body.titles.filter((v): v is string => typeof v === "string").slice(0, 5).map(v => v.trim().slice(0, 80)).filter(Boolean) : [];
  const locations = Array.isArray(body.locations) ? body.locations.filter((v): v is string => typeof v === "string").slice(0, 5).map(v => v.trim().slice(0, 80)).filter(Boolean) : [];
  const page = Number.isInteger(body.page) ? Math.min(100, Math.max(1, Number(body.page))) : 1;
  if (!keywords && !titles.length && !locations.length) {
    return NextResponse.json({ error: "Add keywords, job titles or locations to search." }, { status: 400 });
  }

  try {
    const upstream = await fetch("https://api.apollo.io/api/v1/mixed_people/api_search", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", accept: "application/json", "x-api-key": apiKey },
      body: JSON.stringify({ q_keywords: keywords || undefined, person_titles: titles.length ? titles : undefined, person_locations: locations.length ? locations : undefined, page, per_page: 10 }),
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    });
    if (!upstream.ok) {
      const detail = (await upstream.text().catch(() => "")).slice(0, 240);
      const status = upstream.status === 429 ? 429 : upstream.status === 401 || upstream.status === 403 ? 503 : 502;
      return NextResponse.json({ error: status === 503 ? "Apollo rejected the configured key or endpoint permissions. Check the key's people-search scope and account eligibility." : status === 429 ? "Apollo rate limit reached. Try again later." : "Apollo search is temporarily unavailable.", providerStatus: upstream.status, detail }, { status });
    }
    const data = await upstream.json();
    const people = Array.isArray(data.people) ? data.people.slice(0, 10).map((person: any) => ({
      id: typeof person.id === "string" ? person.id : "",
      firstName: typeof person.first_name === "string" ? person.first_name : "",
      lastNameObfuscated: typeof person.last_name_obfuscated === "string" ? person.last_name_obfuscated : "",
      title: typeof person.title === "string" ? person.title : "",
      organization: typeof person.organization?.name === "string" ? person.organization.name : "",
      website: typeof person.organization?.website_url === "string" ? person.organization.website_url : "",
      hasEmail: person.has_email === true,
      hasCity: person.has_city === true,
      hasCountry: person.has_country === true,
    })) : [];
    return NextResponse.json({ total: Number(data.total_entries) || people.length, page, people, source: "Apollo People API Search", note: "Search results do not include email addresses or phone numbers. No contact was saved and no outreach was sent." }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Could not reach Apollo. No contacts were saved and no outreach was sent." }, { status: 502 });
  }
}
