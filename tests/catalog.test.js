const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { loadCatalog, saveCatalog, refKey, upsertSite } = require('../catalog');

test('refKey arma la clave medida|marca|modelo', () => {
  assert.strictEqual(
    refKey({ size: '185/60R14', brand: 'Continental', model: 'PowerContact 2' }),
    '185/60R14|Continental|PowerContact 2',
  );
});

test('loadCatalog devuelve {} si el archivo no existe', () => {
  const p = path.join(os.tmpdir(), `cat-${Date.now()}.json`);
  assert.deepStrictEqual(loadCatalog(p), {});
});

test('saveCatalog + loadCatalog hacen round-trip', () => {
  const p = path.join(os.tmpdir(), `cat-${Date.now()}.json`);
  const data = { 'k': { ref: { brand: 'X' }, sites: {} } };
  saveCatalog(p, data);
  assert.deepStrictEqual(loadCatalog(p), data);
  fs.unlinkSync(p);
});

test('upsertSite crea y actualiza el sitio de una referencia', () => {
  const cat = {};
  const ref = { size: '185/60R14', brand: 'Continental', model: 'PowerContact 2' };
  upsertSite(cat, ref, 'tullanta', { priceNormal: 345100, status: 'exacto' });
  const key = refKey(ref);
  assert.strictEqual(cat[key].sites.tullanta.priceNormal, 345100);
  upsertSite(cat, ref, 'tullanta', { priceNormal: 320000 });
  assert.strictEqual(cat[key].sites.tullanta.priceNormal, 320000);
  assert.strictEqual(cat[key].sites.tullanta.status, 'exacto'); // se preserva
});
