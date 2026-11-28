const path = require('path');
const fs = require('fs');

let logos = null;

function loadLogos() {
  if (logos) return logos;
  try {
    logos = require('../server/src/data/binance-asset-logos.json');
    return logos;
  } catch (e) {
    try {
      const p = path.join(process.cwd(), 'server', 'src', 'data', 'binance-asset-logos.json');
      logos = JSON.parse(fs.readFileSync(p, 'utf8'));
      return logos;
    } catch (e2) {
      return {};
    }
  }
}

module.exports = (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=86400');
  res.status(200).json(loadLogos());
};
