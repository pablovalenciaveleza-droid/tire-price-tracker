const { test } = require('node:test');
const assert = require('node:assert');
const { pickCandidate } = require('../discover');

const ref = { brand: 'Continental', model: 'PowerContact 2', size: '185/60R14', aliases: ['cpc2', 'power contac 2'] };

test('pickCandidate elige el producto que matchea exacto', () => {
  const candidates = [
    { title: 'Llanta CONTINENTAL EcoContact 6 185/60R14', url: 'u1' },
    { title: 'Llanta CONTINENTAL POWER CONTAC 2 185/60 R14', url: 'u2' },
  ];
  const r = pickCandidate(ref, candidates);
  assert.strictEqual(r.url, 'u2');
  assert.strictEqual(r.matched, 'exacto');
});

test('pickCandidate devuelve null si nada matchea exacto ni aproximado', () => {
  const candidates = [{ title: 'Llanta PIRELLI P400 195/65R15', url: 'x' }];
  assert.strictEqual(pickCandidate(ref, candidates), null);
});
