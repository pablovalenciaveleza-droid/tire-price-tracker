const fs = require('node:fs');
const path = require('node:path');

const DEFAULT_PATH = path.join(__dirname, 'data', 'catalog.json');

function refKey(ref) {
  return `${ref.size}|${ref.brand}|${ref.model}`;
}

function loadCatalog(p = DEFAULT_PATH) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return {};
    throw err;
  }
}

function saveCatalog(p = DEFAULT_PATH, data) {
  // permite saveCatalog(data) usando ruta por defecto
  if (typeof p === 'object' && data === undefined) { data = p; p = DEFAULT_PATH; }
  fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8');
}

function upsertSite(catalog, ref, siteId, fields) {
  const key = refKey(ref);
  if (!catalog[key]) catalog[key] = { ref, interllantasPrice: ref.interllantasPrice ?? null, sites: {} };
  catalog[key].sites[siteId] = { ...(catalog[key].sites[siteId] || {}), ...fields, lastChecked: new Date().toISOString() };
  return catalog[key].sites[siteId];
}

module.exports = { loadCatalog, saveCatalog, refKey, upsertSite, DEFAULT_PATH };
