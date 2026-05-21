'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { discover } = require('../discover');

const ref = { marca: 'Continental', medida: '215/65R16', raiz: 'cross ?contact?', sufijo: 'atr', aliases: [] };

test('discover devuelve el link del candidato exacto (search inyectado)', async () => {
  const fakeSearch = async () => ([
    { titulo: 'Continental CrossContact LX25 215/65R16', url: 'u-lx' },
    { titulo: 'Continental CrossContact ATR 215/65R16',  url: 'u-atr' },
  ]);
  const r = await discover(ref, 'larueda', fakeSearch);
  assert.deepStrictEqual(r, { url: 'u-atr', titulo: 'Continental CrossContact ATR 215/65R16' });
});

test('discover devuelve null si no hay candidato exacto (no sustituye)', async () => {
  const fakeSearch = async () => ([{ titulo: 'Continental EcoContact 6 215/65R16', url: 'x' }]);
  assert.strictEqual(await discover(ref, 'larueda', fakeSearch), null);
});

test('discover lanza si la tienda no tiene adaptador', async () => {
  await assert.rejects(() => discover(ref, 'inexistente'));
});
