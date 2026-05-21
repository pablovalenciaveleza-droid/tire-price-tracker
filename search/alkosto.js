'use strict';
// search/alkosto.js — adapter for alkosto.com Algolia product search
// parseResults: pure function, accepts HTML string (rendered Algolia page).
// search: live I/O, uses renderHtml (Puppeteer) to get the page.

const cheerio = require('cheerio');

const BASE = 'https://www.alkosto.com';

/**
 * Parse Alkosto rendered HTML (Algolia results) into candidate list.
 * Cards: li.product__item
 * Title: h3.product__item__top__title
 * Link:  a[href*="/p/"] — make absolute with BASE, strip query string
 *
 * @param {string} html - full rendered HTML
 * @returns {Array<{ titulo: string, url: string }>}
 */
function parseResults(html) {
  const $ = cheerio.load(html);
  const results = [];

  $('li.product__item').each((_i, el) => {
    const titulo = $(el).find('h3.product__item__top__title').text().trim();
    const rawHref = $(el).find('a[href*="/p/"]').attr('href');
    if (!titulo || !rawHref) return;

    // Strip query params and make absolute
    const url = BASE + rawHref.split('?')[0];
    results.push({ titulo, url });
  });

  return results;
}

/**
 * Live search on Alkosto using Puppeteer (renderHtml).
 *
 * Strategy: two-phase to maximise exact-size coverage.
 *   Phase 1 — `marca + medida` query: Algolia returns only the brand's tires
 *             at that exact size (1–5 cards, very precise). If any cards come
 *             back, return them — pickExact will select the right family.
 *   Phase 2 — `medida only` fallback: if phase 1 returns 0 results (brand not
 *             indexed under that size combination) we fetch the broader size-only
 *             page (up to 25 candidates) so pickExact still has a chance.
 *
 * Evidence (probe 2026-05-21):
 *   - "Continental 215/65R16" → 2 Continental cards (LX2, VanContact 100)
 *   - "Continental 195/65R15" → 1 Continental card (PremiumContact 2)
 *   - Brand+family+size was diluting Algolia ranking: for LX25/215/65R16 it
 *     returned only 1 card (the LX2, wrong family). The new strategy returns
 *     every Continental at the exact size so pickExact can discriminate.
 *
 * @param {string} size - e.g. "215/65R16"
 * @param {object} ref  - reference object { marca, familia }
 * @returns {Promise<Array<{ titulo: string, url: string }>>}
 */
async function search(size, ref) {
  const { renderHtml } = require('../extractors/render');

  // Phase 1: brand + size — precise Continental-only results
  const q1 = `${ref.marca} ${size}`;
  const url1 = `${BASE}/search?text=` + encodeURIComponent(q1);
  const { html: html1 } = await renderHtml(url1, { waitFor: 'li.product__item' });
  const phase1 = parseResults(html1);
  if (phase1.length > 0) return phase1;

  // Phase 2 fallback: size only — broader pool, pickExact will filter
  const url2 = `${BASE}/search?text=` + encodeURIComponent(size);
  const { html: html2 } = await renderHtml(url2, { waitFor: 'li.product__item' });
  return parseResults(html2);
}

module.exports = { parseResults, search };
