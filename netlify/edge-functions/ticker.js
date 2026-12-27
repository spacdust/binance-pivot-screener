let cachedPayload = null;
let cachedAt = 0;

export default async (request) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const now = Date.now();
  if (cachedPayload && now - cachedAt < 1000) {
    return new Response(cachedPayload, {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  }

  const urls = [
    'https://fapi.binance.com/fapi/v1/ticker/24hr',
    'https://data-api.binance.vision/api/v3/ticker/24hr',
  ];

  let tickers = null;
  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (!res.ok) continue;
      const json = await res.json();
      if (Array.isArray(json) && json.length > 0) {
        tickers = json;
        break;
      }
    } catch (e) {}
  }

  if (!tickers) {
    return new Response(JSON.stringify({ tickers: [], timestamp: now }), {
      status: 200,
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/json',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  }

  // Compact array format: [symbol, lastPrice, quoteVolume, priceChangePercent]
  const compact = tickers
    .filter((t) => t.symbol && (t.symbol.endsWith('USDT') || t.symbol.endsWith('USDC')))
    .map((t) => [
      t.symbol,
      parseFloat(t.lastPrice || t.c || '0'),
      parseFloat(t.quoteVolume || t.q || '0'),
      parseFloat(t.priceChangePercent || t.P || '0'),
    ]);

  cachedPayload = JSON.stringify({ tickers: compact, timestamp: now });
  cachedAt = now;

  return new Response(cachedPayload, {
    status: 200,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      'Cache-Control': 'no-cache, no-store, must-revalidate',
    },
  });
};
