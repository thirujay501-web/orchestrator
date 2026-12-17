import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "../../../../lib/supabase/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return NextResponse.json({ error: "Sign in before searching Apollo." }, { status: 401 });
  const apiKey = process.env.APOLLO_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "Apollo is not configured yet. Add APOLLO_API_KEY as a server-only Vercel environment variable." }, { status: 503 });
  const body = await request.json().catch(() => ({}));
  const titles = Array.isArray(body.titles) ? body.titles.slice(0, 10).map((v: unknown) => typeof v === "string" ? v.trim().slice(0, 80) : "").filter(Boolean) : [];
  const location = typeof body.location === "string" ? body.location.trim().slice(0, 100) : "Ontario, Canada";
  const perPage = Math.min(25, Math.max(1, Number(body.perPage) || 15));
  if (!titles.length) return NextResponse.json({ error: "Add at least one target job title." }, { status: 400 });
  if (!location) return NextResponse.json({ error: "Enter a company headquarters location." }, { status: 400 });

  const params = new URLSearchParams();
  titles.forEach((title: string) => params.append("person_titles[]", title));
  params.append("organization_locations[]", location);
  params.set("per_page", String(perPage));
  params.set("page", "1");
  const response = await fetch(`https://api.apollo.io/api/v1/mixed_people/api_search?${params.toString()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Cache-Control": "no-cache", "accept": "application/json", "x-api-key": apiKey },
    body: JSON.stringify({}),
    cache: "no-store",
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = response.status === 401 ? "Apollo rejected the API key. Check the server-side key." :
      response.status === 403 ? "This Apollo key or plan does not include People API Search." :
      response.status === 429 ? "Apollo rate limit reached. Wait before retrying." :
      "Apollo search failed. Check the API key permissions and try again.";
    return NextResponse.json({ error: message, status: response.status }, { status: response.status === 429 ? 429 : 502 });
  }
  const people = Array.isArray(result.people) ? result.people.map((person: any) => ({
    id: String(person.id ?? ""),
    firstName: String(person.first_name ?? ""),
    lastNameObfuscated: String(person.last_name_obfuscated ?? ""),
    title: String(person.title ?? ""),
    organizationName: String(person.organization?.name ?? "Unknown company"),
    organizationWebsite: String(person.organization?.website_url ?? ""),
    city: String(person.city ?? ""),
    state: String(person.state ?? ""),
    country: String(person.country ?? ""),
    hasEmail: person.has_email === true,
    hasDirectPhone: String(person.has_direct_phone ?? "No"),
  })).filter((person: any) => person.id) : [];
  return NextResponse.json({ total: Number(result.total_entries ?? people.length), people }, { headers: { "Cache-Control": "no-store" } });
}