// sites.js — los 4 competidores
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
