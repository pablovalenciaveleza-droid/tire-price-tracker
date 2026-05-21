/**
 * Base scraper — estrategia de 3 intentos:
 *  1. Puppeteer Stealth  (headless Chrome, evasión de bot-detection)
 *  2. Apify fallback     (si Puppeteer falla por bloqueo/CAPTCHA)
 *  3. Claude Vision      (screenshot → claude-sonnet-4-6 extrae datos)
 */

require('dotenv').config();
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
const axios = require('axios');
const Anthropic = require('@anthropic-ai/sdk');

puppeteer.use(StealthPlugin());

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0',
];

function randomUA() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

/**
 * Intento 1: Puppeteer Stealth
 * @param {string} url
 * @param {Function} extractFn  async (page) => rawResults[]
 */
async function scrapeWithPuppeteer(url, extractFn) {
  let browser;
  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
    });
    const page = await browser.newPage();
    await page.setUserAgent(randomUA());
    await page.setExtraHTTPHeaders({ 'Accept-Language': 'es-CO,es;q=0.9' });
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 30000 });
    const results = await extractFn(page);
    return results;
  } finally {
    if (browser) await browser.close();
  }
}

/**
 * Intento 2: Apify Web Scraper actor via REST API
 * @param {string} url
 * @param {string} siteId  para identificar el sitio en el resultado
 */
async function scrapeWithApify(url, siteId) {
  const token = process.env.APIFY_TOKEN;
  if (!token) throw new Error('APIFY_TOKEN no configurado');

  // Lanza el actor apify/web-scraper con una función mínima de extracción
  const runRes = await axios.post(
    `https://api.apify.com/v2/acts/apify~web-scraper/runs?token=${token}`,
    {
      startUrls: [{ url }],
      pageFunction: `async function pageFunction(context) {
        const $ = context.jQuery;
        const items = [];
        $('[class*="product"],[class*="item"]').each(function() {
          const el = $(this);
          items.push({
            title: el.find('[class*="title"],[class*="name"]').first().text().trim(),
            price: el.find('[class*="price"]').first().text().trim(),
            url: el.find('a').first().attr('href') || context.request.url,
          });
        });
        return items;
      }`,
      maxCrawlPages: 1,
    },
    { timeout: 60000 },
  );

  const runId = runRes.data.data.id;

  // Espera a que termine (polling simple)
  for (let i = 0; i < 20; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    const statusRes = await axios.get(
      `https://api.apify.com/v2/acts/apify~web-scraper/runs/${runId}?token=${token}`,
    );
    if (statusRes.data.data.status === 'SUCCEEDED') break;
  }

  const datasetRes = await axios.get(
    `https://api.apify.com/v2/acts/apify~web-scraper/runs/${runId}/dataset/items?token=${token}`,
  );
  return datasetRes.data.flat();
}

/**
 * Intento 3: Claude Vision — screenshot + prompt estructurado
 * @param {string} url
 * @param {string} size   medida buscada (ej. '185/60R14')
 * @param {string[]} brands marcas de interés
 */
async function scrapeWithClaudeVision(url, size, brands) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY no configurado');

  // Toma screenshot con Puppeteer (sin stealth esta vez, solo para capturar)
  let screenshotBase64;
  let browser;
  try {
    const vanilla = require('puppeteer');
    browser = await vanilla.launch({ headless: 'new', args: ['--no-sandbox'] });
    const page = await browser.newPage();
    await page.setViewport({ width: 1280, height: 900 });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
    screenshotBase64 = (await page.screenshot({ encoding: 'base64', fullPage: false }));
  } finally {
    if (browser) await browser.close();
  }

  const client = new Anthropic({ apiKey });
  const prompt = `Eres un extractor de precios de llantas.
Analiza esta captura de pantalla de una tienda de llantas colombiana.
Busca productos de la medida ${size} de las marcas: ${brands.join(', ')}.

Devuelve SOLO un array JSON con este formato (sin markdown, sin explicación):
[
  {
    "brand": "Nombre de la marca",
    "size": "medida exacta",
    "price": 123456,
    "promo": true/false,
    "promoPrice": 110000 o null,
    "title": "título completo del producto"
  }
]

Si no encuentras productos relevantes, devuelve [].`;

  const response = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'image', source: { type: 'base64', media_type: 'image/png', data: screenshotBase64 } },
          { type: 'text', text: prompt },
        ],
      },
    ],
  });

  const text = response.content[0].text.trim();
  try {
    return JSON.parse(text);
  } catch {
    // Intenta extraer JSON del texto si Claude añadió algún comentario
    const match = text.match(/\[[\s\S]*\]/);
    return match ? JSON.parse(match[0]) : [];
  }
}

/**
 * Punto de entrada principal del base scraper.
 * Ejecuta los 3 intentos en cascada.
 *
 * @param {object} options
 * @param {string}   options.url        URL completa de búsqueda
 * @param {string}   options.siteId     Identificador del sitio
 * @param {string}   options.size       Medida buscada
 * @param {string[]} options.brands     Marcas de interés
 * @param {Function} options.extractFn  async (page) => rawResults[]  (para Puppeteer)
 * @returns {Promise<{ results: any[], method: string }>}
 */
async function baseScrape({ url, siteId, size, brands, extractFn }) {
  // Intento 1 — Puppeteer Stealth
  try {
    console.log(`  [${siteId}] Intento 1: Puppeteer Stealth → ${url}`);
    const results = await scrapeWithPuppeteer(url, extractFn);
    if (results && results.length > 0) {
      console.log(`  [${siteId}] ✓ Puppeteer OK (${results.length} resultados)`);
      return { results, method: 'puppeteer' };
    }
    console.log(`  [${siteId}] Puppeteer: 0 resultados — intentando Apify`);
  } catch (err) {
    console.warn(`  [${siteId}] Puppeteer falló: ${err.message} — intentando Apify`);
  }

  // Intento 2 — Apify
  if (process.env.APIFY_TOKEN) {
    try {
      console.log(`  [${siteId}] Intento 2: Apify → ${url}`);
      const results = await scrapeWithApify(url, siteId);
      if (results && results.length > 0) {
        console.log(`  [${siteId}] ✓ Apify OK (${results.length} resultados)`);
        return { results, method: 'apify' };
      }
      console.log(`  [${siteId}] Apify: 0 resultados — intentando Claude Vision`);
    } catch (err) {
      console.warn(`  [${siteId}] Apify falló: ${err.message} — intentando Claude Vision`);
    }
  }

  // Intento 3 — Claude Vision
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      console.log(`  [${siteId}] Intento 3: Claude Vision → ${url}`);
      const results = await scrapeWithClaudeVision(url, size, brands);
      console.log(`  [${siteId}] ✓ Claude Vision OK (${results.length} resultados)`);
      return { results, method: 'claude_vision' };
    } catch (err) {
      console.warn(`  [${siteId}] Claude Vision falló: ${err.message}`);
    }
  }

  console.error(`  [${siteId}] ✗ Todos los métodos fallaron para ${url}`);
  return { results: [], method: 'none' };
}

module.exports = { baseScrape };
