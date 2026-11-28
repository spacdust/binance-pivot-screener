import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let logos = null;
function getLogos() {
  if (logos) return logos;
  const candidates = [
    path.join(__dirname, '..', 'src', 'data', 'binance-asset-logos.json'),
    path.join(__dirname, '..', '..', 'server', 'src', 'data', 'binance-asset-logos.json'),
    path.join(process.cwd(), 'client', 'src', 'data', 'binance-asset-logos.json'),
    path.join(process.cwd(), 'src', 'data', 'binance-asset-logos.json'),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) {
        logos = JSON.parse(fs.readFileSync(p, 'utf8'));
        if (logos && typeof logos === 'object') return logos;
      }
    } catch (e) {}
  }
  return {};
}

export default async function handler(req, res) {
  const symbol = (req.query && req.query.symbol) ? req.query.symbol : '';
  if (!symbol) return res.status(400).send('Missing symbol');

  const rawSymbol = symbol.toUpperCase().replace(/USDT$/, '');
  const cleanSymbol = rawSymbol.replace(/^1000+/, '');
  const allLogos = getLogos();
  const logoUrl = allLogos[rawSymbol] || allLogos[cleanSymbol];

  if (logoUrl) {
    res.setHeader('Cache-Control', 'public, max-age=604800, s-maxage=604800');
    return res.redirect(302, logoUrl);
  }

  // Fallback to CoinCap CDN
  return res.redirect(302, `https://assets.coincap.io/assets/icons/${cleanSymbol.toLowerCase()}@2x.png`);
}
