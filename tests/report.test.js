const { test } = require('node:test');
const assert = require('node:assert');
const { buildRows, formatPct } = require('../report');

const entry = {
  ref: { brand: 'Continental', model: 'PowerContact 2', size: '185/60R14' },
  interllantasPrice: 331900,
  sites: {
    tullanta: { priceNormal: 345100, priceDiscount: 320943, discountPct: 7, available: true, status: 'exacto' },
    virtualllantas: { priceNormal: 443900, priceDiscount: 332900, discountPct: 25, available: true, status: 'exacto' },
    alkosto: { available: false, status: 'no_disponible' },
  },
};

test('formatPct calcula diferencia vs benchmark', () => {
  assert.strictEqual(formatPct(320943, 331900), '-3.3%');
  assert.strictEqual(formatPct(332900, 331900), '+0.3%');
});

test('buildRows ordena por precio efectivo y marca la más barata', () => {
  const rows = buildRows(entry);
  assert.strictEqual(rows[0].site, 'tullanta');     // más barato primero
  assert.strictEqual(rows[0].cheapest, true);
  const alk = rows.find((r) => r.site === 'alkosto');
  assert.strictEqual(alk.available, false);
});
