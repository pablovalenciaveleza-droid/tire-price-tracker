# Diseño — Motor multi-referencia (comparador de precios)

- **Fecha:** 2026-05-21
- **Estado:** Aprobado para escribir plan de implementación
- **Rama:** `feature/multireferencia`
- **Proyecto:** tire-price-tracker — Interllantas Colombia

## 1. Contexto

El comparador actual (en `main`) procesa **una** referencia (Continental PowerContact 2 185/60R14) usando links sembrados (`index.js:20`), sin búsqueda en vivo (`discover`/`refresh` no cableados). Este motor lo amplía a **muchas referencias** buscadas en vivo, con matching estricto por familia y URL de origen, produciendo un JSON que una **app servida (fase posterior)** consumirá.

## 2. Objetivo

Para cada referencia `(marca, familia, medida)` de un archivo de datos editable, buscar en vivo en las 4 tiendas el producto **exacto** de esa familia, extraer precio/descuento/beneficios/garantía + **URL de origen + título encontrado**, y escribir un JSON de resultados comparado contra el PVP de Interllantas.

## 3. Alcance

**En alcance:** archivo de referencias editable; catálogo de familias multi-marca (poblado con Continental); adaptadores de búsqueda por tienda; matching estricto por familia; caché híbrido (guardar links, refrescar precio); salida JSON; validación por lote.

**Fuera de alcance (fases futuras):** la app servida (su propio spec); otras marcas además de Continental (el formato ya las soporta, solo se añaden datos); Macrollantas (Cloudflare); lectura desde el Excel de Interllantas (por ahora CSV).

## 4. Decisiones tomadas (brainstorming 2026-05-21)

| Tema | Decisión |
|---|---|
| Input de referencias | Archivo editable `data/referencias.csv` |
| Marcas | Diseño multi-marca; poblar solo Continental ahora |
| Matching | Misma marca + medida + FAMILIA; nunca sustituir; `no_encontrado` si no hay exacto; ambigüedad → `no_encontrado` |
| Caché | Híbrido: guardar link descubierto, refrescar precio; re-buscar si el link cae |
| Lote de validación | PowerContact 2 195/65R15 + CrossContact ATR y LX25 en 215/65R16 |
| Salida | `data/resultados.json` (fuente de la app) + `catalog.json` para links |
| URL de origen | Obligatoria por cada precio, en la salida |

## 5. Componentes

- **Reutiliza:** `extractors/{virtualllantas,tullanta,alkosto,larueda}.js` (`parse(html)` de página de producto), `extractors/helpers.js`, `extractors/render.js`, `catalog.js`.
- **Nuevo:**
  - `data/referencias.csv` — las referencias (`marca,familia,medida,pvp_interllantas`).
  - `data/familias.json` — catálogo de familias → `{ raiz, sufijo, aliases }`, multi-marca.
  - `referencias.js` — loader del CSV → array de refs (con su familia resuelta).
  - `search/<tienda>.js` — un adaptador por tienda: `search(size, ref) → Promise<[{ titulo, url }]>`.
  - `family-matcher.js` — matching estricto por familia (envuelve/usa `matcher.js`).
  - `engine.js` — orquesta refs × tiendas (discover/refresh) y arma `resultados.json`.
- **Se modifica (con OK del usuario, ya otorgado):**
  - `matcher.js` — añadir matching por familia (raíz+sufijo tolerante).
  - `discover.js` — capa de búsqueda I/O + selección solo `exacto`.
  - `index.js` — reescrito como entry point del motor multi-referencia (el de 1 ref queda en historial de `main`).
  - `report.js` — añadir URL + título encontrado + soporte multi-referencia.

## 6. Modelo de datos

**`data/referencias.csv`** (las 13; ampliable a mano):
```
marca,familia,medida,pvp_interllantas
Continental,PowerContact 2,205/55R16,473900
Continental,PowerContact 2,195/65R15,452900
Continental,PowerContact 2,175/70R14,357900
Continental,PowerContact 2,205/65R15,523515
Continental,PowerContact 2,195/55R16,474033
Continental,CrossContact ATR,215/65R16,613859
Continental,CrossContact LX25,215/65R16,573945
Continental,ContiCrossContact AT,235/65R17,458900
Continental,ProContact RX,225/45R17,592824
Continental,ExtremeContact Sport,225/45R17,402900
Continental,CrossContact ATR,265/60R18,1170900
Continental,CrossContact LX25,265/60R18,1091900
Continental,ContiPremiumContact 5,215/55R17,505200
```

