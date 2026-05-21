'use strict';
// search/virtualllantas.js — adapter for virtualllantas.com catalogsearch
//
// Strategy (replaces the size-listing approach which was incomplete):
//   1. Query catalogsearch with "<marca> <familia> <medida>" — returns short-slug URLs
//      (pattern: /model-name-<id>) whose product-name titles omit size/brand.
//   2. Paginate all result pages (VL serves 10-12 per page).
//   3. For each short-slug candidate, Node fetch(redirect:'follow') resolves it to
//      the canonical /llanta-<marca>-<modelo>-<medida>_<id> URL.
//   4. Derive titulo from the canonical URL slug — this includes brand+size and lets
//      family-matcher.pickExact match exactly.
//
// parseResults: pure function that accepts catalogsearch result HTML and returns
//   [{ titulo, url }] where url is the short-slug (absolute) and titulo is derived
//   from the anchor title attribute. Used by search() and by fixture-based tests.
//   Note: the titulo returned by parseResults alone does NOT contain size; size info
//   is added by search() after following the redirect to the canonical URL.

const cheerio = require('cheerio');

const BASE = 'https://www.virtualllantas.com';

/**
 * Derive a readable titulo from a canonical /llanta-* URL slug.
 * Example: "https://www.virtualllantas.com/llanta-continental-powercontact-2-205-55r16_19005"
 *   → "continental powercontact 2 205 55r16"
 *
 * @param {string} url - absolute canonical product URL
 * @returns {string}
 */
function slugToTitulo(url) {
  return url
    .replace(`${BASE}/llanta-`, '') // remove base + "/llanta-" prefix
    .replace(/_\d+$/, '')           // remove _<id> suffix
    .replace(/-/g, ' ');            // hyphens → spaces
}

/**
 * Parse VirtualLlantas catalogsearch result HTML into candidate list.
 * Links: h2.product-name a — absolute short-slug URLs, deduplicated.
 * Titulo taken from the anchor's title attribute (model name only; no size).
 *
 * NOTE: The titulo returned here does not contain brand+size.
 * The search() function resolves each URL to its canonical form to add size.
 *
 * @param {string} html - full HTML of a catalogsearch result page
 * @returns {Array<{ titulo: string, url: string }>}
 */
function parseResults(html) {
  const $ = cheerio.load(html);
  const seen = new Set();
  const results = [];

  $('h2.product-name a, .product-name a').each((_i, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    if (href.includes('#')) return;

    // Normalise to absolute URL
    const url = href.startsWith('http') ? href : `${BASE}${href}`;

    // Only include short-slug or /llanta- product links (skip nav/category links)
    if (
      !url.startsWith(BASE) ||
      url.includes('/catalogsearch/') ||
      url.includes('/compra-') ||
      url.includes('/comprar-') ||
      url.includes('/promociones') ||
      url.includes('/movilidad') ||
      url.includes('/credito') ||
      url.includes('/servitecas') ||
      url.includes('/programa')
    ) return;

    if (seen.has(url)) return;
    seen.add(url);

    // Take titulo from title attribute (model name), or text content
    const titulo = ($(el).attr('title') || $(el).text()).trim();
    results.push({ titulo, url });
  });

  return results;
}

/**
 * Build the catalogsearch query string from a reference object.
 * Uses marca + familia + medida for maximum specificity.
 *
 * @param {string} size - e.g. "205/55R16"
 * @param {object} ref  - { marca, familia, ... }
 * @returns {string} query
 */
function buildQuery(size, ref) {
  const parts = [];
  if (ref && ref.marca) parts.push(ref.marca);
  if (ref && ref.familia) parts.push(ref.familia);
  if (size) parts.push(size);
  return parts.join(' ');
}

/**
 * Fetch all pages of a catalogsearch query and return raw candidates.
 * Returns an array of { titulo, url } where url is still the short slug.
 *
 * @param {string} query
 * @returns {Promise<Array<{ titulo, url }>>}
 */
