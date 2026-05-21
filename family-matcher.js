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
  const suf = ref.sufijo ? `\\s*${ref.sufijo}` : ''; // familias sin sufijo (ej. UltraContact)
  return new RegExp(`${ref.raiz}${suf}(?![a-z0-9])`, 'i');
}

// ¿El título corresponde a esta referencia (marca + medida + familia)?
function familyMatch(ref, titulo) {
  const t = strip(titulo);
  if (!t.includes(strip(ref.marca))) return false;
  if (!sizeMatches(ref.medida, titulo)) return false;
  // Términos que DESCARTAN el match (ej. PowerContact 2 excluye "premium" para no
  // confundirse con PremiumContact 2, que La Rueda etiqueta erróneamente como "CPC2").
  if ((ref.excluir || []).some((x) => x && t.includes(strip(x)))) return false;
  if (familyRegex(ref).test(t)) return true;
  // Aliases (ej. abreviaturas de La Rueda: "ccatr", "cclx25", "ccat") con límites de
  // palabra para que un alias no matchee dentro de otro (p.ej. "ccat" NO en "ccatr").
  return (ref.aliases || []).some((a) => {
    if (!a) return false;
    const na = strip(a).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?<![a-z0-9])${na}(?![a-z0-9])`, 'i').test(t);
  });
}

// Devuelve el candidato exacto para la referencia, o null. Nunca aproximado.
// candidatos: [{ titulo, url }]
function pickExact(ref, candidatos) {
  const match = (candidatos || []).find((c) => familyMatch(ref, c.titulo));
  return match || null;
}

module.exports = { familyMatch, pickExact, familyRegex, strip };
