import express from 'express';
import http from 'http';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import { WebSocketServer, WebSocket } from 'ws';
import { binanceService } from './services/binance.js';
import { dohFetch } from './services/dohFetch.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const distPath = path.resolve(__dirname, '../../client/dist');

// Process level crash guards
process.on('uncaughtException', (err) => {
  console.error('[Process] Uncaught Exception:', err.message);
});
process.on('unhandledRejection', (reason) => {
  console.error('[Process] Unhandled Rejection:', reason);
});

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Server health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    trackedCoins: binanceService.symbolsData.size,
    isBinanceWsConnected: binanceService.isWsConnected,
    isSyncing: binanceService.isSyncing,
    timestamp: Date.now()
  });
});

// Screener full list & statistics
app.get('/api/screener', (req, res) => {
  const coins = binanceService.getAllCoins();

  // Summary statistics
  const stats = {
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

  res.json({
    stats,
    data: coins,
    timestamp: Date.now()
  });
});

// Single coin detail
app.get('/api/coins/:symbol', (req, res) => {
  const symbol = req.params.symbol.toUpperCase();
  const coin = binanceService.getCoin(symbol);
  if (!coin) {
    return res.status(404).json({ error: `Symbol ${symbol} not found` });
  }
  res.json(coin);
});

const sparklineCache = new Map();
const SPARKLINE_TTL_MS = 60_000;
const ALLOWED_SPARKLINE_TFS = new Set(['1m', '5m', '15m', '30m', '1h', '4h', '1d']);

async function fetchSparklineKlines(symbol, interval, limit) {
  const key = `${symbol}:${interval}:${limit}`;
  const cached = sparklineCache.get(key);
  if (cached && Date.now() - cached.ts < SPARKLINE_TTL_MS) {
    return cached.candles;
  }
  try {
    const resp = await dohFetch(`https://fapi.binance.com/fapi/v1/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`, {
      timeoutMs: 4000,
    });
    if (resp.ok) {
      const rows = await resp.json();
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
          sparklineCache.set(key, { candles, ts: Date.now() });
          return candles;
        }
      }
    }
  } catch (e) {}
  return [];
}

app.get('/api/sparklines', async (req, res) => {
  const rawSymbols = req.query.symbols ? String(req.query.symbols) : '';
  const rawTfs = req.query.tfs ? String(req.query.tfs) : '';
  let tfs = [];
  if (rawTfs) {
    tfs = [...new Set(rawTfs.split(',').map((t) => t.trim().toLowerCase()).filter((t) => ALLOWED_SPARKLINE_TFS.has(t)))];
  }
  if (tfs.length === 0) {
    const tf1Raw = (req.query.tf1 ? String(req.query.tf1) : '1h').toLowerCase();
    const tf2Raw = (req.query.tf2 ? String(req.query.tf2) : '4h').toLowerCase();
    const tf1 = ALLOWED_SPARKLINE_TFS.has(tf1Raw) ? tf1Raw : '1h';
    const tf2 = ALLOWED_SPARKLINE_TFS.has(tf2Raw) ? tf2Raw : '4h';
    tfs = tf1 === tf2 ? [tf1] : [tf1, tf2];
  }
  const rawLimit = parseInt(req.query.limit ? String(req.query.limit) : '40', 10);
  const limit = Math.max(10, Math.min(120, isNaN(rawLimit) ? 40 : rawLimit));

  const symbols = rawSymbols
    .split(',')
    .map((s) => s.trim().toUpperCase())
    .filter((s) => /^[A-Z0-9]{2,20}$/.test(s))
    .slice(0, 25);

  const data = {};
  await Promise.all(
    symbols.map(async (sym) => {
      const results = await Promise.all(tfs.map((tf) => fetchSparklineKlines(sym, tf, limit)));
      const entry = {};
      tfs.forEach((tf, i) => {
        entry[tf] = results[i];
      });
      data[sym] = entry;
    })
  );

  res.json({ data, timestamp: Date.now() });
});

// In-memory image buffer cache for official Binance asset logos
const logoBufferCache = new Map();

// Official Binance asset logos map
app.get('/api/asset-logos', (req, res) => {
  res.json(Object.fromEntries(binanceService.assetLogos));
});

