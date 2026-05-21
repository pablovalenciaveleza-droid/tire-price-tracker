'use strict';
// search/tullanta.js — adapter for tullanta.com brand listing search
// parseResults: pure function, accepts HTML string of a brand page.
// search: live I/O, paginates brand pages until no more products.

const cheerio = require('cheerio');

const BASE = 'https://tullanta.com';

/**
 * Parse a single Tullanta brand-listing page.
 * Links: a[href*="llantas/continental/"] (exclude page=)
 * Name:  h2.tit inside the same .row container
 * Size:  extracted from the URL path (e.g. "/195-65-15/" → "195-65-15")
 * Titulo: h2.tit text + " " + size segment (for familyMatch sizeMatches to work)
 *
 * @param {string} html - full HTML of one brand listing page
 * @returns {Array<{ titulo: string, url: string }>}
 */
function parseResults(html) {
  const $ = cheerio.load(html);
  const seen    = new Set();
  const results = [];

  $('a[href*="llantas/continental/"]').each((_i, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    if (href.includes('page=')) return;   // skip pagination links
    if (seen.has(href)) return;           // deduplicate
    seen.add(href);

    // Extract size segment from URL (e.g. "195-65-15" from ".../195-65-15/26036")
    const parts   = href.split('/');
    // URL structure: llantas/<brand>/<model-slug>/<size>/<id>
    // size segment is 4th segment (index 3), id is last (index 4)
    const sizeSegment = parts.length >= 4 ? parts[parts.length - 2] : '';

    // Product name from h2.tit inside .row container of the same product card
    const row  = $(el).closest('.row');
    const name = row.find('h2.tit').text().trim();

    // Build titulo: name + size (size needed for sizeMatches in familyMatch)
    const titulo = name ? `${name} ${sizeSegment}` : sizeSegment;

    // Make absolute URL
    const url = href.startsWith('http') ? href : `${BASE}/${href}`;

    results.push({ titulo, url });
  });

  return results;
}

/**
 * Live search on Tullanta — paginates brand pages collecting all products.
 * @param {string} _size - tire size (unused; brand pages show all sizes)
 * @param {object} ref   - reference object { marca }
 * @returns {Promise<Array<{ titulo: string, url: string }>>}
 */
async function search(_size, ref) {
  const brand   = (ref.marca || '').toLowerCase();
  const all     = [];
  const MAX_PAGES = 30;

  for (let page = 1; page <= MAX_PAGES; page++) {
    const url = `${BASE}/llantas/${brand}?page=${page}`;
    const res  = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; tire-tracker/1.0)' },
    });
    const html   = await res.text();
    const pageResults = parseResults(html);
    if (pageResults.length === 0) break;
    all.push(...pageResults);
  }

  return all;
}

module.exports = { parseResults, search };
