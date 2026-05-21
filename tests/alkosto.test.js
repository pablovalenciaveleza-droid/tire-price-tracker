'use strict';

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

// Module under test — not yet created; first run must FAIL with MODULE_NOT_FOUND
const { parse } = require('../extractors/alkosto');

const html = fs.readFileSync(
  path.join(__dirname, 'fixtures', 'alkosto.html'),
  'utf8'
);

// Confirmed from fixture inspection:
//   - JSON-LD Product.offers.price      = "343920.0"  → discounted price 343920
//   - .before-price__basePrice text     = "$429.900"   → normal price 429900
//   - discountPct = round((1 - 343920/429900)*100)    = 20
//   - availability confirmed via JSON-LD InStock

test('parse extrae precios de Alkosto (CPC2 185/60 R14)', () => {
  const r = parse(html);
  assert.strictEqual(r.priceDiscount, 343920,  'precio con descuento');
  assert.strictEqual(r.priceNormal,   429900,  'precio normal/tachado');
  assert.strictEqual(r.discountPct,   20,      'porcentaje de descuento');
  assert.strictEqual(r.available,     true,    'disponibilidad');
  // offerLabel should capture the "-20%" badge from .discount-label--newDesign > .label-offer
  assert.ok(r.offerLabel && r.offerLabel.includes('20'), 'offerLabel contiene el porcentaje');
});
