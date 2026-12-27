import path from 'path';
import fs from 'fs';

let logos = null;

function loadLogos() {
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

export default async () => {
  return new Response(JSON.stringify(loadLogos()), {
    status: 200,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Content-Type': 'application/json',
      'Cache-Control': 'public, max-age=86400, s-maxage=86400',
    },
  });
};
