import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 60;

const ROOT = "https://pro-api.coinmarketcap.com/public-api";

async function cmc(path: string) {
  const response = await fetch(`${ROOT}${path}`, {
    headers: { Accept: "application/json" },
    next: { revalidate: 60 },
  });
  if (!response.ok) throw new Error(`CoinMarketCap returned ${response.status}`);
  const json = await response.json();
  if (json.status?.error_code && json.status.error_code !== 0) {
    throw new Error(json.status.error_message || "CoinMarketCap request failed");
  }
  return json.data;
}

export async function GET() {
  try {
    const [globalResult, listingsResult, sentimentResult] = await Promise.allSettled([
      cmc("/v1/global-metrics/quotes/latest?convert=USD"),
      cmc("/v3/cryptocurrency/listings/latest?start=1&limit=25&convert=USD"),
      cmc("/v3/fear-and-greed/latest"),
    ]);

    if (globalResult.status === "rejected" && listingsResult.status === "rejected") {
      throw new Error("CoinMarketCap public market endpoints are temporarily unavailable.");
    }

    const global = globalResult.status === "fulfilled" ? globalResult.value : null;
    const listings = listingsResult.status === "fulfilled" ? listingsResult.value : [];
    const sentiment = sentimentResult.status === "fulfilled" ? sentimentResult.value : null;
    const quote = (item: any) => item?.quote?.USD ?? item?.quote?.usd ?? {};
    const market = global?.quote?.USD ?? global?.quote?.usd ?? {};

    return NextResponse.json({
      source: "CoinMarketCap public API",
      fetchedAt: new Date().toISOString(),
      global: {
        totalMarketCap: market.total_market_cap ?? null,
        totalVolume24h: market.total_volume_24h ?? null,
        marketCapChange24h: market.total_market_cap_yesterday_percentage_change ?? market.total_market_cap_change_24h ?? null,
        btcDominance: global?.btc_dominance ?? null,
        ethDominance: global?.eth_dominance ?? null,
        activeCryptocurrencies: global?.active_cryptocurrencies ?? null,
        activeExchanges: global?.active_exchanges ?? null,
      },
      sentiment: Array.isArray(sentiment) ? sentiment[0] : sentiment,
      coins: (Array.isArray(listings) ? listings : []).map((coin: any) => ({
        id: coin.id,
        name: coin.name,
        symbol: coin.symbol,
        cmcRank: coin.cmc_rank,
        price: quote(coin).price ?? null,
        marketCap: quote(coin).market_cap ?? null,
        volume24h: quote(coin).volume_24h ?? null,
        change1h: quote(coin).percent_change_1h ?? null,
        change24h: quote(coin).percent_change_24h ?? null,
        change7d: quote(coin).percent_change_7d ?? null,
        circulatingSupply: coin.circulating_supply ?? null,
      })),
      warnings: [
        ...(globalResult.status === "rejected" ? ["Global market metrics are temporarily unavailable."] : []),
        ...(listingsResult.status === "rejected" ? ["Coin rankings are temporarily unavailable."] : []),
        ...(sentimentResult.status === "rejected" ? ["Fear & Greed sentiment is temporarily unavailable."] : []),
      ],
    }, { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=300" } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unable to load crypto market data." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
