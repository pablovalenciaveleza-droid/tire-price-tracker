'use strict';
// index.js — motor multi-referencia. Uso:
//   node index.js          → todas las referencias de data/referencias.csv
//   node index.js --lote   → solo el lote de validación (3 refs)
const { run } = require('./engine');
// TODO T7: adaptar printReport al nuevo shape { ref, pvpInterllantas, tiendas }
// const { printReport } = require('./report');

const LOTE = [
  { familia: 'PowerContact 2', medida: '195/65R15' },
  { familia: 'CrossContact ATR', medida: '215/65R16' },
  { familia: 'CrossContact LX25', medida: '215/65R16' },
];

const esLote = process.argv.includes('--lote');
const filtro = esLote
  ? (r) => LOTE.some((l) => l.familia === r.familia && l.medida === r.medida)
  : undefined;

run({ filtro })
  .then((resultados) => {
    // TODO T7: replace with printReport once it accepts the new multi-ref shape
    console.log(JSON.stringify(resultados, null, 2));
  })
  .catch((e) => { console.error('Fatal:', e); process.exit(1); });
