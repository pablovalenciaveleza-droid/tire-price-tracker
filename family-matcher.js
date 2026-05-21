'use strict';
// family-matcher.js — matching ESTRICTO por familia de referencia.
// Un candidato matchea solo si: misma marca + misma medida + misma FAMILIA.
// La familia se reconoce con un patrón `raiz + sufijo` + lookahead negativo
// para que un sufijo no sea prefijo de otro (ej. "AT" NO matchea dentro de "ATR",
// "2" NO matchea dentro de "20"). Nunca sustituye por otra referencia.
const { sizeMatches } = require('./matcher');

function strip(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, ''); // quita tildes, conserva espacios y dígitos
}

// Construye la regex de familia a partir de raiz+sufijo (ambos son fragmentos regex).
function familyRegex(ref) {
  return new RegExp(`${ref.raiz}\\s*${ref.sufijo}(?![a-z0-9])`, 'i');
}

// ¿El título corresponde a esta referencia (marca + medida + familia)?
function familyMatch(ref, titulo) {
  const t = strip(titulo);
  if (!t.includes(strip(ref.marca))) return false;
  if (!sizeMatches(ref.medida, titulo)) return false;
  if (familyRegex(ref).test(t)) return true;
  const aliases = (ref.aliases || []).map(strip);
  return aliases.some((a) => a && t.includes(a));
}

// Devuelve el candidato exacto para la referencia, o null. Nunca aproximado.
// candidatos: [{ titulo, url }]
function pickExact(ref, candidatos) {
  const match = (candidatos || []).find((c) => familyMatch(ref, c.titulo));
  return match || null;
}

module.exports = { familyMatch, pickExact, familyRegex, strip };
