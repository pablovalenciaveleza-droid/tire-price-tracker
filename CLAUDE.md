# Tire Price Tracker — Comparador de precios (Interllantas)

Compara el precio de **modelos específicos de llanta** (marca + familia + medida) entre tiendas competidoras colombianas, contra el **PVP de Interllantas**, para detectar dónde conviene ajustar precio. Hoy enfocado en **Continental**; el diseño es multi-marca (solo hay que añadir datos).

> **Última actualización:** 2026-05-22 · **Rama activa:** `feature/multireferencia`

---

## Estado actual — ¿dónde vamos?

El **motor multi-referencia está completo y validado en vivo** (tareas T1–T9 + afinamientos). **75 tests** pasando (`node --test`).

- **Tiendas conectadas (4):** Virtual Llantas, Tu Llanta, La Rueda, Alkosto. (Macrollantas queda fuera: la bloquea Cloudflare.)
- **Interllantas NO se scrapea:** su PVP es el *ancla* y viene de `data/referencias.csv` (a futuro, de un Excel).
- **Referencias activas:** 12 Continental en `data/referencias.csv` (se quitó ProContact RX porque no se vende en Colombia).
- **Última corrida en vivo (las 13 originales):** resultados en `data/resultados.json`. Oportunidad destacada: La Rueda tiene PowerContact 2 195/65R15 a **−16% vs Interllantas**.
- **Censo de modelos Continental por medida×tienda:** `data/censo-continental.md`. Hallazgo: **UltraContact es el modelo más presente** (6/10 medidas en La Rueda y Virtual Llantas) y aún **no se trackea**.

### Pasos a seguir (en orden)
1. **Agregar UltraContact** a `data/referencias.csv` — falta que el usuario dé las medidas + PVP de Interllantas. Luego **re-correr todo** en vivo (`node index.js`) con las mejoras ya aplicadas (Virtual Llantas arreglado + matcher afinado) y revisar la tabla.
2. **Revisar PVP con brechas grandes** vs el mercado (ExtremeContact Sport 225/45R17 y ContiPremiumContact 5 215/55R17 salieron +50%/+80% sobre los competidores — verificar que el PVP de Interllantas sea correcto).
3. **Cerrar la rama:** mergear `feature/multireferencia` → `main` (GitHub: `pablovalenciaveleza-droid/tire-price-tracker`, privado).
4. **Fase 2 — la app servida** (su propio diseño): UI que muestra el comparativo **en vivo** leyendo `data/resultados.json` (progreso del scraping + tabla con links). Es el objetivo que pidió el usuario; aún sin construir.
5. **Futuro:** leer las referencias desde el Excel de Interllantas; Macrollantas vía proxy residencial/anti-Cloudflare; más marcas (solo añadir datos).

---

## Cómo correr

```bash
cd C:/Users/pvalencia/SCRAPING/tire-price-tracker
npm install            # deps: cheerio, puppeteer-extra (+ stealth)
node --test            # suite (75 tests), sin red
node index.js --lote   # corrida EN VIVO del lote de validación (3 refs)
node index.js          # corrida EN VIVO de todas las referencias
```
`node index.js` escribe el comparativo en consola + `data/resultados.json`, y cachea links en `data/links.json`. **Sin Google Sheets ni email** (eso es del enfoque viejo, ver Legacy).

---

## Arquitectura (módulos enfocados, probados con `node:test`)

| Archivo | Responsabilidad |
|---|---|
| `data/referencias.csv` | Las referencias a comparar: `marca,familia,medida,pvp_interllantas` (editable a mano) |
| `data/familias.json` | Por familia → `{ raiz, sufijo, aliases, excluir }` (cómo se reconoce el modelo) |
| `referencias.js` | Carga el CSV y resuelve cada ref con su familia |
| `family-matcher.js` | **Matching estricto por familia** (núcleo). `familyMatch`, `pickExact` |
| `search/<tienda>.js` | Búsqueda en vivo por tienda → candidatos `{titulo, url}` |
| `discover.js` | `discover(ref, siteId)`: busca + `pickExact` → link del producto exacto |
| `extractors/<tienda>.js` | `parse(html)` + `extract(url)`: precio/descuento/beneficios/garantía de la página de producto |
| `extractors/helpers.js` | `parseCop`, `extractJsonLdOffer`, `computeDiscount`, `detectBenefits`, `detectWarranty` |
| `extractors/render.js` | `renderHtml(url)` con Puppeteer stealth (sitios SPA) |
| `engine.js` | Orquesta refs × tiendas (caché híbrido + re-discover) → `data/resultados.json` |
| `report.js` | Tabla comparativa con %vs Interllantas + URL de origen |
| `index.js` | Entry point (`--lote` o todas) |
| `legacy/` | Enfoque viejo archivado (5 sitios + Google Sheets + email) |

---

## Reglas de matching (clave del proyecto)

- Coincidencia válida = **misma marca + misma medida + misma FAMILIA**. **Nunca sustituir** por otra referencia → si no hay match exacto, `no_encontrado`.
- La familia se reconoce con `raiz + sufijo` + *lookahead negativo*, para que un sufijo no sea prefijo de otro: **`AT` no matchea dentro de `ATR`**, `2` no dentro de `20`, etc.
- `aliases`: variaciones/abreviaturas (ej. La Rueda usa `CCATR`, `CCLX25`, `CPC2`). Se matchean con límites de palabra (`ccat` no matchea dentro de `ccatr`).
- `excluir`: términos que **descartan** el match. Ej.: PowerContact 2 excluye `"premium"` porque La Rueda etiqueta erróneamente al *PremiumContact 2* como `CPC2`.
- Familias sin sufijo (ej. **UltraContact**) usan `sufijo: ""`.

### Agregar una referencia / familia / marca
- **Nueva referencia:** añadir una fila a `data/referencias.csv`.
- **Nueva familia:** añadir entrada a `data/familias.json` (`raiz`/`sufijo`/`aliases`/`excluir`) y curar los nombres reales por tienda.
- **Nueva marca:** mismo mecanismo (el matcher ya es multi-marca).

---

## Particularidades por tienda (búsqueda)

- **La Rueda:** API JSON `/api/products/search?ancho=&serie=&rin=&tipo_filtro=dimension`. Títulos abreviados (`CCATR`); usar el campo legible `features.Modelo`. URLs de producto `/tienda/<id>`.
- **Alkosto:** Algolia (SPA, requiere `renderHtml`). Búsqueda por `marca+medida` (texto libre no filtra medida → se post-filtra con el matcher).
- **Virtual Llantas:** Magento. El listado por medida es incompleto → se usa `catalogsearch` + seguir redirects al producto canónico `/llanta-...`.
- **Tu Llanta:** sin búsqueda de texto → se pagina `/llantas/<marca>?page=N` **una sola vez por corrida** (catálogo cacheado en memoria) y se filtra local.
- **Precios JSON-LD** vienen como decimales (`"320943.00"`) → se parsean con `parseFloat`+`Math.round`, NO con `parseCop` (que es para `$345.100` con punto de miles).

---

## Legacy (enfoque viejo, en `legacy/`)

El proyecto empezó como un scraper de 5 sitios con Puppeteer/Apify/Claude Vision que escribía a Google Sheets y enviaba email. Eso quedó archivado en `legacy/` (puede reusarse algo para la app/dashboard de la fase 2). El motor actual NO usa Google Sheets, email ni Apify/Vision.
