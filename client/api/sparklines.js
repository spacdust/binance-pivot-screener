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
      const res = await fetch(url, { signal: AbortSignal.timeout(2500) });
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

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const rawSymbols = (req.query && req.query.symbols) ? String(req.query.symbols) : '';
  const rawTfs = (req.query && req.query.tfs) ? String(req.query.tfs) : '';
  let tfs = [];
  if (rawTfs) {
    tfs = [...new Set(rawTfs.split(',').map((t) => t.trim().toLowerCase()).filter((t) => ALLOWED_INTERVALS.has(t)))];
  }
  if (tfs.length === 0) {
    const tf1Raw = (req.query && req.query.tf1 ? String(req.query.tf1) : '1h').toLowerCase();
    const tf2Raw = (req.query && req.query.tf2 ? String(req.query.tf2) : '4h').toLowerCase();
    const tf1 = ALLOWED_INTERVALS.has(tf1Raw) ? tf1Raw : '1h';
    const tf2 = ALLOWED_INTERVALS.has(tf2Raw) ? tf2Raw : '4h';
    tfs = tf1 === tf2 ? [tf1] : [tf1, tf2];
  }
  const rawLimit = parseInt((req.query && req.query.limit) ? String(req.query.limit) : '40', 10);
  const limit = Math.max(10, Math.min(120, isNaN(rawLimit) ? 40 : rawLimit));

  const symbols = rawSymbols
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z0-9]{2,20}$/.test(s))
    .slice(0, 25);

  const data = {};

  await Promise.all(
    symbols.map(async (sym) => {
      const results = await Promise.all(tfs.map((tf) => fetchKlines(sym, tf, limit)));
      const entry = {};
      tfs.forEach((tf, i) => {
        entry[tf] = results[i];
      });
      data[sym] = entry;
    })
  );

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'public, max-age=20, s-maxage=30');
  return res.status(200).json({ data, timestamp: Date.now() });
}
