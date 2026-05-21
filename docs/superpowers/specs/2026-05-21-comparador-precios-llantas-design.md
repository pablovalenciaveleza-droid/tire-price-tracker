# Diseño — Comparador de precios de llantas (primera medida)

- **Fecha:** 2026-05-21
- **Estado:** Aprobado para escribir plan de implementación
- **Proyecto:** tire-price-tracker — Interllantas Colombia

## 1. Contexto

Replanteo del proyecto original (que usaba un pipeline Puppeteer/Apify/Vision sobre 5 sitios escribiendo a Google Sheets). El nuevo enfoque es más simple y enfocado: comparar el precio de un **modelo específico de llanta** entre tiendas competidoras, contra el precio propio de Interllantas, para detectar dónde se puede mejorar el precio.

Caso de arranque (ejemplo manual): **Continental PowerContact 2, medida 185/60R14**. Precio benchmark Interllantas: **$331.900**.

## 2. Objetivo

Dada una **referencia** = `marca + modelo + medida`, encontrar ese modelo exacto en las 4 tiendas competidoras, guardar el link, extraer precio + descuento + features, y mostrar una tabla comparativa contra el precio de Interllantas.

## 3. Alcance

**En alcance (esta primera medida):**
- 1 referencia de ejemplo (Continental PowerContact 2 185/60R14).
- 4 tiendas: Virtual Llantas, Tu Llanta, La Rueda, Alkosto.
- Benchmark de Interllantas como valor de entrada (no se scrapea).
- Descubrimiento y persistencia de links (catálogo).
- Extracción de: precio normal, precio con descuento, % de descuento, etiqueta de oferta, beneficios de compra (instalación/envío gratis, financiación) y garantía.
- Reporte en la conversación/consola (tabla comparativa).
- Fallback de re-búsqueda y autocorrección de links.

**Fuera de alcance (fases futuras, no se construye ahora):**
- Lectura masiva del Excel de lista de precios de Interllantas.
- Landing interactiva y vistosa (fase 2).
- Procesamiento en lote de muchas medidas/marcas.
- Macrollantas (bloqueado por Cloudflare; pendiente con proxy residencial/servicio de pago).

## 4. Decisiones tomadas (brainstorming 2026-05-21)

| Tema | Decisión |
|---|---|
| Modelo de ejecución | Híbrido: Claude descubre/matchea y guarda links; un extractor liviano refresca precios |
| Match | Por modelo exacto, con matching tolerante a alias/typos |
| Tiendas | Virtual Llantas, Tu Llanta, La Rueda, Alkosto (Interllantas NO se scrapea) |
| Benchmark Interllantas | Viene de un Excel (futuro); para el ejemplo, valor manual $331.900 |
| Arquitectura | Enfoque A — catálogo de links |
| Reporte | Fase 1: en la conversación. Fase 2 (futura): landing |
| Datos extra | Descuento completo + beneficios de compra + garantía |
| Código viejo | Archivar en `legacy/` |
| Fallback URL | Re-buscar con el link de búsqueda, autocorregir; si no, marcar "revisar manual" |

## 5. Arquitectura y componentes

Cada módulo tiene una sola responsabilidad y se puede probar de forma aislada.

- **`catalog` (`data/catalog.json` + `catalog.js`)** — almacén persistente. Carga/guarda el estado por referencia y tienda. Es lo que evita rehacer el descubrimiento y permite el refresh.
- **`matcher.js`** — determina si un producto candidato *es* la referencia buscada. Tolerante a variantes de nombre y medida. Devuelve `{ matched: exacto|aproximado|ninguno, variante, score }`.
- **`extractors/<sitio>.js`** — uno por tienda. Recibe una URL de producto y devuelve `{ priceNormal, priceDiscount, discountPct, offerLabel, benefits, warranty, available }`. Técnica por sitio (ver §8).
- **`discover.js`** — para una referencia sin link guardado: arma `searchUrl`, obtiene candidatos, los pasa al `matcher`, guarda el `productUrl` ganador en el catálogo.
- **`refresh.js`** — recorre los `productUrl` guardados, invoca el extractor y actualiza el catálogo; dispara el fallback cuando hace falta.
- **`report.js`** — imprime la tabla comparativa contra el benchmark de Interllantas.
- **`index.js` (nuevo)** — orquesta: cargar referencia → discover/refresh → extraer → reportar.

**Rol híbrido (quién ejecuta qué):** el **descubrimiento** es donde está la "inteligencia" y se hace **asistido por Claude** la primera vez para una referencia nueva o cuando el match es dudoso (sobre todo en La Rueda, con IDs opacos): Claude busca, valida el match y confirma el `productUrl` que se guarda. El **refresh** de precios sobre links ya guardados es **totalmente automático** (script, barato y repetible). `discover.js` encapsula la lógica de búsqueda+matching para que tanto Claude como el script puedan invocarla; cuando el `matcher` da `aproximado`, se pide validación de Claude antes de fijar el link.

