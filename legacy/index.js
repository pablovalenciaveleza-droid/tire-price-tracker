/**
 * Tire Price Tracker — Orquestador principal
 *
 * Flujo:
 *  1. Scraping paralelo de los 5 sitios
 *  2. Normalización de resultados
 *  3. Escritura en Google Sheets
 *  4. Verificación de alertas
 *  5. Envío de email si hay alertas (o siempre, según config)
 *
 * Uso:
 *   node index.js           — run completo
 *   node index.js --dry-run — sin escritura a Sheets ni email
 */

require('dotenv').config();

const { SIZES } = require('./config/sizes');
const { ALL_BRANDS } = require('./config/brands');
const { normalize } = require('./normalizer');
const { checkAlerts, printAlerts } = require('./alerts');
const { writeToSheets } = require('./reports/sheets');
const { sendReport } = require('./reports/email');

// Scrapers
const scrapers = [
  require('./scrapers/virtualllantas'),
  require('./scrapers/tullanta'),
  require('./scrapers/interllantas'),
  require('./scrapers/llantas-com-co'),
  require('./scrapers/llantasyaros'),
];

const DRY_RUN = process.argv.includes('--dry-run');

async function runForSize(size) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`Procesando medida: ${size}`);
  console.log('='.repeat(60));

  // 1. Scraping paralelo
  console.log('\n[1/4] Scraping...');
  const scraperResults = await Promise.allSettled(
    scrapers.map((s) => s.scrape(size, ALL_BRANDS)),
  );

  const rawOutputs = scraperResults
    .filter((r) => r.status === 'fulfilled')
    .map((r) => r.value);

  scraperResults
    .filter((r) => r.status === 'rejected')
    .forEach((r) => console.error('  Scraper error:', r.reason?.message));

  // 2. Normalización
  console.log('\n[2/4] Normalizando...');
  const allItems = rawOutputs.flatMap((output) => normalize(output, size));
  console.log(`  Total ítems normalizados: ${allItems.length}`);

  if (allItems.length === 0) {
    console.warn('  Sin resultados — verifica selectores y conectividad.');
    return;
  }

  // 3. Google Sheets
  console.log('\n[3/4] Google Sheets...');
  if (!DRY_RUN) {
    await writeToSheets(allItems);
  } else {
    console.log('  [dry-run] Saltando escritura a Sheets');
  }

  // 4. Alertas
  console.log('\n[4/4] Verificando alertas...');
  const { priceAlerts, promoAlerts } = checkAlerts(allItems);
  printAlerts({ priceAlerts, promoAlerts });

  // 5. Email
  if (!DRY_RUN && (priceAlerts.length > 0 || promoAlerts.length > 0)) {
    await sendReport({ items: allItems, priceAlerts, promoAlerts, size });
  } else if (DRY_RUN) {
    console.log('  [dry-run] Saltando envío de email');
  }

  return { size, itemCount: allItems.length, priceAlerts, promoAlerts };
}

async function main() {
  console.log('Tire Price Tracker — Interllantas Colombia');
  console.log(`Inicio: ${new Date().toLocaleString('es-CO')}`);
  if (DRY_RUN) console.log('Modo: DRY-RUN (sin escritura externa)\n');

  const summaries = [];

  for (const size of SIZES) {
    const summary = await runForSize(size);
    if (summary) summaries.push(summary);
  }

  console.log('\n' + '='.repeat(60));
  console.log('RESUMEN FINAL');
  console.log('='.repeat(60));
  summaries.forEach((s) => {
    console.log(
      `  ${s.size}: ${s.itemCount} ítems | ` +
      `${s.priceAlerts.length} alertas precio | ` +
      `${s.promoAlerts.length} alertas promo`,
    );
  });
  console.log(`\nFin: ${new Date().toLocaleString('es-CO')}`);
}

main().catch((err) => {
  console.error('Error fatal:', err);
  process.exit(1);
});
