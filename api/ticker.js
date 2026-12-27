export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const urls = [
    'https://fapi.binance.com/fapi/v1/ticker/24hr',
    'https://data-api.binance.vision/api/v3/ticker/24hr',
  ];

  let tickers = null;
  for (const url of urls) {
    try {
      const resp = await fetch(url, { signal: AbortSignal.timeout(3000) });
      if (!resp.ok) continue;
      const json = await resp.json();
      if (Array.isArray(json) && json.length > 0) {
        tickers = json;
        break;
      }
    } catch (e) {}
  }

  const compact = (tickers || [])
    .filter((t) => t.symbol && (t.symbol.endsWith('USDT') || t.symbol.endsWith('USDC')))
    .map((t) => [
      t.symbol,
      parseFloat(t.lastPrice || t.c || '0'),
      parseFloat(t.quoteVolume || t.q || '0'),
      parseFloat(t.priceChangePercent || t.P || '0'),
    ]);

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  return res.status(200).json({ tickers: compact, timestamp: Date.now() });
}
