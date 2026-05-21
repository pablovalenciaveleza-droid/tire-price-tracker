'use strict';
// discover.js — descubre el link del producto EXACTO para una referencia en una tienda,
// buscando en vivo (adaptador search/<tienda>) y seleccionando solo el match exacto por
// familia (nunca aproximado).
const { pickExact } = require('./family-matcher');

const ADAPTERS = {
  larueda: require('./search/larueda'),
  alkosto: require('./search/alkosto'),
  virtualllantas: require('./search/virtualllantas'),
  tullanta: require('./search/tullanta'),
};

/**
 * @param {object} ref      { marca, medida, raiz, sufijo, aliases, ... }
 * @param {string} siteId   'larueda' | 'alkosto' | 'virtualllantas' | 'tullanta'
 * @param {Function} [searchFn]  inyectable para tests; por defecto el adaptador real
 * @returns {Promise<{url, titulo}|null>}  el producto exacto, o null si no existe
 */
async function discover(ref, siteId, searchFn) {
  const fn = searchFn || (ADAPTERS[siteId] && ADAPTERS[siteId].search);
  if (!fn) throw new Error(`Sin adaptador de búsqueda para tienda: ${siteId}`);
  const candidatos = await fn(ref.medida, ref);
  const ganador = pickExact(ref, candidatos);
  return ganador ? { url: ganador.url, titulo: ganador.titulo } : null;
}

module.exports = { discover, pickExact, ADAPTERS };