// Official Binance asset logo proxy (zero CORS, zero hotlink referer issues, RAM-cached)
app.get('/api/logo/:symbol', async (req, res) => {
  const rawSymbol = req.params.symbol.toUpperCase().replace(/USDT$/, '');
  const cleanSymbol = rawSymbol.replace(/^1000+/, '');
  const targetKey = logoBufferCache.has(rawSymbol) ? rawSymbol : cleanSymbol;

  // 1. Return from RAM cache if already downloaded
  if (logoBufferCache.has(targetKey)) {
    const cached = logoBufferCache.get(targetKey);
    res.setHeader('Content-Type', cached.contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    return res.send(cached.buffer);
  }

  // 2. Lookup logo URL (supports both 1000PEPE and PEPE)
  let logoUrl = binanceService.assetLogos.get(rawSymbol) || binanceService.assetLogos.get(cleanSymbol);
  if (!logoUrl && binanceService.assetLogos.size === 0) {
    await binanceService.fetchAssetLogos();
    logoUrl = binanceService.assetLogos.get(rawSymbol) || binanceService.assetLogos.get(cleanSymbol);
  }

  // 3. Dynamic fallback resolver for newly listed tokens
  if (!logoUrl) {
    const lower = cleanSymbol.toLowerCase();
    const candidateUrls = [
      `https://assets.coincap.io/assets/icons/${lower}@2x.png`,
      `https://public.bnbstatic.com/static/image/crypto/${lower}.png`,
      `https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/128/color/${lower}.png`
    ];

    for (const testUrl of candidateUrls) {
      try {
        const testRes = await dohFetch(testUrl, { method: 'HEAD', timeout: 2500 });
        if (testRes.ok) {
          logoUrl = testUrl;
          binanceService.assetLogos.set(rawSymbol, logoUrl);
          binanceService.assetLogos.set(cleanSymbol, logoUrl);
          break;
        }
      } catch (e) {
        // Continue to next candidate
      }
    }
  }

  if (!logoUrl) {
    return res.status(404).send('Logo not found');
  }

  try {
    const upstreamRes = await dohFetch(logoUrl, {
      timeout: 6000,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
      }
    });

    if (!upstreamRes.ok) {
      return res.status(upstreamRes.status).send('Upstream CDN error');
    }

    const contentType = upstreamRes.headers.get('content-type') || 'image/png';
    const buffer = await upstreamRes.buffer();

    logoBufferCache.set(rawSymbol, { buffer, contentType });
    logoBufferCache.set(cleanSymbol, { buffer, contentType });
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=604800, immutable');
    res.send(buffer);
  } catch (err) {
    console.warn(`[LogoProxy] Failed to fetch upstream logo for ${rawSymbol}:`, err.message);
    res.status(502).send('Error fetching upstream logo');
  }
});

// Create HTTP and WebSocket server
const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const clients = new Set();

wss.on('connection', (ws) => {
  clients.add(ws);
  console.log(`[WS] Client connected. Active clients: ${clients.size}`);

  // Send initial snapshot on connect
  const coins = binanceService.getAllCoins();
  if (coins.length > 0) {
    try {
      ws.send(JSON.stringify({
        type: 'FULL_SNAPSHOT',
        data: coins,
        timestamp: Date.now()
      }));
    } catch (e) {
      clients.delete(ws);
    }
  }

  ws.on('message', (message) => {
    try {
      const msg = JSON.parse(message.toString());
      if (msg.type === 'PING' && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'PONG', timestamp: Date.now() }));
      }
    } catch (e) {}
  });

  ws.on('close', () => {
    clients.delete(ws);
    console.log(`[WS] Client disconnected. Active clients: ${clients.size}`);
  });

  ws.on('error', (err) => {
    clients.delete(ws);
  });
});

// Broadcast Binance updates to all connected React clients
binanceService.subscribe((payload) => {
  if (clients.size === 0) return;
  const message = JSON.stringify(payload);
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      try {
        client.send(message);
      } catch (err) {
        clients.delete(client);
      }
    } else {
      clients.delete(client);
    }
  }
});

// Serve static frontend bundle if client/dist exists
if (fs.existsSync(distPath)) {
  app.use(express.static(distPath));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
    res.sendFile(path.join(distPath, 'index.html'));
  });
}

// Start server and initialize Binance service
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[Server Error] Port ${PORT} sudah digunakan oleh proses lain (EADDRINUSE). Silakan tutup aplikasi sebelumnya.`);
    process.exit(1);
  } else {
    console.error('[Server Error]:', err.message);
  }
});

server.listen(PORT, '0.0.0.0', async () => {
  console.log(`===============================================`);
  console.log(`🚀 Screener Server running on http://localhost:${PORT}`);
  console.log(`📡 WebSocket endpoint at ws://localhost:${PORT}/ws`);
  console.log(`===============================================`);
  await binanceService.init();
});
