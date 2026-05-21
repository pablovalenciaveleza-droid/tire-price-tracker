const { test } = require('node:test');
const assert = require('node:assert');
const { normalize, sizeMatches, matchProduct } = require('../matcher');

const ref = {
  brand: 'Continental',
  model: 'PowerContact 2',
  size: '185/60R14',
  aliases: ['powercontact 2', 'power contac 2', 'cpc2', 'power contact 02', 'fr powercontact 2'],
};

test('normalize compacta a alfanumérico sin tildes', () => {
  assert.strictEqual(normalize('PowerContact 2'), 'powercontact2');
  assert.strictEqual(normalize('POWER CONTAC 2'), 'powercontac2');
  assert.strictEqual(normalize('CPC2'), 'cpc2');
});

test('sizeMatches acepta variantes de la medida', () => {
  assert.ok(sizeMatches('185/60R14', '185/60 R14'));
  assert.ok(sizeMatches('185/60R14', '185-60-14'));
  assert.ok(sizeMatches('185/60R14', '185 60 14'));
  assert.ok(!sizeMatches('185/60R14', '185/65R14'));
});

test('matchProduct: Virtual Llantas (PowerContact 2) → exacto', () => {
  const r = matchProduct(ref, 'Llanta CONTINENTAL PowerContact 2 185/60R14 82H');
  assert.strictEqual(r.matched, 'exacto');
});

test('matchProduct: Tu Llanta (POWER CONTAC 2, typo) → exacto', () => {
  const r = matchProduct(ref, 'CONTINENTAL POWER CONTAC 2 185/60 R14');
  assert.strictEqual(r.matched, 'exacto');
});

test('matchProduct: Alkosto (CPC2) → exacto', () => {
  const r = matchProduct(ref, 'Llanta CONTINENTAL CPC2 185/60 R14');
  assert.strictEqual(r.matched, 'exacto');
});

test('matchProduct: otra medida → ninguno', () => {
  const r = matchProduct(ref, 'Llanta CONTINENTAL PowerContact 2 185/65R14');
  assert.strictEqual(r.matched, 'ninguno');
});

test('matchProduct: misma marca+medida, modelo distinto → aproximado', () => {
  const r = matchProduct(ref, 'Llanta CONTINENTAL EcoContact 6 185/60R14');
  assert.strictEqual(r.matched, 'aproximado');
});
