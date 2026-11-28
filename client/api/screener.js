import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let cachedCoins = null;

function loadCoins() {
  if (cachedCoins && cachedCoins.length > 0) return cachedCoins;
  const candidates = [
    path.join(__dirname, '..', 'src', 'data', 'screener-cache.json'),
    path.join(__dirname, '..', '..', 'server', 'src', 'data', 'screener-cache.json'),
    path.join(process.cwd(), 'client', 'src', 'data', 'screener-cache.json'),
    path.join(process.cwd(), 'src', 'data', 'screener-cache.json'),
    path.join(process.cwd(), 'server', 'src', 'data', 'screener-cache.json'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        cachedCoins = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (Array.isArray(cachedCoins) && cachedCoins.length > 0) return cachedCoins;
      }
    } catch (e) {}
  }
  return [];
}

function calculateStats(coins) {
  return {
    total: coins.length,
    under5pct24h: coins.filter(c => c?.changes?.h24 != null && Math.abs(c.changes.h24) < 5).length,
    under2pct24h: coins.filter(c => c?.changes?.h24 != null && Math.abs(c.changes.h24) < 2).length,
    areaP: coins.filter(c => c.pivotStatus?.condition === 'AREA_P').length,
    r1ToR2: coins.filter(c => c.pivotStatus?.condition === 'R1_TO_R2').length,
    r2ToR3: coins.filter(c => c.pivotStatus?.condition === 'R2_TO_R3').length,
    r3ToR4: coins.filter(c => c.pivotStatus?.condition === 'R3_TO_R4').length,
    r1ToP: coins.filter(c => c.pivotStatus?.condition === 'R1_TO_P').length,
    s1ToS2: coins.filter(c => c.pivotStatus?.condition === 'S1_TO_S2').length,
    s2ToS3: coins.filter(c => c.pivotStatus?.condition === 'S2_TO_S3').length,
    s3ToS4: coins.filter(c => c.pivotStatus?.condition === 'S3_TO_S4').length,
    s1ToP: coins.filter(c => c.pivotStatus?.condition === 'S1_TO_P').length,
    aboveR2: coins.filter(c => c.pivotStatus?.condition === 'ABOVE_R2' || c.pivotStatus?.condition === 'R2_TO_R3' || c.pivotStatus?.condition === 'R3_TO_R4' || c.pivotStatus?.condition === 'ABOVE_R3' || c.pivotStatus?.condition === 'ABOVE_R4').length,
    aboveR3: coins.filter(c => c.pivotStatus?.condition === 'ABOVE_R3' || c.pivotStatus?.condition === 'R3_TO_R4' || c.pivotStatus?.condition === 'ABOVE_R4').length,
    aboveR4: coins.filter(c => c.pivotStatus?.condition === 'ABOVE_R4').length,
    belowS2: coins.filter(c => c.pivotStatus?.condition === 'BELOW_S2' || c.pivotStatus?.condition === 'S2_TO_S3' || c.pivotStatus?.condition === 'S3_TO_S4' || c.pivotStatus?.condition === 'BELOW_S3' || c.pivotStatus?.condition === 'BELOW_S4').length,
    belowS3: coins.filter(c => c.pivotStatus?.condition === 'BELOW_S3' || c.pivotStatus?.condition === 'S3_TO_S4' || c.pivotStatus?.condition === 'BELOW_S4').length,
    belowS4: coins.filter(c => c.pivotStatus?.condition === 'BELOW_S4').length,
    confluence3tf: coins.filter(c => c.pivotStatus && c.pivotStatus1h && c.pivotStatus5m && (c.pivotStatus.condition === c.pivotStatus1h.condition && c.pivotStatus.condition === c.pivotStatus5m.condition)).length,
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const rawCoins = loadCoins();
  const coins = rawCoins.map(c => ({
    ...c,
    changes: c.changes ? { ...c.changes } : {}
  }));

  // Refresh live prices from Binance REST API (support both vision mirror and fapi)
  try {
    const urls = [
      'https://data-api.binance.vision/api/v3/ticker/24hr',
      'https://fapi.binance.com/fapi/v1/ticker/24hr'
    ];

    const fetchTicker = async (url) => {
      const res = await fetch(url, { signal: AbortSignal.timeout(2800) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    };

    let tickers = null;
    try {
      tickers = await Promise.any(urls.map(u => fetchTicker(u)));
    } catch (e) {
      // Both failed, will use cached
    }

    if (Array.isArray(tickers)) {
      const tickerMap = new Map();
      for (const t of tickers) {
        tickerMap.set(t.symbol, t);
      }
      for (const coin of coins) {
        const t = tickerMap.get(coin.symbol);
        if (t) {
          const p = parseFloat(t.lastPrice || t.c);
          const q = parseFloat(t.quoteVolume || t.q);
          const ch = parseFloat(t.priceChangePercent || t.P || 0);
          if (!isNaN(p) && p > 0) coin.price = p;
          if (!isNaN(q) && q > 0) coin.volume24h = q;

          const b = coin.baselines || {};
          const calcChange = (openVal, oldVal = 0) => {
            if (!openVal || openVal === 0) return oldVal;
            return Number((((coin.price - openVal) / openVal) * 100).toFixed(2));
          };

          if (coin.changes) {
            if (!isNaN(ch)) coin.changes.h24 = Number(ch.toFixed(2));
            for (let m = 1; m <= 55; m++) {
              if (b[`open${m}m`]) {
                coin.changes[`m${m}`] = calcChange(b[`open${m}m`], coin.changes[`m${m}`]);
              }
            }
            for (let k = 1; k <= 24; k++) {
              if (b[`open${k}h`]) {
                coin.changes[`h${k}`] = calcChange(b[`open${k}h`], coin.changes[`h${k}`]);
              }
            }
          }
        }
      }
    }
  } catch (err) {
    // Fall back smoothly to cached prices
  }

  const stats = calculateStats(coins);

  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  return res.status(200).json({
    stats,
    data: coins,
    timestamp: Date.now()
  });
}
