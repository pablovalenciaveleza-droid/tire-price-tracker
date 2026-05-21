'use strict';

const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

/**
 * Renders a URL with Puppeteer Stealth and returns { status, html }.
 * Uses domcontentloaded (NOT networkidle2) because some sites never go idle.
 * Optionally waits for a CSS selector before capturing, then adds a short
 * fallback delay to allow any remaining JS-driven price injection to settle.
 *
 * @param {string} url
 * @param {{ waitFor?: string }} [options]
 * @returns {Promise<{ status: number, html: string }>}
 */
async function renderHtml(url, { waitFor } = {}) {
  const browser = await puppeteer.launch({
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage();
    await page.setUserAgent(UA);
    const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    if (waitFor) {
      await page.waitForSelector(waitFor, { timeout: 15000 }).catch(() => {});
    }
    // Short fallback delay for JS-injected prices
    await new Promise((r) => setTimeout(r, 3000));
    return { status: res ? res.status() : 0, html: await page.content() };
  } finally {
    await browser.close();
  }
}

module.exports = { renderHtml };
