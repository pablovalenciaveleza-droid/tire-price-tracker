'use strict';
// search/tullanta.js — adaptador del listado de marca de tullanta.com.
// Tu Llanta no tiene búsqueda de texto: hay que paginar /llantas/<marca>?page=N.
// Optimización: el catálogo de una marca se descarga UNA sola vez por proceso
// (caché en memoria) y se reutiliza para todas las referencias de esa marca.
const cheerio = require('cheerio');

const BASE = 'https://tullanta.com';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

/**
 * Parsea una página de listado de marca de Tu Llanta.
 * Links: a[href*="llantas/continental/"] (excluye page=); nombre: h2.tit del mismo .row;
 * la medida va en la URL (.../<ancho-perfil-rin>/<id>) → se anexa al título para sizeMatches.
 * @param {string} html
 * @returns {Array<{ titulo: string, url: string }>}
 */
function parseResults(html) {
  const $ = cheerio.load(html);
  const seen = new Set();
  const results = [];

  $('a[href*="llantas/continental/"]').each((_i, el) => {
    const href = $(el).attr('href');
    if (!href) return;
    if (href.includes('page=')) return;
    if (seen.has(href)) return;
    seen.add(href);

    const parts = href.split('/');
    const sizeSegment = parts.length >= 4 ? parts[parts.length - 2] : '';
    const row = $(el).closest('.row');
    const name = row.find('h2.tit').text().trim();
    const titulo = name ? `${name} ${sizeSegment}` : sizeSegment;
    const url = href.startsWith('http') ? href : `${BASE}/${href}`;
    results.push({ titulo, url });
  });

  return results;
}

// Caché en memoria por marca (se descarga una vez por proceso).
const _catalogos = new Map();

async function fetchCatalogo(brand, { maxPages = 30 } = {}) {
  if (_catalogos.has(brand)) return _catalogos.get(brand);
  const all = [];
  const seen = new Set();
  for (let page = 1; page <= maxPages; page++) {
    let html;
    try {
      const res = await fetch(`${BASE}/llantas/${brand}?page=${page}`, {
        headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9' },
      });
      if (!res.ok) break;
      html = await res.text();
    } catch {
      break;
    }
    const nuevos = parseResults(html).filter((i) => !seen.has(i.url));
    if (nuevos.length === 0) break; // fin: página vacía o repetida
    nuevos.forEach((i) => seen.add(i.url));
    all.push(...nuevos);
  }
  _catalogos.set(brand, all);
  return all;
}

/**
 * Devuelve todos los candidatos Continental (del catálogo cacheado).
 * pickExact filtrará por medida + familia.
 */
async function search(_size, ref) {
  const brand = (ref.marca || '').toLowerCase();
  return fetchCatalogo(brand);
}

function _resetCache() { _catalogos.clear(); }

module.exports = { parseResults, search, fetchCatalogo, _resetCache };
