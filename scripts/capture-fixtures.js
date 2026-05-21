// scripts/capture-fixtures.js — guarda HTML real para tests deterministas
const fs = require('node:fs');
const path = require('node:path');
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());
const { EXAMPLE } = require('../references');

const OUT = path.join(__dirname, '..', 'tests', 'fixtures');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function fetchHtml(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9' } });
  return res.text();
}
async function renderHtml(url) {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage();
    await page.setUserAgent(UA);
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 2500));
    return page.content();
  } finally { await browser.close(); }
}

(async () => {
  const jobs = [
    ['tullanta', EXAMPLE.knownUrls.tullanta, fetchHtml],
    ['virtualllantas', EXAMPLE.knownUrls.virtualllantas, fetchHtml],
    ['alkosto', EXAMPLE.knownUrls.alkosto, renderHtml],
  ];
  for (const [id, url, fn] of jobs) {
    try {
      const html = await fn(url);
      fs.writeFileSync(path.join(OUT, `${id}.html`), html, 'utf8');
      console.log(`OK ${id} (${html.length} bytes)`);
    } catch (e) { console.log(`ERR ${id}: ${e.message}`); }
  }
  console.log('La Rueda: descubrir el link en Task 9 y capturar su fixture entonces.');
})();
