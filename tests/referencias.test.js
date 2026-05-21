'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { loadReferencias } = require('../referencias');

test('carga las 12 referencias del CSV (sin ProContact RX)', () => {
  const refs = loadReferencias();
  assert.strictEqual(refs.length, 12);
});

test('cada referencia tiene los campos requeridos y familia resuelta', () => {
  for (const r of loadReferencias()) {
    assert.ok(r.marca && r.familia && r.medida, `campos base en ${r.familia} ${r.medida}`);
    assert.strictEqual(typeof r.pvpInterllantas, 'number');
    assert.ok(r.pvpInterllantas > 0);
    assert.ok(r.raiz, `falta raiz en ${r.familia}`);
    assert.strictEqual(typeof r.sufijo, 'string', `sufijo debe ser string en ${r.familia}`); // puede ser '' (ej. UltraContact)
    assert.ok(Array.isArray(r.aliases));
    assert.ok(Array.isArray(r.excluir));
  }
});

test('resuelve CrossContact ATR 215/65R16 con su PVP y sufijo', () => {
  const atr = loadReferencias().find((r) => r.familia === 'CrossContact ATR' && r.medida === '215/65R16');
  assert.ok(atr);
  assert.strictEqual(atr.pvpInterllantas, 613859);
  assert.strictEqual(atr.sufijo, 'atr');
});

test('PowerContact 2 incluye el alias cpc2', () => {
  const pc2 = loadReferencias().find((r) => r.familia === 'PowerContact 2');
  assert.ok(pc2.aliases.includes('cpc2'));
});
