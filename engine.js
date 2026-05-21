'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { loadReferencias } = require('./referencias');
const { loadCatalog, saveCatalog } = require('./catalog');
const { discover } = require('./discover');

const EXTRACTORS = {
  larueda: require('./extractors/larueda'),
  alkosto: require('./extractors/alkosto'),
  virtualllantas: require('./extractors/virtualllantas'),
  tullanta: require('./extractors/tullanta'),
};
const SITES = ['virtualllantas', 'tullanta', 'larueda', 'alkosto'];
const LINKS_PATH = path.join(__dirname, 'data', 'links.json');     // caché de links del motor
const RESULTS_PATH = path.join(__dirname, 'data', 'resultados.json');

function refKey(ref) { return `${ref.medida}|${ref.marca}|${ref.familia}`; }

function vsPct(price, pvp) {
  if (!price || !pvp) return null;
  const d = (price / pvp - 1) * 100;
  return `${d >= 0 ? '+' : ''}${d.toFixed(1)}%`;
}

function resultFrom(data, url, titulo, ref) {
  const precio = data.priceDiscount || data.priceNormal || null;
  return {
    found: true,
    priceNormal: data.priceNormal || null,
    priceDiscount: data.priceDiscount || null,
    discountPct: data.discountPct || 0,
    offerLabel: data.offerLabel || null,
    benefits: data.benefits || [],
    warranty: data.warranty || null,
    url,
    tituloEncontrado: titulo,
    vsInterllantas: vsPct(precio, ref.pvpInterllantas),
    status: 'exacto',
  };
}

// deps (inyectable en tests): { discover, extractors }
async function processSite(ref, siteId, cachedLink, deps = {}) {
  const _discover = deps.discover || discover;
  const _extract = (deps.extractors || EXTRACTORS)[siteId].extract;

  let url = cachedLink && cachedLink.url;
  let titulo = cachedLink && cachedLink.titulo;

  if (!url) {
    const found = await _discover(ref, siteId);
    if (!found) return { found: false, status: 'no_encontrado' };
    url = found.url; titulo = found.titulo;
  }

  let data;
  try {
    data = await _extract(url);
  } catch (e) {
    return { found: false, url, titulo, status: 'error', error: e.message };
  }

  // Link cacheado cayó / no disponible → re-buscar una vez (autocorrección)
  if (data.available === false) {
    if (data.status === 'bloqueado') return { found: false, url, titulo, status: 'bloqueado' };
    const again = await _discover(ref, siteId);
    if (!again) return { found: false, status: 'no_encontrado' };
    try {
      const data2 = await _extract(again.url);
      if (data2.available === false) return { found: false, url: again.url, titulo: again.titulo, status: data2.status === 'bloqueado' ? 'bloqueado' : 'no_encontrado' };
      return resultFrom(data2, again.url, again.titulo, ref);
    } catch (e) {
      return { found: false, url: again.url, titulo: again.titulo, status: 'error', error: e.message };
    }
  }
  return resultFrom(data, url, titulo, ref);
}

async function run({ refs, filtro, linksPath = LINKS_PATH, resultsPath = RESULTS_PATH, deps } = {}) {
  let seleccion = refs || loadReferencias();
  if (filtro) seleccion = seleccion.filter(filtro);
  const links = loadCatalog(linksPath);
  const resultados = {};

  for (const ref of seleccion) {
    const key = refKey(ref);
    const tiendas = {};
    for (const siteId of SITES) {
      const cached = links[key] && links[key][siteId];
      const res = await processSite(ref, siteId, cached, deps);
      tiendas[siteId] = { ...res, lastChecked: new Date().toISOString() };
      if (res.found && res.url) {
        links[key] = links[key] || {};
        links[key][siteId] = { url: res.url, titulo: res.tituloEncontrado };
      }
      console.log(`[${ref.familia} ${ref.medida}][${siteId}] ${res.status}${res.found ? ' $' + (res.priceDiscount || res.priceNormal) : ''}`);
    }
    resultados[key] = {
      ref: { marca: ref.marca, familia: ref.familia, medida: ref.medida },
      pvpInterllantas: ref.pvpInterllantas,
      tiendas,
    };
  }

  saveCatalog(linksPath, links);
  fs.writeFileSync(resultsPath, JSON.stringify(resultados, null, 2), 'utf8');
  return resultados;
}

module.exports = { run, processSite, resultFrom, vsPct, refKey, SITES, LINKS_PATH, RESULTS_PATH };
