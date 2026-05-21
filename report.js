'use strict';
// report.js — reporte multi-referencia. Una entrada por referencia con sus 4 tiendas,
// ordenadas por precio efectivo, marcando la más barata, e incluyendo URL de origen
// y el título encontrado (para verificar veracidad).
const SITE_NAMES = {
  tullanta: 'Tu Llanta',
  virtualllantas: 'Virtual Llantas',
  larueda: 'La Rueda',
  alkosto: 'Alkosto',
};

function effectivePrice(s) {
  return s && s.found ? (s.priceDiscount || s.priceNormal || Infinity) : Infinity;
}

// entry = { ref:{marca,familia,medida}, pvpInterllantas, tiendas:{ siteId:{...} } }
function buildRows(entry) {
  const rows = Object.entries(entry.tiendas).map(([site, s]) => ({
    site,
    siteName: SITE_NAMES[site] || site,
    found: !!s.found,
    priceNormal: s.priceNormal || null,
    priceDiscount: s.priceDiscount || null,
    discountPct: s.discountPct || 0,
    vsInterllantas: s.vsInterllantas || '—',
    status: s.status || '—',
    url: s.url || null,
    tituloEncontrado: s.tituloEncontrado || null,
    cheapest: false,
  }));
  const found = rows
    .filter((r) => r.found)
    .sort((a, b) => effectivePrice(entry.tiendas[a.site]) - effectivePrice(entry.tiendas[b.site]));
  const notFound = rows.filter((r) => !r.found);
  if (found[0]) found[0].cheapest = true;
  return [...found, ...notFound];
}

function printReport(entry) {
  const rows = buildRows(entry);
  const { marca, familia, medida } = entry.ref;
  console.log(`\n=== ${marca} ${familia} ${medida}  |  Interllantas: $${(entry.pvpInterllantas || 0).toLocaleString('es-CO')} ===`);
  for (const r of rows) {
    if (!r.found) { console.log(`  ${r.siteName.padEnd(16)} ${r.status}`); continue; }
    const star = r.cheapest ? ' ⭐' : '';
    console.log(
      `  ${r.siteName.padEnd(16)} $${(r.priceDiscount || r.priceNormal || 0).toLocaleString('es-CO')} (-${r.discountPct}%)  ` +
      `vs Inter ${r.vsInterllantas}  [${r.status}]${star}`,
    );
    if (r.tituloEncontrado) console.log(`      ${r.tituloEncontrado}`);
    if (r.url) console.log(`      ${r.url}`);
  }
}

module.exports = { buildRows, printReport, effectivePrice, SITE_NAMES };
