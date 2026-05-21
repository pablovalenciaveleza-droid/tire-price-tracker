// Configuración de sitios a rastrear
// searchUrlTemplate: usa {size} como placeholder para la medida (ej. '185/60R14')
// selectors: selectores CSS para extraer datos de la página
//   - container : elemento padre de cada producto en la lista
//   - price     : precio normal
//   - promoPrice: precio tachado / precio de oferta (puede no existir)
//   - promoFlag : badge/texto que indica promoción activa
//   - brand     : nombre de la marca en la ficha de producto
//   - size      : medida/referencia del producto

const SITES = [
  {
    id: 'virtualllantas',
    name: 'Virtual Llantas',
    url: 'https://www.virtualllantas.com',
    searchUrlTemplate: 'https://www.virtualllantas.com/search?q={size}',
    selectors: {
      container: '.product-item, .product-card, article.product',
      price: '.price, .product-price, [class*="price"]',
      promoPrice: '.price--compare, .original-price, s.price, del',
      promoFlag: '.badge--sale, .tag-sale, [class*="sale"], [class*="descuento"]',
      brand: '.product-vendor, .brand, [class*="brand"]',
      size: '.product-title, h2.title, .product-name',
    },
  },
  {
    id: 'tullanta',
    name: 'Tu Llanta',
    url: 'https://www.tullanta.com',
    searchUrlTemplate: 'https://www.tullanta.com/?s={size}&post_type=product',
    selectors: {
      container: '.product, li.product, .woocommerce-loop-product',
      price: '.price ins .amount, .price .amount, .woocommerce-Price-amount',
      promoPrice: '.price del .amount, del .woocommerce-Price-amount',
      promoFlag: '.onsale, .badge-sale',
      brand: '.product_title, h2.woocommerce-loop-product__title',
      size: '.product_title, h2.woocommerce-loop-product__title',
    },
  },
  {
    id: 'interllantas',
    name: 'Interllantas',
    url: 'https://www.interllantas.com',
    searchUrlTemplate: 'https://www.interllantas.com/catalogsearch/result/?q={size}',
    isBenchmark: true, // referencia para cálculo de alertas
    selectors: {
      container: '.product-item, .item.product',
      price: '.price, [data-price-type="finalPrice"] .price',
      promoPrice: '[data-price-type="oldPrice"] .price, .old-price .price',
      promoFlag: '.sale, .special-price, [class*="discount"]',
      brand: '.product-item-brand, .brand-name',
      size: '.product-item-name, .product-name a',
    },
  },
  {
    id: 'llantas_com_co',
    name: 'Llantas.com.co',
    url: 'https://www.llantas.com.co',
    searchUrlTemplate: 'https://www.llantas.com.co/search?type=product&q={size}',
    selectors: {
      container: '.product-card, .grid-product, .product-item',
      price: '.product-card__price, .price__regular, .price',
      promoPrice: '.price__compare, .price__was, del',
      promoFlag: '[class*="sale"], [class*="oferta"], .badge',
      brand: '.product-card__vendor, .vendor',
      size: '.product-card__title, .grid-product__title',
    },
  },
  {
    id: 'llantasyaros',
    name: 'Llantas y Aros',
    url: 'https://www.llantasyaros.com',
    searchUrlTemplate: 'https://www.llantasyaros.com/?s={size}&post_type=product',
    selectors: {
      container: '.product, li.product, .woocommerce-loop-product',
      price: '.price ins .amount, .price .amount, .woocommerce-Price-amount',
      promoPrice: '.price del .amount, del .woocommerce-Price-amount',
      promoFlag: '.onsale, .badge-sale, .oferta',
      brand: '.product_title, h2.woocommerce-loop-product__title',
      size: '.product_title, h2.woocommerce-loop-product__title',
    },
  },
];

const BENCHMARK_SITE_ID = SITES.find((s) => s.isBenchmark)?.id || 'interllantas';

module.exports = { SITES, BENCHMARK_SITE_ID };