## 6. Modelo de datos (`data/catalog.json`)

```json
{
  "185/60R14|Continental|PowerContact 2": {
    "ref": {
      "brand": "Continental",
      "model": "PowerContact 2",
      "size": "185/60R14",
      "aliases": ["powercontact 2", "power contac 2", "powercontact2", "cpc2", "power contact 02", "fr powercontact 2"]
    },
    "interllantasPrice": 331900,
    "sites": {
      "virtualllantas": {
        "searchUrl": "https://www.virtualllantas.com/...",
        "productUrl": "https://www.virtualllantas.com/llanta-continental-powercontact-2-185-60r14_25033",
        "priceNormal": 443900,
        "priceDiscount": 332900,
        "discountPct": 25,
        "offerLabel": null,
        "benefits": ["envío gratis", "instalación gratis"],
        "warranty": null,
        "available": true,
        "status": "exacto",
        "lastChecked": "2026-05-21T..."
      },
      "tullanta":   { "...": "..." },
      "larueda":    { "...": "..." },
      "alkosto":    { "...": "..." }
    }
  }
}
```

La clave de referencia es `medida|marca|modelo`. `status` ∈ `exacto | aproximado | no_disponible | revisar_manual | bloqueado`.

## 7. Matching tolerante (componente crítico)

Los nombres reales observados varían mucho: `"PowerContact 2"` (Virtual Llantas), `"POWER CONTAC 2"` (Tu Llanta, con typo), `"CPC2"` (Alkosto), `"Power Contact 02"`, `"FR PowerContact 2"`.

Algoritmo:
1. **Normalizar** texto: minúsculas, quitar tildes, colapsar espacios, eliminar separadores. `"power contac 2"` y `"powercontact 2"` → forma canónica común.
2. **Alias de modelo:** lista editable por referencia (incluye `cpc2`). Si el título del candidato contiene cualquier alias normalizado → coincide el modelo.
3. **Marca:** el título debe contener la marca (`continental`).
4. **Medida:** validar la medida en sus variantes: `185/60R14` = `185/60 R14` = `185-60-14` = `185 60 14`.
5. **Resultado:** si marca + modelo + medida coinciden → `exacto`. Si coincide marca + medida pero el modelo es parecido pero no idéntico → `aproximado` (se reporta la variante encontrada para que el usuario confirme). Si no → `ninguno` → `no_disponible`.

Nunca se asume en silencio: el reporte siempre indica la variante hallada (ej. `82H`) y si fue exacto o aproximado.

## 8. Extractores por sitio

| Sitio | Plataforma | Técnica | Notas |
|---|---|---|---|
| Virtual Llantas | HTML server-rendered | `fetch` + parseo | URL slug+id; precio en HTML |
| Tu Llanta | HTML server-rendered | `fetch` + parseo | URL `/llantas/{marca}/{modelo}/{w-p-r}/{id}`; disponibilidad "consulte aquí" |
| La Rueda | Next.js SPA + Payload | Puppeteer (stealth) | URL con ID opaco `?producto=ID&promo=ID`; ruta directa puede dar 404 sin JS |
| Alkosto | Algolia SPA (Hybris) | Puppeteer (stealth) | búsqueda `?text=`; precio cargado por JS |

Selectores conocidos de Alkosto (verificados 2026-05-21): card `li.product__item.js-product-item`; título `h3.product__item__top__title`; precio vigente `span.price`; precio tachado `p.product__price--discounts__old`; badge `span.label-offer`; link `a[href*="/p/"]`. Los selectores de los otros sitios se confirman en implementación.

Se reutiliza `puppeteer-extra` + `puppeteer-extra-plugin-stealth` (ya instalados). Para `fetch` + parseo se evaluará `cheerio` (dependencia liviana) frente a regex de precio en el plan de implementación.

## 9. Datos a capturar por tienda

- `priceNormal` — precio de lista.
- `priceDiscount` — precio con descuento/promo (si hay).
- `discountPct` — calculado `(1 - priceDiscount/priceNormal)`, redondeado.
- `offerLabel` — etiqueta de oferta que muestre la página (ej. `-7%`), si existe.
- `benefits` — beneficios de compra detectados: instalación gratis, envío gratis, meses sin intereses/financiación.
- `warranty` — texto de garantía (años o km) si aparece.
- `available` — booleano.

## 10. Flujo de descubrimiento y refresh

