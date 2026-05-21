/**
 * Motor de alertas
 *
 * Reglas:
 *  1. PRECIO   — un competidor tiene precio ≥10% más barato que interllantas.com
 *                para la misma marca + medida.
 *  2. PROMO    — cualquier competidor tiene un precio tachado / promoción activa
 *                para marcas y medidas rastreadas.
 */

const { BENCHMARK_SITE_ID } = require('../config/sites');
const PRICE_THRESHOLD = 0.10; // 10%

/**
 * @param {object[]} normalizedItems  Todos los ítems normalizados del run actual
 * @returns {{ priceAlerts: object[], promoAlerts: object[] }}
 */
function checkAlerts(normalizedItems) {
  // Construir mapa de precios de referencia (interllantas): { 'Falken|185/60R14': 185000 }
  const benchmarkMap = {};
  normalizedItems
    .filter((item) => item.site === BENCHMARK_SITE_ID && item.price)
    .forEach((item) => {
      const key = `${item.brand.toUpperCase()}|${item.size}`;
      // Guardar el precio más bajo de interllantas como referencia
      if (!benchmarkMap[key] || item.price < benchmarkMap[key].price) {
        benchmarkMap[key] = item;
      }
    });

  const priceAlerts = [];
  const promoAlerts = [];

  normalizedItems
    .filter((item) => item.site !== BENCHMARK_SITE_ID)
    .forEach((item) => {
      // Alerta de PROMO
      if (item.promo) {
        promoAlerts.push({
          type: 'promo',
          site: item.siteName,
          brand: item.brand,
          size: item.size,
          price: item.price,
          promoPrice: item.promoPrice,
          title: item.title,
          url: item.url,
          scrapedAt: item.scrapedAt,
        });
      }

      // Alerta de PRECIO
      const key = `${item.brand.toUpperCase()}|${item.size}`;
      const benchmark = benchmarkMap[key];
      if (benchmark && item.price && benchmark.price) {
        const diff = (benchmark.price - item.price) / benchmark.price;
        if (diff >= PRICE_THRESHOLD) {
          priceAlerts.push({
            type: 'price',
            site: item.siteName,
            brand: item.brand,
            size: item.size,
            competitorPrice: item.price,
            interlllantasPrice: benchmark.price,
            savingPct: Math.round(diff * 100),
            title: item.title,
            url: item.url,
            benchmarkUrl: benchmark.url,
            scrapedAt: item.scrapedAt,
          });
        }
      }
    });

  return { priceAlerts, promoAlerts };
}

/**
 * Imprime resumen de alertas en consola.
 */
function printAlerts({ priceAlerts, promoAlerts }) {
  if (priceAlerts.length === 0 && promoAlerts.length === 0) {
    console.log('  Sin alertas en este run.');
    return;
  }

  if (priceAlerts.length > 0) {
    console.log(`\n  🚨 ALERTAS DE PRECIO (${priceAlerts.length}):`);
    priceAlerts.forEach((a) => {
      console.log(
        `    • ${a.site} | ${a.brand} ${a.size} — $${a.competitorPrice.toLocaleString('es-CO')} ` +
        `vs Interllantas $${a.interlllantasPrice.toLocaleString('es-CO')} (-${a.savingPct}%)`,
      );
    });
  }

  if (promoAlerts.length > 0) {
    console.log(`\n  🏷️  ALERTAS DE PROMOCIÓN (${promoAlerts.length}):`);
    promoAlerts.forEach((a) => {
      console.log(
        `    • ${a.site} | ${a.brand} ${a.size} — precio tachado/oferta detectada`,
      );
    });
  }
}

module.exports = { checkAlerts, printAlerts };
