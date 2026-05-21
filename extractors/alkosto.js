'use strict';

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
 * Parse a rendered Alkosto product-page HTML string.
 *
 * Price sources (PDP — product detail page):
 *   - discounted price: JSON-LD Product.offers.price  (most reliable, e.g. "343920.0")
 *   - normal/struck price: .before-price__basePrice   (e.g. "$429.900")
 *   - offer label:  .discount-label--newDesign .label-offer  (e.g. "-20%")
 *
 * Falls back gracefully: if no normal price found, priceNormal = priceDiscount
 * so that `available` stays true.
 *
 * @param {string} html
 * @returns {{
 *   priceNormal: number,
 *   priceDiscount: number,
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

  // Discounted / current price — JSON-LD is the most reliable source
  const discountedPrice = extractJsonLdOffer(html);

  // Normal / struck-through price — from the visible before-price element
  const normalRaw = $('.before-price__basePrice').first().text().trim();
  const priceNormal = normalRaw ? parseCop(normalRaw) : null;

  const { priceNormal: n, priceDiscount: d, discountPct } = computeDiscount(
    priceNormal || discountedPrice,
    discountedPrice
  );

  // Offer badge label (e.g. "-20%") — take the first one inside the PDP price block
  const offerLabel =
    ($('.price-block .label-offer').first().text() ||
     $('.discount-label--newDesign .label-offer').first().text() ||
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
 * @param {string} url
 * @returns {Promise<object>}
 */
async function extract(url) {
  const { status, html } = await renderHtml(url, {
    waitFor: '.price-alkosto, .before-price__basePrice, .price-block',
  });
  if (status === 403) return { available: false, status: 'bloqueado' };
  if (status === 404) return { available: false, status: 'broken' };
  return parse(html);
}

module.exports = { parse, extract };
