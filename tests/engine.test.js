'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { processSite, vsPct, refKey, run, SITES } = require('../engine');

// ── helpers ────────────────────────────────────────────────────────────────────

function tmpFile(name) {
  return path.join(os.tmpdir(), `engine-test-${Date.now()}-${name}`);
}

// ── 1. processSite: discover returns link, extract returns price ───────────────
test('processSite retorna found:true con status exacto cuando discover y extract funcionan', async () => {
  const ref = {
    marca: 'Continental',
    familia: 'PowerContact 2',
    medida: '195/65R15',
    pvpInterllantas: 331900,
    raiz: 'powercontact',
    sufijo: '2',
    aliases: [],
  };
  const mockDiscover = async () => ({ url: 'https://example.com/product/123', titulo: 'Continental PowerContact 2 195/65R15' });
  const mockExtract = async () => ({
    priceNormal: 340000,
    priceDiscount: 320943,
    discountPct: 6,
    offerLabel: '6% OFF',
    benefits: ['cuotas'],
    warranty: '2 años',
    available: true,
  });
  const deps = {
    discover: mockDiscover,
    extractors: { larueda: { extract: mockExtract } },
  };

  const result = await processSite(ref, 'larueda', null, deps);

  assert.strictEqual(result.found, true);
  assert.strictEqual(result.status, 'exacto');
  assert.strictEqual(result.url, 'https://example.com/product/123');
  assert.strictEqual(result.tituloEncontrado, 'Continental PowerContact 2 195/65R15');
  assert.strictEqual(result.priceNormal, 340000);
  assert.strictEqual(result.priceDiscount, 320943);
  assert.strictEqual(result.discountPct, 6);
  assert.strictEqual(result.offerLabel, '6% OFF');
  assert.deepStrictEqual(result.benefits, ['cuotas']);
  assert.strictEqual(result.warranty, '2 años');
  assert.ok(result.vsInterllantas, 'vsInterllantas debe existir');
  // 320943 vs 331900 → roughly -3.3%
  assert.strictEqual(result.vsInterllantas, '-3.3%');
});

// ── 2. processSite: discover returns null → not found ─────────────────────────
test('processSite retorna found:false con status no_encontrado cuando discover retorna null', async () => {
  const ref = {
    marca: 'Continental',
    familia: 'PowerContact 2',
    medida: '195/65R15',
    pvpInterllantas: 331900,
    raiz: 'powercontact',
    sufijo: '2',
    aliases: [],
  };
  const mockDiscover = async () => null;
  const mockExtract = async () => { throw new Error('no debería llamarse'); };
  const deps = {
    discover: mockDiscover,
    extractors: { larueda: { extract: mockExtract } },
  };

  const result = await processSite(ref, 'larueda', null, deps);

  assert.strictEqual(result.found, false);
  assert.strictEqual(result.status, 'no_encontrado');
});

// ── 3. processSite: cached link unavailable → re-discover → found ─────────────
test('processSite re-descubre y retorna found:true con la nueva URL cuando el link cacheado no está disponible', async () => {
  const ref = {
    marca: 'Falken',
    familia: 'Ziex ZE914',
    medida: '205/55R16',
    pvpInterllantas: 280000,
    raiz: 'ziex ze',
    sufijo: '914',
    aliases: [],
  };

  const OLD_URL = 'https://example.com/old-product/999';
  const NEW_URL = 'https://example.com/new-product/777';

  let discoverCallCount = 0;
  const mockDiscover = async () => {
    discoverCallCount++;
    return { url: NEW_URL, titulo: 'Falken Ziex ZE914 205/55R16 (nuevo)' };
  };

  let extractCallCount = 0;
  const mockExtract = async (url) => {
    extractCallCount++;
    if (url === OLD_URL) {
      // Primera llamada: link cacheado no disponible
      return { available: false, priceNormal: null, priceDiscount: null };
    }
    // Segunda llamada: nueva URL funciona
    return {
      priceNormal: 290000,
      priceDiscount: 275000,
      discountPct: 5,
      offerLabel: null,
      benefits: [],
      warranty: null,
      available: true,
    };
  };

  const cachedLink = { url: OLD_URL, titulo: 'Falken Ziex ZE914 205/55R16 (viejo)' };
  const deps = {
    discover: mockDiscover,
    extractors: { larueda: { extract: mockExtract } },
  };

  const result = await processSite(ref, 'larueda', cachedLink, deps);

  assert.strictEqual(result.found, true);
  assert.strictEqual(result.status, 'exacto');
  assert.strictEqual(result.url, NEW_URL, 'debe usar la nueva URL tras re-descubrimiento');
  assert.strictEqual(result.tituloEncontrado, 'Falken Ziex ZE914 205/55R16 (nuevo)');
  assert.strictEqual(result.priceDiscount, 275000);
  assert.strictEqual(discoverCallCount, 1, 're-discover debe haberse llamado una vez');
  assert.strictEqual(extractCallCount, 2, 'extract debe haberse llamado dos veces (viejo + nuevo)');
});