```
referencia (ejemplo manual; futuro: fila de Excel)
   │
   ├─ ¿catalog tiene productUrl para el sitio?
   │     ├─ No  → discover: searchUrl → candidatos → matcher → guarda productUrl
   │     └─ Sí  → refresh: visita productUrl
   │
   ├─ extractor del sitio → { precios, descuento, benefits, warranty, available }
   │
   └─ report → tabla comparativa vs interllantasPrice
```

## 11. Fallback y autocorrección

Al refrescar, si el `productUrl` da 404 / precio nulo / el contenido ya no matchea con `matcher`:
1. Re-ejecutar `discover` con el `searchUrl` guardado.
2. Re-matchear y, si hay match, **actualizar el `productUrl`** en el catálogo y continuar.
3. Si tras re-buscar no hay match → `status: "revisar_manual"`, se resalta en el reporte.
4. Si la tienda responde con bloqueo (Cloudflare / 403, caso Macrollantas) → `status: "bloqueado"`.

## 12. Manejo de "no disponible"

Si una tienda no tiene la referencia en esa medida, se registra `available: false`, sin inventar precio. El reporte lo muestra explícito (no se promedia ni se compara).

## 13. Reporte (fase 1)

Tabla en la conversación/consola, ordenada por precio efectivo (con descuento), con la opción más barata destacada y el **% de diferencia vs. Interllantas**. Datos reales del ejemplo al 2026-05-21:

| Tienda | Precio normal | Con descuento | vs Interllantas ($331.900) | Estado |
|---|---|---|---|---|
| Tu Llanta | $345.100 | $320.943 (-7%) | −3,3% (más barato) | exacto |
| Virtual Llantas | $443.900 | $332.900 | +0,3% | exacto |
| Alkosto (CPC2) | por extraer | por extraer | — | exacto (Puppeteer) |
| La Rueda | por extraer | por extraer | — | por extraer (Puppeteer) |

## 14. Estructura de archivos

```
data/catalog.json          — almacén de referencias y links
catalog.js                 — carga/guarda el catálogo
matcher.js                 — matching tolerante
extractors/
  virtualllantas.js        — fetch
  tullanta.js              — fetch
  larueda.js               — puppeteer
  alkosto.js               — puppeteer
discover.js                — descubre y guarda links
refresh.js                 — refresca precios + fallback
report.js                  — tabla comparativa
index.js                   — orquestador (nuevo)
legacy/                    — código del enfoque viejo archivado
docs/superpowers/specs/    — este spec
```

El código del enfoque viejo (5 scrapers, `normalizer/`, `alerts/`, `reports/sheets.js`, `reports/email.js`, `config/`) se mueve a `legacy/` para posible reúso en la fase de la landing (p. ej. salida a Google Sheets).

## 15. Validación / pruebas

- **Matcher:** probar con los títulos reales observados (`"POWER CONTAC 2"`, `"CPC2"`, `"PowerContact 2"`) → todos deben matchear la referencia; un título de otra medida o modelo → no debe matchear.
- **Extractores fáciles:** Virtual Llantas y Tu Llanta deben devolver los precios conocidos ($443.900/$332.900 y $345.100/$320.943).
- **Extractores SPA:** La Rueda y Alkosto deben devolver precio vía Puppeteer; Alkosto debe resolver desde `/llanta-continental-cpc2-185-60-r14/p/051342184262`.
- **Fallback:** simular un `productUrl` roto → debe re-buscar y autocorregir.
- **Reporte:** debe calcular el % vs $331.900 y ordenar por precio con descuento.

## 16. Datos de referencia conocidos (para la implementación)

- Interllantas (benchmark): **$331.900**.
- Virtual Llantas: `https://www.virtualllantas.com/llanta-continental-powercontact-2-185-60r14_25033` → $443.900 / promo $332.900.
- Tu Llanta: `https://tullanta.com/llantas/continental/power-contac-2/185-60-14/27052` → $345.100 / promo $320.943 (−7%); disponibilidad "consulte aquí".
- La Rueda: tiene Continental (`https://larueda.co/llantas/marca/CONTINENTAL`); link de producto por descubrir (IDs opacos); requiere Puppeteer.
- Alkosto: `https://www.alkosto.com/llanta-continental-cpc2-185-60-r14/p/051342184262` (nombre "CPC2"); requiere Puppeteer.

## 17. Fases futuras (no ahora)

1. **Excel de Interllantas:** loader que lea la lista de precios (marca, modelo, medida, precio) y genere las referencias en lote.
2. **Landing interactiva y vistosa:** visualización del comparativo, fácil de usar.
3. **Macrollantas:** integrar vía proxy residencial colombiano o servicio anti-Cloudflare.
