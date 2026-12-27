const cache = new Map();
const CACHE_TTL_MS = 60_000;
const ALLOWED_INTERVALS = new Set(['1m', '5m', '15m', '30m', '1h', '4h', '1d']);

async function fetchKlines(symbol, interval, limit) {
  const cacheKey = `${symbol}:${interval}:${limit}`;
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return cached.candles;
  }

  const urls = [
    `https://fapi.binance.com/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
    `https://data-api.binance.vision/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`,
  ];

  for (const url of urls) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(2800) });
      if (!res.ok) continue;
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length > 0) {
        const candles = rows
          .map((r) => [
            parseFloat(r[1]),
            parseFloat(r[2]),
            parseFloat(r[3]),
            parseFloat(r[4]),
          ])
          .filter((c) => c.every((n) => !isNaN(n)));
        if (candles.length > 1) {
          cache.set(cacheKey, { candles, ts: Date.now() });
          return candles;
        }
      }
    } catch (e) {}
  }
  return [];
}

export default async (request) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
  };

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const url = new URL(request.url);
  const rawSymbols = url.searchParams.get('symbols') || '';
  const tf1Raw = (url.searchParams.get('tf1') || '1h').toLowerCase();
  const tf2Raw = (url.searchParams.get('tf2') || '4h').toLowerCase();
  const tf1 = ALLOWED_INTERVALS.has(tf1Raw) ? tf1Raw : '1h';
  const tf2 = ALLOWED_INTERVALS.has(tf2Raw) ? tf2Raw : '4h';
  const rawLimit = parseInt(url.searchParams.get('limit') || '40', 10);
  const limit = Math.max(10, Math.min(120, isNaN(rawLimit) ? 40 : rawLimit));

  const symbols = rawSymbols
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z0-9]{2,20}$/.test(s))
    .slice(0, 25);

  const data = {};

  await Promise.all(
    symbols.map(async (sym) => {
      if (tf1 === tf2) {
        const c1 = await fetchKlines(sym, tf1, limit);
        data[sym] = { [tf1]: c1 };
      } else {
        const [c1, c2] = await Promise.all([
          fetchKlines(sym, tf1, limit),
          fetchKlines(sym, tf2, limit),
        ]);
        data[sym] = { [tf1]: c1, [tf2]: c2 };
      }
    })
  );

  return new Response(JSON.stringify({ data, timestamp: Date.now() }), {
    status: 200,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=20, s-maxage=30',
    },
  });
};
