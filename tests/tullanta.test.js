const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../extractors/tullanta');

const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'tullanta.html'), 'utf8');

test('parse extrae precio normal y con descuento de Tu Llanta', () => {
  const r = parse(html);
  assert.strictEqual(r.priceNormal, 345100);
  assert.strictEqual(r.priceDiscount, 320943);
  assert.strictEqual(r.discountPct, 7);
  assert.strictEqual(r.available, true);
});
