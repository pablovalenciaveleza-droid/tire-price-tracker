'use strict';
// tests/larueda.test.js
// Product under test: Continental UltraContact 185/60R14 on La Rueda
// (La Rueda does NOT carry Continental PowerContact 2 in 185/60R14;
//  UltraContact is the nearest Continental product in that size.)
// Fixture: tests/fixtures/larueda.html (captured 2026-05-21)
//
// Confirmed from fixture inspection:
//   - JSON-LD Product.offers.price      = 368888.1 → discounted price 368888
//   - span.line-through text            = "$ 387.333,1" → normal price 387333
//   - discountPct = round((1 - 368888/387333)*100) = 5
//   - span.absolute.right-3.top-3 text  = "5%" → offerLabel
//   - availability: JSON-LD InStock

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// Module under test — not yet created; first run must FAIL with MODULE_NOT_FOUND
const { parse } = require('../extractors/larueda');

const html = fs.readFileSync(
  path.join(__dirname, 'fixtures', 'larueda.html'),
  'utf8'
);

test('parse extrae precios de La Rueda (UltraContact 185/60R14)', () => {
  const r = parse(html);
  assert.strictEqual(r.priceDiscount, 368888, 'precio con descuento');
  assert.strictEqual(r.priceNormal,   387333, 'precio normal/tachado');
  assert.strictEqual(r.discountPct,   5,      'porcentaje de descuento');
  assert.strictEqual(r.available,     true,   'disponibilidad');
  // offerLabel should capture the "5%" badge
  assert.ok(r.offerLabel && r.offerLabel.includes('5'), 'offerLabel contiene el porcentaje');
});
