'use strict';
// search/virtualllantas.js — adapter for virtualllantas.com Magento size listing
// parseResults: pure function, accepts HTML string.
// search: live I/O, fetches size listing page with UA header.

const cheerio = require('cheerio');

const BASE = 'https://www.virtualllantas.com';

/**
 * Derive a readable titulo from a /llanta-* URL slug.
 * Example: "https://www.virtualllantas.com/llanta-falken-sincera-sn832i-195-65r15_31783"
 *   → "falken sincera sn832i 195 65r15"
 *
 * @param {string} url - absolute product URL
 * @returns {string}
 */
function slugToTitulo(url) {
  return url
    .replace(`${BASE}/llanta-`, '')  // remove base + "/llanta-" prefix
    .replace(/_\d+$/, '')            // remove _<id> suffix
    .replace(/-/g, ' ');             // hyphens → spaces
}

/**
 * Parse VirtualLlantas Magento size listing HTML into candidate list.
 * Links: a[href*="/llanta-"] — absolute, no # anchors, deduplicated.
 * Titulo derived from URL slug (name + size).
 *
 * @param {string} html - full HTML of size listing page
 * @returns {Array<{ titulo: string, url: string }>}
 */
function parseResults(html) {
  const $ = cheerio.load(html);
  const seen    = new Set();
  const results = [];

  $('a[href*="/llanta-"]').each((_i, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    if (href.includes('#')) return;     // skip fragment anchors

    // Normalise to absolute URL
    const url = href.startsWith('http') ? href : `${BASE}${href}`;

    if (seen.has(url)) return;          // deduplicate
    seen.add(url);

    // Derive titulo from slug
    const titulo = slugToTitulo(url);
    results.push({ titulo, url });
  });

  return results;
}

/**
 * Live search on VirtualLlantas — fetches the size listing page.
 * URL pattern: /llantas-<W>-<S>r<R>/ (e.g. 195/65R15 → /llantas-195-65r15/)
 *
 * @param {string} size - e.g. "195/65R15"
 * @param {object} _ref - reference object (unused; listing is by size)
 * @returns {Promise<Array<{ titulo: string, url: string }>>}
 */
async function search(size, _ref) {
  // Build path: "195/65R15" → "llantas-195-65r15"
  const path = 'llantas-' + size.toLowerCase().replace('/', '-').replace('r', 'r');
  const url  = `${BASE}/${path}/`;
  const res  = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; tire-tracker/1.0)' },
  });
  const html = await res.text();
  return parseResults(html);
}

module.exports = { parseResults, search };
