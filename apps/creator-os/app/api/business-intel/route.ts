import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getJson<T>(url: string, headers: Record<string,string> = {}) {
  try {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(7000), next: { revalidate: 1800 } });
    if (!response.ok) return null;
    return await response.json() as T;
  } catch { return null; }
}

export async function GET(request: NextRequest) {
  const location = (request.nextUrl.searchParams.get("location") || "Toronto").trim().slice(0, 80);
  const base = (request.nextUrl.searchParams.get("base") || "CAD").toUpperCase();
  if (!/^[A-Z]{3}$/.test(base)) return NextResponse.json({ error: "Currency must be a three-letter code." }, { status: 400 });
  const geo = await getJson<{ results?: Array<{ name: string; latitude: number; longitude: number; country?: string; admin1?: string }> }>(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(location)}&count=1&language=en&format=json`
  );
  const place = geo?.results?.[0];
  const [weather, fx, holidays2026, holidays2027, github] = await Promise.all([
    place ? getJson<{ daily?: { time: string[]; temperature_2m_max: number[]; temperature_2m_min: number[]; precipitation_probability_max?: number[] } }>(
      `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=5&timezone=auto`
    ) : Promise.resolve(null),
    getJson<{ amount: number; base: string; date: string; rates: Record<string, number> }>(
      `https://api.frankfurter.dev/v1/latest?base=${base}&symbols=USD,EUR,GBP`
    ),
    getJson<Array<{ date: string; localName: string; name: string }>>("https://date.nager.at/api/v3/PublicHolidays/2026/CA"),
    getJson<Array<{ date: string; localName: string; name: string }>>("https://date.nager.at/api/v3/PublicHolidays/2027/CA"),
    getJson<{ full_name: string; html_url: string; stargazers_count: number; open_issues_count: number; pushed_at: string; default_branch: string }>(
      "https://api.github.com/repos/thirujay501-web/orchestrator",
      { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }
    ),
  ]);
  const today = new Date().toISOString().slice(0, 10);
  const holidays = [...(holidays2026 || []), ...(holidays2027 || [])]
    .filter(h => h.date >= today).sort((a,b) => a.date.localeCompare(b.date)).slice(0, 8);
  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    location: place ? { name: place.name, region: place.admin1 || "", country: place.country || "" } : { name: location, unavailable: true },
    weather: weather?.daily ? weather.daily.time.map((date, i) => ({
      date, highC: weather.daily!.temperature_2m_max[i], lowC: weather.daily!.temperature_2m_min[i],
      precipitationChance: weather.daily!.precipitation_probability_max?.[i] ?? null,
    })) : [],
    currency: fx ? { base: fx.base, date: fx.date, rates: fx.rates } : null,
    canadianHolidays: holidays,
    repository: github ? { name: github.full_name, url: github.html_url, stars: github.stargazers_count, openIssues: github.open_issues_count, lastPush: github.pushed_at, branch: github.default_branch } : null,
    notes: [
      "Weather is a short-range planning aid, not a guarantee; check conditions before scheduling outdoor work.",
      "Frankfurter publishes reference exchange rates, not a live executable quote.",
      "Canadian holiday data is public calendar information; confirm provincial and municipal requirements where relevant.",
      "Repository metrics are public GitHub metadata and do not expose private code or credentials."
    ]
  }, { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600" } });
}