**`data/familias.json`** (clave `marca|familia`; `raiz`/`sufijo`/`aliases` se **curan investigando** las variaciones reales por tienda):
```json
{
  "Continental|PowerContact 2":     { "raiz": "power ?contac?t", "sufijo": "2",    "aliases": ["cpc2"] },
  "Continental|CrossContact ATR":   { "raiz": "cross ?contact",  "sufijo": "atr",  "aliases": [] },
  "Continental|CrossContact LX25":  { "raiz": "cross ?contact",  "sufijo": "lx ?25","aliases": [] },
  "Continental|ContiCrossContact AT": { "raiz": "cross ?contact","sufijo": "at",   "aliases": [] },
  "Continental|ProContact RX":      { "raiz": "pro ?contact",    "sufijo": "rx",   "aliases": [] },
  "Continental|ExtremeContact Sport": { "raiz": "extreme ?contact","sufijo": "sport","aliases": [] },
  "Continental|ContiPremiumContact 5": { "raiz": "premium ?contact","sufijo": "5", "aliases": [] }
}
```

**`data/resultados.json`** (salida; fuente de la app):
```json
{
  "215/65R16|Continental|CrossContact ATR": {
    "ref": { "marca": "Continental", "familia": "CrossContact ATR", "medida": "215/65R16" },
    "pvpInterllantas": 613859,
    "tiendas": {
      "tullanta": {
        "found": true, "priceNormal": 0, "priceDiscount": 0, "discountPct": 0,
        "offerLabel": null, "benefits": [], "warranty": null,
        "url": "https://...", "tituloEncontrado": "CONTINENTAL CrossContact ATR 215/65 R16 ...",
        "vsInterllantas": "-2.1%", "status": "exacto", "lastChecked": "..."
      },
      "virtualllantas": { "...": "..." },
      "larueda": { "found": false, "status": "no_encontrado", "lastChecked": "..." },
      "alkosto": { "...": "..." }
    }
  }
}
```

## 7. Matching por familia (núcleo — resuelve ATR ⊃ AT)

Un candidato matchea la referencia si **TODO** lo siguiente se cumple sobre el título (en minúsculas, sin tildes):
1. **Marca:** contiene la marca (`continental`).
2. **Medida:** misma medida vía `sizeTriplet` (ya existe en `matcher.js:8-11`).
3. **Familia:** el título cumple el patrón de la familia, construido como `raiz` + separador opcional + `sufijo`, con **lookahead negativo** para que el sufijo no sea prefijo de otro:
   - Regex efectiva por familia: `/{raiz}\s*{sufijo}(?![a-z0-9])/i` aplicada al título original.
   - Esto hace que **`at` NO matchee dentro de `atr`** (tras "at" viene "r", bloqueado por `(?![a-z0-9])`), ni `2` dentro de `20`, etc.
   - Alternativamente, si el título contiene un **alias explícito** de la familia (ej. `cpc2`), también cuenta.
4. **Conservador:** si un título pudiera satisfacer **dos** familias hermanas (no debería con el lookahead, pero por seguridad se verifica), → `no_encontrado`. Nunca se elige por "la más parecida".

Casos de prueba obligatorios (títulos reales/variantes):
- "CONTINENTAL CrossContact ATR 215/65R16" → matchea ATR, **NO** matchea AT ni LX25.
- "Continental ContiCrossContact AT 235/65 R17" → matchea AT, **NO** ATR.
- "Continental CrossContact LX25 215/65R16" → matchea LX25, **NO** ATR/AT.
- "Llanta CONTINENTAL CPC2 185/60 R14" → matchea PowerContact 2 vía alias `cpc2`.
- "CONTINENTAL POWER CONTAC 2 ..." → matchea PowerContact 2 (raíz tolerante a espacio + typo).
- "Continental EcoContact 6 215/65R16" (otra familia, misma marca+medida) → `no_encontrado` (no sustituye).

