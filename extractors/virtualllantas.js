'use strict';

const cheerio = require('cheerio');
const { parseCop, computeDiscount, detectBenefits, detectWarranty } = require('./helpers');

/**
 * parse(html) — extrae precios del producto principal en una página de Virtual Llantas.
 *
 * Estrategia de precios:
 *  - El bloque principal de precio está en el sidebar (.col-md-4.p-0 > .price).
 *  - priceNormal  : p.antes  — precio tachado/normal  (e.g. "$530.800c/u")
 *  - priceDiscount: p.despues — precio actual/oferta   (e.g. "$ 344.900 c/u")
 *  - parseCop() es seguro para ambos porque los valores tienen punto como separador
 *    de miles (formato colombiano visible), no como separador decimal.
 */
function parse(html) {
  const $ = cheerio.load(html);
  const bodyText = $('body').text();

  // Bloque de precio del producto principal (sidebar derecho, fuera de la tabla de medidas)
  const mainBlock = $('.col-md-4.p-0').first().find('.price').first();

  const antesText = mainBlock.find('p.antes').text();
  const despuesText = mainBlock.find('p.despues').text();

  // parseCop elimina todo lo que no sea dígito: "$530.800c/u" → 530800
  const priceNormal = parseCop(antesText) || null;
  const priceDiscount = parseCop(despuesText) || null;

  const { priceNormal: n, priceDiscount: d, discountPct } = computeDiscount(priceNormal, priceDiscount);

  return {
    priceNormal: n,
    priceDiscount: d,
    discountPct,
    offerLabel: ($('[class*="descuento"], [class*="oferta"], [class*="badge"]').first().text() || '').trim() || null,
    benefits: detectBenefits(bodyText),
    warranty: detectWarranty(bodyText),
    available: !!(n || d),
  };
}

async function extract(url) {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9' } });
  if (!res.ok) return { available: false, status: res.status === 404 ? 'broken' : 'error' };
  return parse(await res.text());
}

module.exports = { parse, extract };
