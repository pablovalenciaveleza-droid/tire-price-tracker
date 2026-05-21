'use strict';
// referencias.js — carga las referencias a comparar desde data/referencias.csv
// y resuelve cada una con su familia (raíz/sufijo/aliases) de data/familias.json.
const fs = require('node:fs');
const path = require('node:path');

const CSV_PATH = path.join(__dirname, 'data', 'referencias.csv');
const FAMILIAS_PATH = path.join(__dirname, 'data', 'familias.json');

// Parser CSV mínimo: primera línea = cabeceras, sin comillas ni comas dentro de celdas.
function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter((l) => l.trim() !== '');
  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const cells = line.split(',').map((c) => c.trim());
    const row = {};
    headers.forEach((h, i) => { row[h] = cells[i]; });
    return row;
  });
}

function loadReferencias(csvPath = CSV_PATH, familiasPath = FAMILIAS_PATH) {
  const familias = JSON.parse(fs.readFileSync(familiasPath, 'utf8'));
  const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
  return rows.map((row) => {
    const key = `${row.marca}|${row.familia}`;
    const fam = familias[key];
    if (!fam) throw new Error(`Familia no definida en familias.json: ${key}`);
    return {
      marca: row.marca,
      familia: row.familia,
      medida: row.medida,
      pvpInterllantas: parseInt(row.pvp_interllantas, 10),
      raiz: fam.raiz,
      sufijo: fam.sufijo,
      aliases: fam.aliases || [],
      excluir: fam.excluir || [],
    };
  });
}

module.exports = { loadReferencias, parseCsv, CSV_PATH, FAMILIAS_PATH };
