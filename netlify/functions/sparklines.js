const cache = new Map();
const CACHE_TTL_MS = 60_000;

async function fetchKlines(symbol, interval) {
  const cacheKey = `${symbol}:${interval}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.closes;
  }

  const urls = [
    `https://fapi.binance.com/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=28`,
    `https://data-api.binance.vision/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=28`,
  ];

  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
      if (!res.ok) continue;
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const closes = rows.map((r) => parseFloat(r[4])).filter((n) => !isNaN(n));
        if (closes.length > 1) {
          cache.set(cacheKey, { closes, ts: Date.now() });
          return closes;
        }
      }
    } catch (e) {}
  }
  return [];
}

export default async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const url = new URL(req.url);
  const rawSymbols = url.searchParams.get('symbols') || '';
  const symbols = rawSymbols
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z0-9]{2,20}$/.test(s))
    .slice(0, 25);

  const data = {};

  await Promise.all(
    symbols.map(async (sym) => {
      const [h1, h4] = await Promise.all([
        fetchKlines(sym, '1h'),
        fetchKlines(sym, '4h'),
      ]);
      data[sym] = { h1, h4 };
    })
  );

  return new Response(JSON.stringify({ data, timestamp: Date.now() }), {
    status: 200,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=30, s-maxage=45',
    },
  });
};
