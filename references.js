// references.js — referencia de ejemplo (luego vendrá del Excel)
const EXAMPLE = {
  brand: 'Continental',
  model: 'PowerContact 2',
  size: '185/60R14',
  interllantasPrice: 331900,
  aliases: ['powercontact 2', 'power contac 2', 'cpc2', 'power contact 02', 'fr powercontact 2'],
  // Links directos conocidos al 2026-05-21 (semilla para el catálogo):
  knownUrls: {
    virtualllantas: 'https://www.virtualllantas.com/llanta-continental-powercontact-2-185-60r14_25033',
    tullanta: 'https://tullanta.com/llantas/continental/power-contac-2/185-60-14/27052',
    alkosto: 'https://www.alkosto.com/llanta-continental-cpc2-185-60-r14/p/051342184262',
    // La Rueda NO lleva PowerContact 2 en 185/60R14 (su Continental más cercano es
    // UltraContact, id=15604, que es OTRO modelo). Por eso NO se siembra 'larueda' aquí:
    // la corrida la marcará "no_disponible". Formato de URL de La Rueda: /tienda/<id>.
  },
};
module.exports = { EXAMPLE };