// ── 4. vsPct calculations ──────────────────────────────────────────────────────
test('vsPct calcula correctamente porcentaje negativo: 320943 vs 331900 → -3.3%', () => {
  assert.strictEqual(vsPct(320943, 331900), '-3.3%');
});

test('vsPct calcula correctamente porcentaje positivo: 343920 vs 331900 → +3.6%', () => {
  assert.strictEqual(vsPct(343920, 331900), '+3.6%');
});

test('vsPct retorna null si el precio o pvp es falsy', () => {
  assert.strictEqual(vsPct(null, 331900), null);
  assert.strictEqual(vsPct(320000, null), null);
  assert.strictEqual(vsPct(0, 331900), null);
});

// ── 5. run: 2 fake refs → results keyed by refKey with tiendas per SITE ───────
test('run produce resultados para cada ref y cada tienda, y escribe archivos en rutas temporales', async () => {
  const linksPath = tmpFile('links.json');
  const resultsPath = tmpFile('results.json');

  const fakeRefs = [
    {
      marca: 'Continental',
      familia: 'PowerContact 2',
      medida: '195/65R15',
      pvpInterllantas: 331900,
      raiz: 'powercontact',
      sufijo: '2',
      aliases: [],
    },
    {
      marca: 'Falken',
      familia: 'Ziex ZE914',
      medida: '205/55R16',
      pvpInterllantas: 280000,
      raiz: 'ziex',
      sufijo: 'ze914',
      aliases: [],
    },
  ];

  const mockDiscover = async (ref, siteId) => ({
    url: `https://mock.com/${siteId}/${ref.medida}`,
    titulo: `${ref.marca} ${ref.familia} ${ref.medida}`,
  });

  const mockExtract = async (url) => ({
    priceNormal: 300000,
    priceDiscount: 285000,
    discountPct: 5,
    offerLabel: null,
    benefits: [],
    warranty: null,
    available: true,
  });

  const fakeExtractors = {};
  for (const siteId of SITES) {
    fakeExtractors[siteId] = { extract: mockExtract };
  }

  const deps = { discover: mockDiscover, extractors: fakeExtractors };

  const resultados = await run({ refs: fakeRefs, linksPath, resultsPath, deps });

  // Verify structure
  assert.strictEqual(typeof resultados, 'object');
  const keys = Object.keys(resultados);
  assert.strictEqual(keys.length, 2, 'debe haber un resultado por referencia');

  for (const ref of fakeRefs) {
    const key = refKey(ref);
    assert.ok(resultados[key], `debe existir entrada para ${key}`);
    const entry = resultados[key];
    assert.strictEqual(entry.ref.marca, ref.marca);
    assert.strictEqual(entry.ref.familia, ref.familia);
    assert.strictEqual(entry.ref.medida, ref.medida);
    assert.strictEqual(entry.pvpInterllantas, ref.pvpInterllantas);

    // Each SITE should have a tiendas entry
    for (const siteId of SITES) {
      assert.ok(entry.tiendas[siteId], `debe haber resultado para tienda ${siteId}`);
      const tienda = entry.tiendas[siteId];
      assert.strictEqual(tienda.found, true);
      assert.ok(tienda.lastChecked, 'debe tener lastChecked');
      assert.strictEqual(tienda.priceDiscount, 285000);
    }
  }

  // Verify files were written
  assert.ok(fs.existsSync(linksPath), 'links.json debe haberse escrito');
  assert.ok(fs.existsSync(resultsPath), 'resultados.json debe haberse escrito');

  // Cleanup
  try { fs.unlinkSync(linksPath); } catch (_) {}
  try { fs.unlinkSync(resultsPath); } catch (_) {}
});
