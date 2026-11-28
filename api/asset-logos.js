const path = require('path');
const fs = require('fs');

let logos = null;

function loadLogos() {
  if (logos) return logos;
  const candidates = [
    path.join(__dirname, '..', 'server', 'src', 'data', 'binance-asset-logos.json'),
    path.join(__dirname, '..', 'client', 'src', 'data', 'binance-asset-logos.json'),
    path.join(process.cwd(), 'server', 'src', 'data', 'binance-asset-logos.json'),
    path.join(process.cwd(), 'client', 'src', 'data', 'binance-asset-logos.json'),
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

module.exports = (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
  res.status(200).json(loadLogos());
};
