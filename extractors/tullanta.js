const cheerio = require('cheerio');
const { parseCop, computeDiscount, detectBenefits, detectWarranty } = require('./helpers');

/**
 * Extract the offer price from JSON-LD, treating the value as a float
 * (e.g. "320943.00") and rounding to the nearest integer.
 */
function extractJsonLdPrice(html) {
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
      if (offer && offer.price != null) {
        price = Math.round(parseFloat(String(offer.price)));
        return;
      }
    }
  });
  return price;
}

function parse(html) {
  const $ = cheerio.load(html);
  const bodyText = $('body').text();

  // Discounted price from JSON-LD (canonical) — price field is a decimal like "320943.00":
  const discount = extractJsonLdPrice(html);

  // Normal/regular price: "PRECIO REGULAR" block is <span class="pr pr2"><span>$345,100</span></span>
  const normalText = $('span.pr2 span').first().text();
  let priceNormal = parseCop(normalText) || discount;

  const { priceNormal: n, priceDiscount: d, discountPct } = computeDiscount(priceNormal, discount);
  return {
    priceNormal: n,
    priceDiscount: d,
    discountPct,
    offerLabel: ($('[class*="descuento"], [class*="badge"], .onsale').first().text() || '').trim() || null,
    benefits: detectBenefits(bodyText),
    warranty: detectWarranty(bodyText),
    available: !!n,
  };
}

async function extract(url) {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9' } });
  if (!res.ok) return { available: false, status: res.status === 404 ? 'broken' : 'error' };
  return parse(await res.text());
}

module.exports = { parse, extract };