async function fetchAllPages(query) {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
  const headers = { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9' };

  const allCandidates = [];
  const seenUrls = new Set();

  // Start with page 1
  const baseUrl = `${BASE}/catalogsearch/result/?q=${encodeURIComponent(query)}`;
  const res1 = await fetch(baseUrl, { headers });
  const html1 = await res1.text();
  const page1Items = parseResults(html1);
  for (const item of page1Items) {
    if (!seenUrls.has(item.url)) {
      seenUrls.add(item.url);
      allCandidates.push(item);
    }
  }

  // Check for additional pages and fetch them
  const $ = cheerio.load(html1);
  const pageLinks = new Set();
  $('a[href*="?p="], a[href*="&p="]').each((_i, el) => {
    const href = $(el).attr('href') || '';
    const m = href.match(/[?&]p=(\d+)/);
    if (m) pageLinks.add(parseInt(m[1], 10));
  });

  for (const pageNum of [...pageLinks].sort((a, b) => a - b)) {
    if (pageNum <= 1) continue;
    const pageUrl = `${BASE}/catalogsearch/result/index/?p=${pageNum}&q=${encodeURIComponent(query)}`;
    const res = await fetch(pageUrl, { headers });
    const html = await res.text();
    const items = parseResults(html);
    for (const item of items) {
      if (!seenUrls.has(item.url)) {
        seenUrls.add(item.url);
        allCandidates.push(item);
      }
    }
  }

  return allCandidates;
}

/**
 * Resolve a short-slug URL to its canonical /llanta-* URL by following the redirect.
 * Returns the canonical URL and a titulo derived from it (includes brand+size).
 * Returns null if the URL does not redirect to a /llanta-* canonical URL.
 *
 * @param {string} url - short-slug URL (e.g. https://www.virtualllantas.com/powercontact-2-19005)
 * @returns {Promise<{ titulo: string, url: string } | null>}
 */
async function resolveCanonical(url) {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': UA },
      redirect: 'follow',
    });
    if (!res.ok) return null;

    const finalUrl = res.url;

    // If already canonical (/llanta-), derive titulo directly
    if (finalUrl.includes('/llanta-')) {
      return { titulo: slugToTitulo(finalUrl), url: finalUrl };
    }

    // If it's a /catalog/product/view/id/<id>/ URL, derive titulo from it
    if (finalUrl.includes('/catalog/product/view/')) {
      // Still need to handle this case — but since fetch follows all redirects
      // and this endpoint eventually resolves to /llanta-, check if we can get it
      // by re-checking the final URL
      return { titulo: slugToTitulo(finalUrl), url: finalUrl };
    }

    // Fallback: couldn't resolve to canonical; skip
    return null;
  } catch (_e) {
    return null;
  }
}

/**
 * Live search on VirtualLlantas — uses catalogsearch with marca+familia+medida.
 * Follows short-slug redirects to canonical /llanta-* URLs so that
 * family-matcher.pickExact has brand+size in the titulo to match against.
 *
 * @param {string} size - e.g. "205/55R16"
 * @param {object} ref  - { marca, familia, raiz, sufijo, aliases, ... }
 * @returns {Promise<Array<{ titulo: string, url: string }>>}
 */
async function search(size, ref) {
  const query = buildQuery(size, ref);
  const rawCandidates = await fetchAllPages(query);

  // Resolve each short-slug to its canonical URL (adds brand+size to titulo)
  const resolved = await Promise.all(
    rawCandidates.map(async (c) => {
      // If URL already contains /llanta-, it's already canonical
      if (c.url.includes('/llanta-')) {
        return { titulo: slugToTitulo(c.url), url: c.url };
      }
      return resolveCanonical(c.url);
    })
  );

  return resolved.filter(Boolean);
}

module.exports = { parseResults, search, slugToTitulo, buildQuery };
