// index.js — orquestador de la primera medida
const { loadCatalog, saveCatalog, upsertSite, refKey } = require('./catalog');
const { EXAMPLE } = require('./references');
const { printReport } = require('./report');

const EXTRACTORS = {
  virtualllantas: require('./extractors/virtualllantas'),
  tullanta: require('./extractors/tullanta'),
  alkosto: require('./extractors/alkosto'),
  larueda: require('./extractors/larueda'),
};

async function run() {
  const ref = EXAMPLE;
  const catalog = loadCatalog();
  const key = refKey(ref);
  const known = ref.knownUrls || {};

  for (const [siteId, extractor] of Object.entries(EXTRACTORS)) {
    const productUrl = (catalog[key]?.sites?.[siteId]?.productUrl) || known[siteId];
    if (!productUrl) { upsertSite(catalog, ref, siteId, { available: false, status: 'no_disponible' }); console.log(`[${siteId}] no_disponible (sin link)`); continue; }
    try {
      const data = await extractor.extract(productUrl);
      const raw = data.status || (data.available ? 'exacto' : 'no_disponible');
      // Normaliza a estados del spec: 'broken'/'error' del extractor → 'revisar_manual'.
      const status = (raw === 'broken' || raw === 'error') ? 'revisar_manual' : raw;
      upsertSite(catalog, ref, siteId, { productUrl, ...data, status });
      console.log(`[${siteId}] ${data.available ? 'OK' : status}`);
    } catch (e) {
      upsertSite(catalog, ref, siteId, { productUrl, available: false, status: 'revisar_manual' });
      console.log(`[${siteId}] error: ${e.message}`);
    }
  }

  saveCatalog(catalog);
  printReport(catalog[key]);
}

run().catch((e) => { console.error('Fatal:', e); process.exit(1); });
