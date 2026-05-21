const cheerio = require('cheerio');

// Solo seguro para strings COP donde "." (o ",") es separador de MILES (ej. "$345.100" → 345100).
// Para precios numéricos de JSON-LD con decimales (ej. "320943.00") usa Math.round(parseFloat(s)).
function parseCop(text) {
  if (!text) return null;
  const digits = String(text).replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : null;
}

function extractJsonLdOffer(html) {
  const $ = cheerio.load(html);
  let price = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (price !== null) return;
    let data;
    try { data = JSON.parse($(el).contents().text()); } catch { return; }
    const nodes = Array.isArray(data) ? data : (data['@graph'] || [data]);
    for (const node of nodes) {
      const offers = node && node.offers;
      const offer = Array.isArray(offers) ? offers[0] : offers;
      // El precio de JSON-LD es un número (ej. "320943.00", "343920.0") con punto
      // como separador DECIMAL, no de miles → parseFloat + redondeo (no parseCop).
      if (offer && offer.price != null) { price = Math.round(parseFloat(offer.price)); return; }
    }
  });
  return price;
}

function computeDiscount(priceNormal, priceDiscount) {
  const n = priceNormal || priceDiscount || null;
  const d = priceDiscount || priceNormal || null;
  const pct = n && d && n > d ? Math.round((1 - d / n) * 100) : 0;
  return { priceNormal: n, priceDiscount: d, discountPct: pct };
}

function detectBenefits(text) {
  const t = (text || '').toLowerCase();
  const out = [];
  if (/env[ií]o\s+gratis/.test(t)) out.push('envío gratis');
  if (/instalaci[oó]n\s+gratis/.test(t)) out.push('instalación gratis');
  if (/(sin\s+intereses|meses?\s+sin|financ)/.test(t)) out.push('financiación');
  return out;
}

function detectWarranty(text) {
  const t = (text || '').toLowerCase();
  const m = t.match(/garant[ií]a[^.]*?(\d+)\s*(a[ñn]os?|km|kil[oó]metros)/);
  if (!m) return null;
  const unit = /a[ñn]/.test(m[2]) ? 'años' : 'km';
  return `${m[1]} ${unit}`;
}

module.exports = { parseCop, extractJsonLdOffer, computeDiscount, detectBenefits, detectWarranty };
