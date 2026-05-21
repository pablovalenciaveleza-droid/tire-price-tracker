const SITE_NAMES = {
  tullanta: 'Tu Llanta',
  virtualllantas: 'Virtual Llantas',
  larueda: 'La Rueda',
  alkosto: 'Alkosto',
};

function formatPct(price, benchmark) {
  if (!price || !benchmark) return '—';
  const diff = (price / benchmark - 1) * 100;
  const sign = diff >= 0 ? '+' : '';
  return `${sign}${diff.toFixed(1)}%`;
}

function effectivePrice(s) {
  return s.priceDiscount || s.priceNormal || Infinity;
}

function buildRows(entry) {
  const rows = Object.entries(entry.sites).map(([site, s]) => ({
    site,
    siteName: SITE_NAMES[site] || site,
    available: s.available !== false && (s.priceDiscount || s.priceNormal) ? true : false,
    priceNormal: s.priceNormal || null,
    priceDiscount: s.priceDiscount || null,
    discountPct: s.discountPct || 0,
    vsBenchmark: formatPct(effectivePrice(s) === Infinity ? null : effectivePrice(s), entry.interllantasPrice),
    status: s.status || '—',
    cheapest: false,
  }));
  const avail = rows.filter((r) => r.available).sort((a, b) => effectivePrice(entry.sites[a.site]) - effectivePrice(entry.sites[b.site]));
  const unavail = rows.filter((r) => !r.available);
  if (avail[0]) avail[0].cheapest = true;
  return [...avail, ...unavail];
}

function printReport(entry) {
  const rows = buildRows(entry);
  const { brand, model, size } = entry.ref;
  console.log(`\nComparativo: ${brand} ${model} ${size}  |  Interllantas: $${(entry.interllantasPrice || 0).toLocaleString('es-CO')}`);
  console.log('-'.repeat(90));
  for (const r of rows) {
    if (!r.available) { console.log(`${r.siteName.padEnd(16)} ${r.status}`); continue; }
    const star = r.cheapest ? ' ⭐' : '';
    console.log(
      `${r.siteName.padEnd(16)} normal $${(r.priceNormal || 0).toLocaleString('es-CO')}  ` +
      `desc $${(r.priceDiscount || 0).toLocaleString('es-CO')} (-${r.discountPct}%)  ` +
      `vs Inter ${r.vsBenchmark}  [${r.status}]${star}`,
    );
  }
}

module.exports = { buildRows, formatPct, printReport, SITE_NAMES };
