const { test } = require('node:test');
const assert = require('node:assert');
const { parseCop, extractJsonLdOffer, computeDiscount, detectBenefits, detectWarranty } = require('../extractors/helpers');

test('parseCop extrae enteros COP', () => {
  assert.strictEqual(parseCop('$443.900'), 443900);
  assert.strictEqual(parseCop('$ 320.943 c/u'), 320943);
  assert.strictEqual(parseCop('1.850.000'), 1850000);
  assert.strictEqual(parseCop(''), null);
});

test('extractJsonLdOffer lee precio de JSON-LD Product', () => {
  const html = `<html><head>
    <script type="application/ld+json">
    {"@type":"Product","name":"Llanta","offers":{"@type":"Offer","price":"332900","priceCurrency":"COP"}}
    </script></head><body></body></html>`;
  assert.strictEqual(extractJsonLdOffer(html), 332900);
});

test('extractJsonLdOffer maneja precios con decimales (regresión)', () => {
  const mk = (p) => `<script type="application/ld+json">{"@type":"Product","offers":{"price":"${p}"}}</script>`;
  assert.strictEqual(extractJsonLdOffer(mk('320943.00')), 320943);
  assert.strictEqual(extractJsonLdOffer(mk('343920.0')), 343920);
  assert.strictEqual(extractJsonLdOffer(mk('332900')), 332900);
});

test('extractJsonLdOffer devuelve null si no hay JSON-LD', () => {
  assert.strictEqual(extractJsonLdOffer('<html></html>'), null);
});

test('computeDiscount calcula porcentaje', () => {
  assert.deepStrictEqual(computeDiscount(443900, 332900), { priceNormal: 443900, priceDiscount: 332900, discountPct: 25 });
  assert.deepStrictEqual(computeDiscount(345100, 345100), { priceNormal: 345100, priceDiscount: 345100, discountPct: 0 });
});

test('detectBenefits detecta beneficios de compra', () => {
  const txt = 'Envío gratis. Instalación gratis. Paga hasta 12 meses sin intereses.';
  const b = detectBenefits(txt);
  assert.ok(b.includes('envío gratis'));
  assert.ok(b.includes('instalación gratis'));
  assert.ok(b.includes('financiación'));
});

test('detectWarranty detecta garantía', () => {
  assert.strictEqual(detectWarranty('Garantía de 2 años'), '2 años');
  assert.strictEqual(detectWarranty('sin texto'), null);
});
