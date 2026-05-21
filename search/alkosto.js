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
 * @param {string} size - e.g. "215/65R16"
 * @param {object} ref  - reference object { marca, familia }
 * @returns {Promise<Array<{ titulo: string, url: string }>>}
 */
async function search(size, ref) {
  const { renderHtml } = require('../extractors/render');
  const query = `${ref.marca} ${ref.familia} ${size}`;
  const searchUrl =
    `${BASE}/search?text=` + encodeURIComponent(query);
  const { html } = await renderHtml(searchUrl, { waitFor: 'li.product__item' });
  return parseResults(html);
}

module.exports = { parseResults, search };
