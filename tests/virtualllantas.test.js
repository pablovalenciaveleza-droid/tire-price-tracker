const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../extractors/virtualllantas');

const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'virtualllantas.html'), 'utf8');

test('parse extrae precios de Virtual Llantas', () => {
  const r = parse(html);
  // Main product sidebar prices from fixture (CONTINENTAL PowerContact 2 185/60R14):
  // struck price = 530.800  -> 530800
  // current price = 344.900 -> 344900
  // discount ~ 35%
  assert.strictEqual(r.priceNormal, 530800);
  assert.strictEqual(r.priceDiscount, 344900);
  assert.strictEqual(r.discountPct, 35);
  assert.strictEqual(r.available, true);
});
