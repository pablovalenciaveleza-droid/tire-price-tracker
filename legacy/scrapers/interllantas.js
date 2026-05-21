const { baseScrape } = require('./base-scraper');
const { SITES } = require('../config/sites');

const SITE = SITES.find((s) => s.id === 'interllantas');

async function extractFn(page) {
  await page.waitForSelector(SITE.selectors.container, { timeout: 10000 }).catch(() => {});

  return page.evaluate((sel) => {
    const items = [];
    document.querySelectorAll(sel.container).forEach((el) => {
      const priceText = el.querySelector(sel.price)?.innerText?.trim() || '';
      const promoPriceText = el.querySelector(sel.promoPrice)?.innerText?.trim() || '';
      const hasPromo = !!el.querySelector(sel.promoFlag);
      const brand = el.querySelector(sel.brand)?.innerText?.trim() || '';
      const title = el.querySelector(sel.size)?.innerText?.trim() || '';
      const link = el.querySelector('a')?.href || '';

      if (priceText) {
        items.push({ brand, title, priceText, promoPriceText, hasPromo, link });
      }
    });
    return items;
  }, SITE.selectors);
}

async function scrape(size, brands) {
  const url = SITE.searchUrlTemplate.replace('{size}', encodeURIComponent(size));
  const { results, method } = await baseScrape({
    url,
    siteId: SITE.id,
    size,
    brands,
    extractFn,
  });
  return { siteId: SITE.id, siteName: SITE.name, url, results, method, isBenchmark: true };
}

module.exports = { scrape };
