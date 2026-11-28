const path = require('path');
const fs = require('fs');

let logos = null;
function getLogos() {
  if (logos) return logos;
  try {
    logos = require('../../server/src/data/binance-asset-logos.json');
  } catch (e) {
    try {
      const p = path.join(process.cwd(), 'server', 'src', 'data', 'binance-asset-logos.json');
      logos = JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch (e2) {
      logos = {};
    }
  }
  return logos || {};
}

module.exports = async (req, res) => {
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
};
