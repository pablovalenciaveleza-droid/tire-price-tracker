'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { buildRows } = require('../report');

const entry = {
  ref: { marca: 'Continental', familia: 'PowerContact 2', medida: '195/65R15' },
  pvpInterllantas: 452900,
  tiendas: {
    tullanta:       { found: true, priceNormal: 345100, priceDiscount: 320943, discountPct: 7, vsInterllantas: '-29.1%', status: 'exacto', url: 'https://t', tituloEncontrado: 'CONTINENTAL POWERCONTACT 2' },
    virtualllantas: { found: false, status: 'no_encontrado' },
    larueda:        { found: true, priceNormal: 0, priceDiscount: 460000, discountPct: 0, vsInterllantas: '+1.6%', status: 'exacto', url: 'https://l', tituloEncontrado: 'ContiPowerContact 2' },
    alkosto:        { found: true, priceDiscount: 430000, discountPct: 10, vsInterllantas: '-5.1%', status: 'exacto', url: 'https://a', tituloEncontrado: 'Power Contact 2' },
  },
};

test('buildRows ordena por precio efectivo y marca la más barata', () => {
  const rows = buildRows(entry);
  assert.strictEqual(rows[0].site, 'tullanta');   // 320943 es el más barato
  assert.strictEqual(rows[0].cheapest, true);
});

test('buildRows incluye url y título encontrado por tienda', () => {
  const rows = buildRows(entry);
  assert.strictEqual(rows[0].url, 'https://t');
  assert.strictEqual(rows[0].tituloEncontrado, 'CONTINENTAL POWERCONTACT 2');
});

test('las tiendas no encontradas van al final con found=false', () => {
  const rows = buildRows(entry);
  const vl = rows.find((r) => r.site === 'virtualllantas');
  assert.strictEqual(vl.found, false);
  assert.strictEqual(rows[rows.length - 1].found, false);
});