## 8. Adaptadores de búsqueda por tienda

Interfaz uniforme: `search(size, ref) → Promise<[{ titulo, url }]>`.
- **La Rueda** (`search/larueda.js`): API JSON `GET /api/products/search?ancho=<W>&serie=<S>&rin=<R>&tipo_filtro=dimension&tipo_vehiculo=auto` → mapear productos a `{ titulo: nombre, url: '/tienda/' + id }`.
- **Alkosto** (`search/alkosto.js`): `https://www.alkosto.com/search?text=<marca+familia+medida>` → `render` → cards `li.product__item` → `{ titulo: h3.product__item__top__title, url: a[href*="/p/"] }`.
- **Virtual Llantas** (`search/virtualllantas.js`): **investigar** la URL de búsqueda real y el parseo de la lista (no verificado hoy), luego `fetch`+cheerio.
- **Tu Llanta** (`search/tullanta.js`): **investigar** (tiene rutas jerárquicas `/llantas/marca/modelo/medida/id`; evaluar construir URL directa vs su buscador), luego `fetch`+cheerio.

La **investigación de búsquedas y la curación de `familias.json`** se hace como primer paso del plan, contra resultados reales, antes de la corrida masiva. Si una tienda bloquea (CAPTCHA/Cloudflare/403) → `status: bloqueado`, sin evadir.

## 9. Flujo del motor (por cada ref × tienda)

```
cargar referencias.csv + familias.json
para cada ref:
  para cada tienda:
    ¿catalog tiene productUrl para (ref, tienda)?
      sí → extract(productUrl)  (refrescar precio)
            └ si !available o ya no matchea la familia → re-discover
      no → discover:
            candidatos = search(medida, ref)
            ganador = pickExact(ref, candidatos)   // solo 'exacto'; ambiguo→null
            si ganador → guardar productUrl en catalog → extract(productUrl)
            si no      → status = no_encontrado
    registrar resultado (precio, descuento, url, tituloEncontrado, status)
escribir data/resultados.json + resumen en consola
```

`pickExact` (ajuste de `discover.js`): devuelve solo el candidato con `matched === 'exacto'`; **nunca** `aproximado`. Verifica el título contra `family-matcher`.

## 10. Estados / errores

`exacto` | `no_encontrado` | `bloqueado` (403/Cloudflare) | `error` (excepción/red). Ambigüedad de familia → `no_encontrado`. Nunca se inventa ni sustituye un precio.

## 11. Validación / pruebas

- **Tests unitarios de `family-matcher`** con todos los casos de §7 (incluido ATR/AT/LX25 y CPC2). Deterministas, sin red.
- **Tests de adaptadores `search`**: contra fixtures de resultados reales guardados (un fixture de listado por tienda), verificando que extraen `{titulo,url}` y que `pickExact` elige el correcto.
- **Lote de validación en vivo** (tras tests): PowerContact 2 195/65R15 + CrossContact ATR 215/65R16 + CrossContact LX25 215/65R16. Se muestran resultados con URLs; si OK → las 13.
- **Sin nuevas dependencias** (fetch nativo, cheerio, puppeteer ya instalados).

## 12. Cambios al código actual (stop conditions — OK otorgado)

- `matcher.js`: añadir `familyMatch(ref, titulo)` (o integrar en `matchProduct`) con el patrón raíz+sufijo+lookahead; conservar lo existente para no romper tests previos.
- `discover.js`: añadir adaptadores `search` (vía `search/*`) y `pickExact` (solo exacto).
- `index.js`: reescrito como entry point del motor (itera referencias.csv). El comportamiento de 1 referencia queda documentado en `main`.
- `report.js`: añadir `url` y `tituloEncontrado` a `buildRows`/salida, y soporte multi-referencia (iterar varias entries).

## 13. Fases futuras

1. **App servida** (su propio spec) que consume `data/resultados.json` y muestra el comparativo en vivo (progreso + tabla con links).
2. **Más marcas/medidas**: solo añadir filas a `referencias.csv` y entradas a `familias.json`.
3. **Excel de Interllantas** como fuente de `referencias.csv`.
4. **Macrollantas** vía proxy residencial / servicio anti-Cloudflare.
