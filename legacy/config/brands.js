// Categorías de marcas a comparar
// Para agregar una nueva categoría: añadir una nueva clave con array de marcas
const BRANDS = {
  premium: ['Falken', 'Yokohama', 'Bridgestone'],
  // midrange: ['Kumho', 'Hankook'],  // ejemplo para futura categoría
};

// Lista plana de todas las marcas (para búsqueda)
const ALL_BRANDS = Object.values(BRANDS).flat();

module.exports = { BRANDS, ALL_BRANDS };
