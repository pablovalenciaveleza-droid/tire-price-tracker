// sites.js — los 4 competidores.
// NOTA: por ahora es un stub para la futura capa de I/O de descubrimiento (fase 2):
// `searchUrl(query)` se usará cuando `discover` busque candidatos en vivo y `refresh`
// re-descubra links rotos. En fase 1 los links se siembran en references.js (knownUrls),
// así que estas URLs aún no se invocan. La de Alkosto (?text=) está verificada;
// las de Virtual Llantas / Tu Llanta / La Rueda son tentativas y se confirmarán al cablear discover.
const SITES = {
  virtualllantas: {
    name: 'Virtual Llantas',
    type: 'fetch',
    searchUrl: (q) => `https://www.virtualllantas.com/buscar/${encodeURIComponent(q)}`,
  },
  tullanta: {
    name: 'Tu Llanta',
    type: 'fetch',
    searchUrl: (q) => `https://tullanta.com/buscar?q=${encodeURIComponent(q)}`,
  },
  larueda: {
    name: 'La Rueda',
    type: 'spa',
    searchUrl: (q) => `https://larueda.co/buscar?q=${encodeURIComponent(q)}`,
  },
  alkosto: {
    name: 'Alkosto',
    type: 'spa',
    searchUrl: (q) => `https://www.alkosto.com/search?text=${encodeURIComponent(q)}`,
  },
};
module.exports = { SITES };
