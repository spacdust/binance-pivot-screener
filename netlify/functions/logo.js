import path from 'path';
import fs from 'fs';

let logos = null;

function getLogos() {
  if (logos) return logos;
  const candidates = [
    path.join(process.cwd(), 'client', 'src', 'data', 'binance-asset-logos.json'),
    path.join(process.cwd(), 'server', 'src', 'data', 'binance-asset-logos.json'),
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

export default async (req) => {
  const url = new URL(req.url);
  const symbol = url.searchParams.get('symbol') || '';
  if (!symbol) {
    return new Response('Missing symbol', { status: 400 });
  }

  const rawSymbol = symbol.toUpperCase().replace(/USDT$/, '');
  const cleanSymbol = rawSymbol.replace(/^1000+/, '');
  const allLogos = getLogos();
  const logoUrl = allLogos[rawSymbol] || allLogos[cleanSymbol];

  if (logoUrl) {
    return new Response(null, {
      status: 302,
      headers: {
        Location: logoUrl,
        'Cache-Control': 'public, max-age=604800, s-maxage=604800',
      },
    });
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: `https://assets.coincap.io/assets/icons/${cleanSymbol.toLowerCase()}@2x.png`,
    },
  });
};
