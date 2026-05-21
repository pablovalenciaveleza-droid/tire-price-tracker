'use strict';
/**
 * extractors/larueda.js — La Rueda (larueda.co)
 *
 * La Rueda is a Next.js / Payload CMS SPA. Product pages live at
 * https://larueda.co/tienda/<numeric-id>
 *
 * Price sources (PDP — product detail page):
 *   - discounted/current price: JSON-LD Product.offers.price  (float, e.g. 368888.1)
 *   - normal/struck price:      span.line-through              (e.g. "$ 387.333,1")
 *   - offer badge label:        span.absolute.right-3.top-3.z-10  (e.g. "5%")
 *
 * The product search API is:
 *   GET /api/products/search?ancho=<W>&serie=<S>&rin=<R>&orden=asc&limite=10&pagina=0
 *                            &tipo_vehiculo=auto&tipo_filtro=dimension
 * Product IDs from the API can be turned into URLs: /tienda/<id>
 *
 * NOTE: Continental PowerContact 2 in 185/60R14 is NOT carried by La Rueda as of
 * 2026-05-21. The nearest Continental product in that size is UltraContact (id=15604).
 * The knownUrls.larueda entry in references.js points to that product for testing.
 */

const cheerio = require('cheerio');
const {
  parseCop,
  extractJsonLdOffer,
  computeDiscount,
  detectBenefits,
  detectWarranty,
} = require('./helpers');
const { renderHtml } = require('./render');

/**
 * Parse a rendered La Rueda product-page HTML string.
 *
 * @param {string} html
 * @returns {{
 *   priceNormal: number|null,
 *   priceDiscount: number|null,
 *   discountPct: number,
 *   offerLabel: string|null,
 *   benefits: string[],
 *   warranty: string|null,
 *   available: boolean,
 * }}
 */
function parse(html) {
  const $ = cheerio.load(html);
  const bodyText = $('body').text();

  // Discounted / current price — JSON-LD is the most reliable source.
  // La Rueda uses a float like 368888.1 → round to integer.
  const discountedPrice = extractJsonLdOffer(html);

  // Normal / struck-through price — visible line-through element (e.g. "$ 387.333,1").
  // La Rueda includes a fractional centavo after the comma; strip it before parseCop
  // (which would otherwise fold the digit into the integer part).
  const normalRaw = $('span.line-through').first().text().trim().replace(/,\d+$/, '');
  const priceNormal = normalRaw ? parseCop(normalRaw) : null;

  const { priceNormal: n, priceDiscount: d, discountPct } = computeDiscount(
    priceNormal || discountedPrice,
    discountedPrice
  );

  // Offer badge label — small red badge in the top-right of the product image
  // (e.g. "5%").  The selector targets the absolute-positioned badge.
  const offerLabel =
    ($('span.absolute.right-3.top-3').first().text() ||
     $('[class*="badge"], [class*="descuento"]').first().text() ||
     '').trim() || null;

  return {
    priceNormal: n,
    priceDiscount: d,
    discountPct,
    offerLabel,
    benefits: detectBenefits(bodyText),
    warranty: detectWarranty(bodyText),
    available: !!(n || d),
  };
}

/**
 * Full extraction: render URL with Puppeteer Stealth, then parse.
 *
 * @param {string} url  — e.g. https://larueda.co/tienda/15604
 * @returns {Promise<object>}
 */
async function extract(url) {
  const { status, html } = await renderHtml(url, {
    waitFor: 'span.line-through, p.truncate',
  });
  if (status === 404) return { available: false, status: 'broken' };
  return parse(html);
}

module.exports = { parse, extract };
