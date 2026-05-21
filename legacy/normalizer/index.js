/**
 * Normalizer — convierte resultados crudos de cada scraper al formato estándar:
 * {
 *   site       : string   — id del sitio
 *   siteName   : string   — nombre legible
 *   brand      : string   — marca detectada (puede ser vacía si no se identifica)
 *   size       : string   — medida objetivo (185/60R14)
 *   price      : number   — precio en COP (entero)
 *   currency   : 'COP'
 *   promo      : boolean  — ¿tiene promoción/precio tachado?
 *   promoPrice : number|null — precio original (antes del descuento) si aplica
 *   title      : string   — título completo del producto
 *   url        : string   — URL del producto
 *   scrapedAt  : string   — ISO timestamp
 *   method     : string   — método de scraping usado
 * }
 */

const dayjs = require('dayjs');
const { ALL_BRANDS } = require('../config/brands');

/**
 * Extrae un número entero de un string de precio colombiano.
 * Ej: "$ 185.000" → 185000   |  "COP 1,850,000" → 1850000
 */
function parsePrice(text) {
  if (!text) return null;
  // Elimina símbolos de moneda, espacios, letras
  const cleaned = text.replace(/[^\d.,]/g, '');
  if (!cleaned) return null;

  // Formato colombiano: separador de miles = punto, decimal = coma
  // Ej: "185.000" o "1.850.000"
  // Elimina puntos y comas (si el número no tiene decimales significativos)
  const number = parseInt(cleaned.replace(/[.,]/g, ''), 10);
  return isNaN(number) ? null : number;
}

/**
 * Intenta detectar la marca a partir del título del producto.
 */
function detectBrand(title, rawBrand) {
  if (rawBrand) {
    // Normalizar mayúsculas
    const upper = rawBrand.trim().toUpperCase();
    const found = ALL_BRANDS.find((b) => upper.includes(b.toUpperCase()));
    if (found) return found;
  }
  if (title) {
    const upper = title.toUpperCase();
    const found = ALL_BRANDS.find((b) => upper.includes(b.toUpperCase()));
    if (found) return found;
  }
  return rawBrand || '';
}

/**
 * Normaliza un único resultado crudo.
 * Acepta tanto el formato de Puppeteer ({ priceText, promoPriceText, hasPromo, title, brand, link })
 * como el de Claude Vision ({ price, promoPrice, promo, title, brand, size, url }).
 */
function normalizeItem({ raw, siteId, siteName, size, url, method, scrapedAt }) {
  // Claude Vision ya devuelve números; Puppeteer devuelve strings
  const price = typeof raw.price === 'number'
    ? raw.price
    : parsePrice(raw.priceText);

  const promoPrice = typeof raw.promoPrice === 'number'
    ? raw.promoPrice
    : parsePrice(raw.promoPriceText);

  const promo = raw.promo ?? raw.hasPromo ?? (promoPrice !== null && promoPrice > 0);

  const brand = detectBrand(raw.title || raw.name || '', raw.brand || '');

  return {
    site: siteId,
    siteName,
    brand,
    size,
    price,
    currency: 'COP',
    promo,
    promoPrice: promoPrice || null,
    title: raw.title || raw.name || '',
    url: raw.link || raw.url || url,
    scrapedAt,
    method,
  };
}

/**
 * Normaliza todos los resultados de un scraper.
 * @param {object} scraperOutput  { siteId, siteName, url, results, method }
 * @param {string} size           medida buscada
 * @returns {object[]}            array de ítems normalizados (filtra precios nulos)
 */
function normalize(scraperOutput, size) {
  const { siteId, siteName, url, results, method } = scraperOutput;
  const scrapedAt = dayjs().toISOString();

  return results
    .map((raw) => normalizeItem({ raw, siteId, siteName, size, url, method, scrapedAt }))
    .filter((item) => item.price !== null && item.price > 0);
}

module.exports = { normalize, parsePrice, detectBrand };
