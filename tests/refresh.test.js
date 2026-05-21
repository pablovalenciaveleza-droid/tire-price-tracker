const { test } = require('node:test');
const assert = require('node:assert');
const { refreshSite } = require('../refresh');

test('refreshSite usa el precio si el link sirve', async () => {
  const siteState = { productUrl: 'good', status: 'exacto' };
  const deps = {
    extract: async () => ({ priceNormal: 345100, priceDiscount: 320943, available: true }),
    rediscover: async () => { throw new Error('no debería llamarse'); },
  };
  const r = await refreshSite(siteState, deps);
  assert.strictEqual(r.priceDiscount, 320943);
  assert.strictEqual(r.status, 'exacto');
});

test('refreshSite re-busca y autocorrige si el link está roto', async () => {
  const siteState = { productUrl: 'broken', status: 'exacto' };
  const deps = {
    extract: async (url) => (url === 'broken'
      ? { available: false, status: 'broken' }
      : { priceNormal: 100, priceDiscount: 90, available: true }),
    rediscover: async () => 'fixed-url',
  };
  const r = await refreshSite(siteState, deps);
  assert.strictEqual(r.productUrl, 'fixed-url');
  assert.strictEqual(r.priceDiscount, 90);
  assert.strictEqual(r.status, 'exacto');
});

test('refreshSite marca revisar_manual si la re-búsqueda falla', async () => {
  const siteState = { productUrl: 'broken', status: 'exacto' };
  const deps = {
    extract: async () => ({ available: false, status: 'broken' }),
    rediscover: async () => null,
  };
  const r = await refreshSite(siteState, deps);
  assert.strictEqual(r.status, 'revisar_manual');
});
