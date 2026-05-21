'use strict';
// search/larueda.js — adapter for larueda.co product search
// parseResults: pure function, accepts JSON object from La Rueda API.
// search: live I/O, fetches from API with size triplet params.

const { sizeTriplet } = require('../matcher');

const BASE = 'https://larueda.co';

/**
 * Build a candidate titulo from a La Rueda API product object.
 * The Modelo feature provides a readable name (e.g. "CrossContact LX25"),
 * but may be abbreviated (e.g. "ATR" instead of "CrossContact ATR").
 * We include brand.name + modelo + original title so that:
 *   - Full-model entries match via the familyRegex path
 *   - Abbreviated entries (e.g. CCATR) remain available for alias matching
 *
 * @param {object} product - La Rueda API product object
 * @returns {string} titulo suitable for familyMatch / pickExact
 */
function buildTitulo(product) {
  const modeloFeature = (product.features || []).find(
    (f) => f.label === 'Modelo'
  );
  const modelo  = modeloFeature ? modeloFeature.description : '';
  const brand   = (product.brand && product.brand.name) || '';
  const title   = product.title || '';

  // Combine brand + readable modelo + abbreviated title
  // e.g. "CONTINENTAL CrossContact LX25 215/65R16 98H FR CCLX25"
  // or   "CONTINENTAL ATR 215/65R16 98H FR CCATR"
  return [brand, modelo, title].filter(Boolean).join(' ');
}

/**
 * Parse La Rueda API JSON response into candidate list.
 * @param {{ products: Array }} data - parsed API JSON
 * @returns {Array<{ titulo: string, url: string }>}
 */
function parseResults(data) {
  const products = (data && data.products) || [];
  return products.map((p) => ({
    titulo: buildTitulo(p),
    url:    `${BASE}/tienda/${p.id}`,
  }));
}

/**
 * Live search on La Rueda for a given tire size.
 * @param {string} size - e.g. "215/65R16"
 * @param {object} _ref - reference object (unused here; La Rueda API filters by size)
 * @returns {Promise<Array<{ titulo: string, url: string }>>}
 */
async function search(size, _ref) {
  const triplet = sizeTriplet(size);
  if (!triplet) return [];
  const [ancho, serie, rin] = triplet.split('-');
  const url =
    `${BASE}/api/products/search?ancho=${ancho}&serie=${serie}&rin=${rin}` +
    `&tipo_filtro=dimension&tipo_vehiculo=auto&orden=asc&limite=20&pagina=0`;
  const res  = await fetch(url);
  const json = await res.json();
  return parseResults(json);
}

module.exports = { parseResults, search };
