# Comparador de precios de llantas — Plan de Implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Comparar el precio de un modelo de llanta (ej. Continental PowerContact 2 185/60R14) entre 4 tiendas y contra el precio de Interllantas, con descubrimiento y persistencia de links, fallback de autocorrección y reporte en consola.

**Architecture:** Catálogo de links en `data/catalog.json`. Módulos puros y aislados (catalog, matcher, report, helpers) probados con `node:test`. Extractores por sitio que separan I/O (`extract(url)`) de parseo puro (`parse(html)`), probados contra fixtures de HTML real; la extracción prioriza JSON-LD sobre selectores CSS. Descubrimiento asistido por Claude la primera vez; refresh automático con re-búsqueda si un link cae.

**Tech Stack:** Node.js ≥18 (CommonJS), `node:test` + `node:assert` (built-in, sin deps de test), `cheerio` (parseo HTML), `puppeteer-extra` + `puppeteer-extra-plugin-stealth` (ya instalados, para sitios SPA), `fetch` global de Node 18.

**Spec:** `docs/superpowers/specs/2026-05-21-comparador-precios-llantas-design.md`

---

## File Structure

| Archivo | Responsabilidad |
|---|---|
| `data/catalog.json` | Almacén persistente de referencias y links |
| `catalog.js` | Cargar/guardar el catálogo; get/set por referencia y sitio |
| `matcher.js` | Matching tolerante: normalización, alias, medida → exacto/aproximado/ninguno |
| `extractors/helpers.js` | Funciones puras compartidas: `parseCop`, `extractJsonLdOffer`, `computeDiscount`, `detectBenefits`, `detectWarranty` |
| `extractors/tullanta.js` | `parse(html)` + `extract(url)` — fetch |
| `extractors/virtualllantas.js` | `parse(html)` + `extract(url)` — fetch |
| `extractors/alkosto.js` | `parse(html)` + `extract(url)` — Puppeteer render |
| `extractors/larueda.js` | `parse(html)` + `extract(url)` — Puppeteer render |
| `extractors/render.js` | `renderHtml(url)` con Puppeteer stealth (I/O compartido SPA) |
| `discover.js` | Buscar candidatos en un sitio, matchear, devolver `productUrl` |
| `refresh.js` | Refrescar precios de links guardados + fallback de re-búsqueda |
| `report.js` | Tabla comparativa vs benchmark Interllantas |
| `index.js` | Orquestador (reemplaza el viejo, archivado en `legacy/`) |
| `sites.js` | Config de los 4 sitios: id, nombre, `searchUrl(query)`, tipo (`fetch`/`spa`) |
| `references.js` | Referencia de ejemplo (Continental PowerContact 2 185/60R14) |
| `tests/fixtures/*.html` | HTML real capturado de cada tienda |
| `legacy/` | Código del enfoque viejo archivado |

---

## Task 0: Inicializar repo, scaffolding y archivar código viejo

**Files:**
- Create: `.gitignore` (si falta), `data/.gitkeep`, `tests/fixtures/.gitkeep`, `extractors/.gitkeep`
- Move: enfoque viejo → `legacy/`

- [ ] **Step 1: Inicializar git (pedir confirmación al usuario antes de ejecutar)**

```bash
cd /c/Users/pvalencia/SCRAPING/tire-price-tracker
git init
```

- [ ] **Step 2: Asegurar .gitignore**

Verificar que `.gitignore` contiene al menos:
```
node_modules/
.env
credentials/google-credentials.json
tire-price-tracker-*.json
```

- [ ] **Step 3: Archivar el enfoque viejo en `legacy/`**

```bash
mkdir -p legacy
git mv scrapers normalizer alerts reports config index.js legacy/ 2>/dev/null || (mkdir -p legacy && mv scrapers normalizer alerts reports config index.js legacy/)
```
(El `index.js` nuevo se crea en la Task 12.)

- [ ] **Step 4: Crear carpetas del nuevo enfoque**

```bash
mkdir -p data tests/fixtures extractors
touch data/.gitkeep tests/fixtures/.gitkeep
```

- [ ] **Step 5: Instalar cheerio**

```bash
npm install cheerio
```
Expected: cheerio añadido a `dependencies` en package.json.

- [ ] **Step 6: Añadir script de test a package.json**

Modificar `package.json` `scripts` para:
```json
"test": "node --test"
```

- [ ] **Step 7: Commit**

```bash
git add -A
git commit -m "chore: scaffolding nuevo enfoque + archivar legacy + cheerio + node:test"
```

---

## Task 1: `catalog.js` — almacén de referencias

**Files:**
- Create: `catalog.js`
- Test: `tests/catalog.test.js`

- [ ] **Step 1: Escribir el test que falla**

```js
// tests/catalog.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { loadCatalog, saveCatalog, refKey, upsertSite } = require('../catalog');

test('refKey arma la clave medida|marca|modelo', () => {
  assert.strictEqual(
    refKey({ size: '185/60R14', brand: 'Continental', model: 'PowerContact 2' }),
    '185/60R14|Continental|PowerContact 2',
  );
});

test('loadCatalog devuelve {} si el archivo no existe', () => {
  const p = path.join(os.tmpdir(), `cat-${Date.now()}.json`);
  assert.deepStrictEqual(loadCatalog(p), {});
});

test('saveCatalog + loadCatalog hacen round-trip', () => {
  const p = path.join(os.tmpdir(), `cat-${Date.now()}.json`);
  const data = { 'k': { ref: { brand: 'X' }, sites: {} } };
  saveCatalog(p, data);
  assert.deepStrictEqual(loadCatalog(p), data);
  fs.unlinkSync(p);
});

test('upsertSite crea y actualiza el sitio de una referencia', () => {
  const cat = {};
  const ref = { size: '185/60R14', brand: 'Continental', model: 'PowerContact 2' };
  upsertSite(cat, ref, 'tullanta', { priceNormal: 345100, status: 'exacto' });
  const key = refKey(ref);
  assert.strictEqual(cat[key].sites.tullanta.priceNormal, 345100);
  upsertSite(cat, ref, 'tullanta', { priceNormal: 320000 });
  assert.strictEqual(cat[key].sites.tullanta.priceNormal, 320000);
  assert.strictEqual(cat[key].sites.tullanta.status, 'exacto'); // se preserva
});
```

- [ ] **Step 2: Ejecutar el test (debe fallar)**

Run: `node --test tests/catalog.test.js`
Expected: FAIL — "Cannot find module '../catalog'".

- [ ] **Step 3: Implementar `catalog.js`**

```js
// catalog.js
const fs = require('node:fs');

const DEFAULT_PATH = require('node:path').join(__dirname, 'data', 'catalog.json');

function refKey(ref) {
  return `${ref.size}|${ref.brand}|${ref.model}`;
}

function loadCatalog(p = DEFAULT_PATH) {
  try {
    return JSON.parse(fs.readFileSync(p, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return {};
    throw err;
  }
}

function saveCatalog(p = DEFAULT_PATH, data) {
  // permite saveCatalog(data) usando ruta por defecto
  if (typeof p === 'object' && data === undefined) { data = p; p = DEFAULT_PATH; }
  fs.writeFileSync(p, JSON.stringify(data, null, 2), 'utf8');
}

function upsertSite(catalog, ref, siteId, fields) {
  const key = refKey(ref);
  if (!catalog[key]) catalog[key] = { ref, interllantasPrice: ref.interllantasPrice ?? null, sites: {} };
  catalog[key].sites[siteId] = { ...(catalog[key].sites[siteId] || {}), ...fields, lastChecked: new Date().toISOString() };
  return catalog[key].sites[siteId];
}

module.exports = { loadCatalog, saveCatalog, refKey, upsertSite, DEFAULT_PATH };
```

- [ ] **Step 4: Ejecutar el test (debe pasar)**

Run: `node --test tests/catalog.test.js`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add catalog.js tests/catalog.test.js
git commit -m "feat: catalog.js — almacén de referencias con round-trip"
```

---

## Task 2: `matcher.js` — matching tolerante (núcleo)

**Files:**
- Create: `matcher.js`
- Test: `tests/matcher.test.js`

- [ ] **Step 1: Escribir el test que falla (con nombres reales observados)**

```js
// tests/matcher.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const { normalize, sizeMatches, matchProduct } = require('../matcher');

const ref = {
  brand: 'Continental',
  model: 'PowerContact 2',
  size: '185/60R14',
  aliases: ['powercontact 2', 'power contac 2', 'cpc2', 'power contact 02', 'fr powercontact 2'],
};

test('normalize compacta a alfanumérico sin tildes', () => {
  assert.strictEqual(normalize('PowerContact 2'), 'powercontact2');
  assert.strictEqual(normalize('POWER CONTAC 2'), 'powercontac2');
  assert.strictEqual(normalize('CPC2'), 'cpc2');
});

test('sizeMatches acepta variantes de la medida', () => {
  assert.ok(sizeMatches('185/60R14', '185/60 R14'));
  assert.ok(sizeMatches('185/60R14', '185-60-14'));
  assert.ok(sizeMatches('185/60R14', '185 60 14'));
  assert.ok(!sizeMatches('185/60R14', '185/65R14'));
});

test('matchProduct: Virtual Llantas (PowerContact 2) → exacto', () => {
  const r = matchProduct(ref, 'Llanta CONTINENTAL PowerContact 2 185/60R14 82H');
  assert.strictEqual(r.matched, 'exacto');
});

test('matchProduct: Tu Llanta (POWER CONTAC 2, typo) → exacto', () => {
  const r = matchProduct(ref, 'CONTINENTAL POWER CONTAC 2 185/60 R14');
  assert.strictEqual(r.matched, 'exacto');
});

test('matchProduct: Alkosto (CPC2) → exacto', () => {
  const r = matchProduct(ref, 'Llanta CONTINENTAL CPC2 185/60 R14');
  assert.strictEqual(r.matched, 'exacto');
});

test('matchProduct: otra medida → ninguno', () => {
  const r = matchProduct(ref, 'Llanta CONTINENTAL PowerContact 2 185/65R14');
  assert.strictEqual(r.matched, 'ninguno');
});

test('matchProduct: misma marca+medida, modelo distinto → aproximado', () => {
  const r = matchProduct(ref, 'Llanta CONTINENTAL EcoContact 6 185/60R14');
  assert.strictEqual(r.matched, 'aproximado');
});
```

- [ ] **Step 2: Ejecutar el test (debe fallar)**

Run: `node --test tests/matcher.test.js`
Expected: FAIL — "Cannot find module '../matcher'".

- [ ] **Step 3: Implementar `matcher.js`**

```js
// matcher.js
function normalize(s) {
  return (s || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // quita tildes
    .replace(/[^a-z0-9]/g, '');                       // solo alfanumérico
}

function sizeTriplet(s) {
  const m = (s || '').match(/(\d{3})\D{0,3}(\d{2})\D{0,3}(\d{2})/);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : null;
}

function sizeMatches(refSize, text) {
  const a = sizeTriplet(refSize);
  const b = sizeTriplet(text);
  return !!a && a === b;
}

function matchProduct(ref, title) {
  const nTitle = normalize(title);
  const brandOk = nTitle.includes(normalize(ref.brand));
  const sizeOk = sizeMatches(ref.size, title);
  const aliases = [ref.model, ...(ref.aliases || [])].map(normalize);
  const modelOk = aliases.some((a) => a && nTitle.includes(a));

  if (brandOk && sizeOk && modelOk) return { matched: 'exacto', title };
  if (brandOk && sizeOk && !modelOk) return { matched: 'aproximado', title };
  return { matched: 'ninguno', title };
}

module.exports = { normalize, sizeTriplet, sizeMatches, matchProduct };
```

- [ ] **Step 4: Ejecutar el test (debe pasar)**

Run: `node --test tests/matcher.test.js`
Expected: PASS (7 tests).

- [ ] **Step 5: Commit**

```bash
git add matcher.js tests/matcher.test.js
git commit -m "feat: matcher.js — matching tolerante a alias/typos/medida"
```

---

## Task 3: `extractors/helpers.js` — parseo puro compartido

**Files:**
- Create: `extractors/helpers.js`
- Test: `tests/helpers.test.js`

- [ ] **Step 1: Escribir el test que falla**

```js
// tests/helpers.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const { parseCop, extractJsonLdOffer, computeDiscount, detectBenefits, detectWarranty } = require('../extractors/helpers');

test('parseCop extrae enteros COP', () => {
  assert.strictEqual(parseCop('$443.900'), 443900);
  assert.strictEqual(parseCop('$ 320.943 c/u'), 320943);
  assert.strictEqual(parseCop('1.850.000'), 1850000);
  assert.strictEqual(parseCop(''), null);
});

test('extractJsonLdOffer lee precio de JSON-LD Product', () => {
  const html = `<html><head>
    <script type="application/ld+json">
    {"@type":"Product","name":"Llanta","offers":{"@type":"Offer","price":"332900","priceCurrency":"COP"}}
    </script></head><body></body></html>`;
  assert.strictEqual(extractJsonLdOffer(html), 332900);
});

test('extractJsonLdOffer devuelve null si no hay JSON-LD', () => {
  assert.strictEqual(extractJsonLdOffer('<html></html>'), null);
});

test('computeDiscount calcula porcentaje', () => {
  assert.deepStrictEqual(computeDiscount(443900, 332900), { priceNormal: 443900, priceDiscount: 332900, discountPct: 25 });
  assert.deepStrictEqual(computeDiscount(345100, 345100), { priceNormal: 345100, priceDiscount: 345100, discountPct: 0 });
});

test('detectBenefits detecta beneficios de compra', () => {
  const txt = 'Envío gratis. Instalación gratis. Paga hasta 12 meses sin intereses.';
  const b = detectBenefits(txt);
  assert.ok(b.includes('envío gratis'));
  assert.ok(b.includes('instalación gratis'));
  assert.ok(b.includes('financiación'));
});

test('detectWarranty detecta garantía', () => {
  assert.strictEqual(detectWarranty('Garantía de 2 años'), '2 años');
  assert.strictEqual(detectWarranty('sin texto'), null);
});
```

- [ ] **Step 2: Ejecutar el test (debe fallar)**

Run: `node --test tests/helpers.test.js`
Expected: FAIL — "Cannot find module '../extractors/helpers'".

- [ ] **Step 3: Implementar `extractors/helpers.js`**

```js
// extractors/helpers.js
const cheerio = require('cheerio');

function parseCop(text) {
  if (!text) return null;
  const digits = String(text).replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : null;
}

function extractJsonLdOffer(html) {
  const $ = cheerio.load(html);
  let price = null;
  $('script[type="application/ld+json"]').each((_, el) => {
    if (price !== null) return;
    let data;
    try { data = JSON.parse($(el).contents().text()); } catch { return; }
    const nodes = Array.isArray(data) ? data : (data['@graph'] || [data]);
    for (const node of nodes) {
      const offers = node && node.offers;
      const offer = Array.isArray(offers) ? offers[0] : offers;
      if (offer && offer.price != null) { price = parseCop(String(offer.price)); return; }
    }
  });
  return price;
}

function computeDiscount(priceNormal, priceDiscount) {
  const n = priceNormal || priceDiscount || null;
  const d = priceDiscount || priceNormal || null;
  const pct = n && d && n > d ? Math.round((1 - d / n) * 100) : 0;
  return { priceNormal: n, priceDiscount: d, discountPct: pct };
}

function detectBenefits(text) {
  const t = (text || '').toLowerCase();
  const out = [];
  if (/env[ií]o\s+gratis/.test(t)) out.push('envío gratis');
  if (/instalaci[oó]n\s+gratis/.test(t)) out.push('instalación gratis');
  if (/(sin\s+intereses|meses?\s+sin|financ)/.test(t)) out.push('financiación');
  return out;
}

function detectWarranty(text) {
  const t = (text || '').toLowerCase();
  const m = t.match(/garant[ií]a[^.]*?(\d+)\s*(a[ñn]os?|km|kil[oó]metros)/);
  if (!m) return null;
  const unit = /a[ñn]/.test(m[2]) ? 'años' : 'km';
  return `${m[1]} ${unit}`;
}

module.exports = { parseCop, extractJsonLdOffer, computeDiscount, detectBenefits, detectWarranty };
```

- [ ] **Step 4: Ejecutar el test (debe pasar)**

Run: `node --test tests/helpers.test.js`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add extractors/helpers.js tests/helpers.test.js
git commit -m "feat: helpers de extracción (parseCop, JSON-LD, descuento, beneficios, garantía)"
```

---

## Task 4: `report.js` — tabla comparativa

**Files:**
- Create: `report.js`
- Test: `tests/report.test.js`

- [ ] **Step 1: Escribir el test que falla**

```js
// tests/report.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const { buildRows, formatPct } = require('../report');

const entry = {
  ref: { brand: 'Continental', model: 'PowerContact 2', size: '185/60R14' },
  interllantasPrice: 331900,
  sites: {
    tullanta: { priceNormal: 345100, priceDiscount: 320943, discountPct: 7, available: true, status: 'exacto' },
    virtualllantas: { priceNormal: 443900, priceDiscount: 332900, discountPct: 25, available: true, status: 'exacto' },
    alkosto: { available: false, status: 'no_disponible' },
  },
};

test('formatPct calcula diferencia vs benchmark', () => {
  assert.strictEqual(formatPct(320943, 331900), '-3.3%');
  assert.strictEqual(formatPct(332900, 331900), '+0.3%');
});

test('buildRows ordena por precio efectivo y marca la más barata', () => {
  const rows = buildRows(entry);
  assert.strictEqual(rows[0].site, 'tullanta');     // más barato primero
  assert.strictEqual(rows[0].cheapest, true);
  const alk = rows.find((r) => r.site === 'alkosto');
  assert.strictEqual(alk.available, false);
});
```

- [ ] **Step 2: Ejecutar el test (debe fallar)**

Run: `node --test tests/report.test.js`
Expected: FAIL — "Cannot find module '../report'".

- [ ] **Step 3: Implementar `report.js`**

```js
// report.js
const SITE_NAMES = {
  tullanta: 'Tu Llanta',
  virtualllantas: 'Virtual Llantas',
  larueda: 'La Rueda',
  alkosto: 'Alkosto',
};

function formatPct(price, benchmark) {
  if (!price || !benchmark) return '—';
  const diff = (price / benchmark - 1) * 100;
  const sign = diff >= 0 ? '+' : '';
  return `${sign}${diff.toFixed(1)}%`;
}

function effectivePrice(s) {
  return s.priceDiscount || s.priceNormal || Infinity;
}

function buildRows(entry) {
  const rows = Object.entries(entry.sites).map(([site, s]) => ({
    site,
    siteName: SITE_NAMES[site] || site,
    available: s.available !== false && (s.priceDiscount || s.priceNormal) ? true : false,
    priceNormal: s.priceNormal || null,
    priceDiscount: s.priceDiscount || null,
    discountPct: s.discountPct || 0,
    vsBenchmark: formatPct(effectivePrice(s) === Infinity ? null : effectivePrice(s), entry.interllantasPrice),
    status: s.status || '—',
    cheapest: false,
  }));
  const avail = rows.filter((r) => r.available).sort((a, b) => effectivePrice(entry.sites[a.site]) - effectivePrice(entry.sites[b.site]));
  const unavail = rows.filter((r) => !r.available);
  if (avail[0]) avail[0].cheapest = true;
  return [...avail, ...unavail];
}

function printReport(entry) {
  const rows = buildRows(entry);
  const { brand, model, size } = entry.ref;
  console.log(`\nComparativo: ${brand} ${model} ${size}  |  Interllantas: $${(entry.interllantasPrice || 0).toLocaleString('es-CO')}`);
  console.log('-'.repeat(90));
  for (const r of rows) {
    if (!r.available) { console.log(`${r.siteName.padEnd(16)} ${r.status}`); continue; }
    const star = r.cheapest ? ' ⭐' : '';
    console.log(
      `${r.siteName.padEnd(16)} normal $${(r.priceNormal || 0).toLocaleString('es-CO')}  ` +
      `desc $${(r.priceDiscount || 0).toLocaleString('es-CO')} (-${r.discountPct}%)  ` +
      `vs Inter ${r.vsBenchmark}  [${r.status}]${star}`,
    );
  }
}

module.exports = { buildRows, formatPct, printReport, SITE_NAMES };
```

- [ ] **Step 4: Ejecutar el test (debe pasar)**

Run: `node --test tests/report.test.js`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add report.js tests/report.test.js
git commit -m "feat: report.js — tabla comparativa vs benchmark"
```

---

## Task 5: `sites.js` + `references.js` + captura de fixtures

**Files:**
- Create: `sites.js`, `references.js`, `scripts/capture-fixtures.js`
- Output: `tests/fixtures/{tullanta,virtualllantas,alkosto,larueda}.html`

- [ ] **Step 1: Crear `sites.js`**

```js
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
```
(Las `searchUrl` exactas se ajustan en Task 10 con los resultados reales del descubrimiento; aquí son el punto de partida. La de Alkosto está verificada.)

- [ ] **Step 2: Crear `references.js`**

```js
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
    // larueda: por descubrir (IDs opacos)
  },
};
module.exports = { EXAMPLE };
```

- [ ] **Step 3: Crear `scripts/capture-fixtures.js`**

```js
// scripts/capture-fixtures.js — guarda HTML real para tests deterministas
const fs = require('node:fs');
const path = require('node:path');
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());
const { EXAMPLE } = require('../references');

const OUT = path.join(__dirname, '..', 'tests', 'fixtures');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function fetchHtml(url) {
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9' } });
  return res.text();
}
async function renderHtml(url) {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage();
    await page.setUserAgent(UA);
    await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    await new Promise((r) => setTimeout(r, 2500));
    return page.content();
  } finally { await browser.close(); }
}

(async () => {
  const jobs = [
    ['tullanta', EXAMPLE.knownUrls.tullanta, fetchHtml],
    ['virtualllantas', EXAMPLE.knownUrls.virtualllantas, fetchHtml],
    ['alkosto', EXAMPLE.knownUrls.alkosto, renderHtml],
  ];
  for (const [id, url, fn] of jobs) {
    try {
      const html = await fn(url);
      fs.writeFileSync(path.join(OUT, `${id}.html`), html, 'utf8');
      console.log(`OK ${id} (${html.length} bytes)`);
    } catch (e) { console.log(`ERR ${id}: ${e.message}`); }
  }
  console.log('La Rueda: descubrir el link en Task 9 y capturar su fixture entonces.');
})();
```

- [ ] **Step 4: Ejecutar la captura**

Run: `node scripts/capture-fixtures.js`
Expected: crea `tests/fixtures/tullanta.html`, `virtualllantas.html`, `alkosto.html`. Verificar que `tullanta.html` contiene el texto `345.100` y `virtualllantas.html` contiene `443.900` (usar tu editor o `grep`).

- [ ] **Step 5: Commit**

```bash
git add sites.js references.js scripts/capture-fixtures.js tests/fixtures/*.html
git commit -m "feat: sites/references + captura de fixtures reales"
```

---

## Task 6: `extractors/tullanta.js` — parse() contra fixture

**Files:**
- Create: `extractors/tullanta.js`
- Test: `tests/tullanta.test.js`

- [ ] **Step 1: Escribir el test que falla (output conocido del fixture real)**

```js
// tests/tullanta.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../extractors/tullanta');

const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'tullanta.html'), 'utf8');

test('parse extrae precio normal y con descuento de Tu Llanta', () => {
  const r = parse(html);
  assert.strictEqual(r.priceNormal, 345100);
  assert.strictEqual(r.priceDiscount, 320943);
  assert.strictEqual(r.available, true);
});
```

- [ ] **Step 2: Ejecutar el test (debe fallar)**

Run: `node --test tests/tullanta.test.js`
Expected: FAIL — "Cannot find module '../extractors/tullanta'".

- [ ] **Step 3: Implementar `extractors/tullanta.js`**

Estrategia: intentar JSON-LD primero; si no da los dos precios, localizar en el fixture los nodos que contienen `345.100` (normal) y `320.943` (descuento) e implementar el selector cheerio correspondiente. Inspecciona `tests/fixtures/tullanta.html` para confirmar las clases reales y ajusta los selectores de fallback.

```js
// extractors/tullanta.js
const cheerio = require('cheerio');
const { parseCop, extractJsonLdOffer, computeDiscount, detectBenefits, detectWarranty } = require('./helpers');

function parse(html) {
  const $ = cheerio.load(html);
  const bodyText = $('body').text();

  // 1) precio con descuento: JSON-LD o el precio destacado
  let discount = extractJsonLdOffer(html);
  // 2) precio normal/regular y descuento desde el bloque de precio (ajustar selector tras inspeccionar el fixture)
  const priceBlockText = $('[class*="precio"], [class*="price"]').first().text() || bodyText;
  const montos = (priceBlockText.match(/\$?\s?\d{1,3}(?:\.\d{3})+/g) || []).map(parseCop).filter(Boolean);
  const uniq = [...new Set(montos)].sort((a, b) => b - a);
  const priceNormal = uniq[0] || discount || null;
  if (!discount) discount = uniq.length > 1 ? uniq[uniq.length - 1] : priceNormal;

  const { priceNormal: n, priceDiscount: d, discountPct } = computeDiscount(priceNormal, discount);
  return {
    priceNormal: n,
    priceDiscount: d,
    discountPct,
    offerLabel: ($('[class*="descuento"], [class*="badge"]').first().text() || '').trim() || null,
    benefits: detectBenefits(bodyText),
    warranty: detectWarranty(bodyText),
    available: !!n,
  };
}

async function extract(url) {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9' } });
  if (!res.ok) return { available: false, status: res.status === 404 ? 'broken' : 'error' };
  return parse(await res.text());
}

module.exports = { parse, extract };
```

- [ ] **Step 4: Ejecutar el test (debe pasar)**

Run: `node --test tests/tullanta.test.js`
Expected: PASS. Si falla por los montos, inspeccionar el fixture, acotar el selector del bloque de precio y reejecutar.

- [ ] **Step 5: Commit**

```bash
git add extractors/tullanta.js tests/tullanta.test.js
git commit -m "feat: extractor Tu Llanta (parse contra fixture real)"
```

---

## Task 7: `extractors/virtualllantas.js` — parse() contra fixture

**Files:**
- Create: `extractors/virtualllantas.js`
- Test: `tests/virtualllantas.test.js`

- [ ] **Step 1: Escribir el test que falla (output conocido)**

```js
// tests/virtualllantas.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../extractors/virtualllantas');

const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'virtualllantas.html'), 'utf8');

test('parse extrae precios de Virtual Llantas', () => {
  const r = parse(html);
  assert.strictEqual(r.priceNormal, 443900);
  assert.strictEqual(r.priceDiscount, 332900);
  assert.strictEqual(r.available, true);
});
```

- [ ] **Step 2: Ejecutar el test (debe fallar)**

Run: `node --test tests/virtualllantas.test.js`
Expected: FAIL — módulo no encontrado.

- [ ] **Step 3: Implementar `extractors/virtualllantas.js`**

Misma estrategia que Tu Llanta (JSON-LD → montos del bloque de precio). Inspecciona `tests/fixtures/virtualllantas.html` y confirma dónde están `443.900` y `332.900`.

```js
// extractors/virtualllantas.js
const cheerio = require('cheerio');
const { parseCop, extractJsonLdOffer, computeDiscount, detectBenefits, detectWarranty } = require('./helpers');

function parse(html) {
  const $ = cheerio.load(html);
  const bodyText = $('body').text();

  let discount = extractJsonLdOffer(html);
  const priceBlockText = $('[class*="precio"], [class*="price"]').first().text() || bodyText;
  const montos = (priceBlockText.match(/\$?\s?\d{1,3}(?:\.\d{3})+/g) || []).map(parseCop).filter(Boolean);
  const uniq = [...new Set(montos)].sort((a, b) => b - a);
  const priceNormal = uniq[0] || discount || null;
  if (!discount) discount = uniq.length > 1 ? uniq[uniq.length - 1] : priceNormal;

  const { priceNormal: n, priceDiscount: d, discountPct } = computeDiscount(priceNormal, discount);
  return {
    priceNormal: n,
    priceDiscount: d,
    discountPct,
    offerLabel: ($('[class*="descuento"], [class*="badge"], [class*="oferta"]').first().text() || '').trim() || null,
    benefits: detectBenefits(bodyText),
    warranty: detectWarranty(bodyText),
    available: !!n,
  };
}

async function extract(url) {
  const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
  const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'es-CO,es;q=0.9' } });
  if (!res.ok) return { available: false, status: res.status === 404 ? 'broken' : 'error' };
  return parse(await res.text());
}

module.exports = { parse, extract };
```

- [ ] **Step 4: Ejecutar el test (debe pasar)**

Run: `node --test tests/virtualllantas.test.js`
Expected: PASS (ajustar selector del bloque de precio si hace falta, según el fixture).

- [ ] **Step 5: Commit**

```bash
git add extractors/virtualllantas.js tests/virtualllantas.test.js
git commit -m "feat: extractor Virtual Llantas (parse contra fixture real)"
```

---

## Task 8: `extractors/render.js` + `extractors/alkosto.js` — SPA

**Files:**
- Create: `extractors/render.js`, `extractors/alkosto.js`
- Test: `tests/alkosto.test.js`

- [ ] **Step 1: Crear `extractors/render.js` (I/O Puppeteer compartido)**

```js
// extractors/render.js
const puppeteer = require('puppeteer-extra');
const StealthPlugin = require('puppeteer-extra-plugin-stealth');
puppeteer.use(StealthPlugin());

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

async function renderHtml(url, { waitFor } = {}) {
  const browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage();
    await page.setUserAgent(UA);
    const res = await page.goto(url, { waitUntil: 'networkidle2', timeout: 60000 });
    if (waitFor) await page.waitForSelector(waitFor, { timeout: 15000 }).catch(() => {});
    else await new Promise((r) => setTimeout(r, 2500));
    return { status: res ? res.status() : 0, html: await page.content() };
  } finally { await browser.close(); }
}

module.exports = { renderHtml };
```

- [ ] **Step 2: Escribir el test que falla**

```js
// tests/alkosto.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../extractors/alkosto');

const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'alkosto.html'), 'utf8');

test('parse extrae precio de Alkosto (CPC2) y disponibilidad', () => {
  const r = parse(html);
  assert.ok(r.priceNormal > 0 || r.priceDiscount > 0);
  assert.strictEqual(r.available, true);
});
```

- [ ] **Step 3: Ejecutar el test (debe fallar)**

Run: `node --test tests/alkosto.test.js`
Expected: FAIL — módulo no encontrado.

- [ ] **Step 4: Implementar `extractors/alkosto.js`**

Estrategia: JSON-LD (Hybris suele incluirlo) → fallback a selectores verificados de Alkosto. Confirmar contra `tests/fixtures/alkosto.html`.

```js
// extractors/alkosto.js
const cheerio = require('cheerio');
const { parseCop, extractJsonLdOffer, computeDiscount, detectBenefits, detectWarranty } = require('./helpers');
const { renderHtml } = require('./render');

function parse(html) {
  const $ = cheerio.load(html);
  const bodyText = $('body').text();

  let discount = extractJsonLdOffer(html);
  // Selectores verificados en la página de listado; en detalle, el precio suele estar en .price
  const priceNow = parseCop($('.price').first().text());
  const priceOld = parseCop($('[class*="discounts__old"], .price--old, del').first().text());
  const priceNormal = priceOld || priceNow || discount || null;
  if (!discount) discount = priceNow || priceNormal;

  const { priceNormal: n, priceDiscount: d, discountPct } = computeDiscount(priceNormal, discount);
  return {
    priceNormal: n,
    priceDiscount: d,
    discountPct,
    offerLabel: ($('.label-offer').first().text() || '').trim() || null,
    benefits: detectBenefits(bodyText),
    warranty: detectWarranty(bodyText),
    available: !!(n || d),
  };
}

async function extract(url) {
  const { status, html } = await renderHtml(url, { waitFor: '.price, [class*="price"]' });
  if (status === 403) return { available: false, status: 'bloqueado' };
  if (status === 404) return { available: false, status: 'broken' };
  return parse(html);
}

module.exports = { parse, extract };
```

- [ ] **Step 5: Ejecutar el test (debe pasar)**

Run: `node --test tests/alkosto.test.js`
Expected: PASS. Si el precio no sale, inspeccionar `alkosto.html` y ajustar los selectores `.price` / `discounts__old`.

- [ ] **Step 6: Commit**

```bash
git add extractors/render.js extractors/alkosto.js tests/alkosto.test.js
git commit -m "feat: render Puppeteer + extractor Alkosto (CPC2)"
```

---

## Task 9: `extractors/larueda.js` — descubrir link SPA y parse()

**Files:**
- Create: `extractors/larueda.js`
- Modify: `references.js` (añadir `knownUrls.larueda` tras descubrirlo)
- Output: `tests/fixtures/larueda.html`
- Test: `tests/larueda.test.js`

- [ ] **Step 1: Descubrir el link real de La Rueda (asistido)**

Navegar `https://larueda.co/llantas/marca/CONTINENTAL` (o el buscador del sitio) con Puppeteer y localizar el producto Continental PowerContact 2 185/60R14; copiar su `productUrl` (`?producto=ID`). Añadirlo a `references.js` → `knownUrls.larueda`.

```bash
node -e "const {renderHtml}=require('./extractors/render'); renderHtml('https://larueda.co/llantas/marca/CONTINENTAL').then(({html})=>require('fs').writeFileSync('tests/fixtures/larueda-listado.html', html)).then(()=>console.log('listado guardado'))"
```
Inspeccionar `larueda-listado.html`, encontrar el enlace al PowerContact 2 185/60R14, y guardar su URL.

- [ ] **Step 2: Capturar el fixture del producto**

```bash
node -e "const {renderHtml}=require('./extractors/render'); const u=require('./references').EXAMPLE.knownUrls.larueda; renderHtml(u,{waitFor:'[class*=precio],[class*=price]'}).then(({html})=>require('fs').writeFileSync('tests/fixtures/larueda.html',html)).then(()=>console.log('fixture ok'))"
```

- [ ] **Step 3: Escribir el test que falla**

```js
// tests/larueda.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../extractors/larueda');

const html = fs.readFileSync(path.join(__dirname, 'fixtures', 'larueda.html'), 'utf8');

test('parse extrae precio de La Rueda', () => {
  const r = parse(html);
  assert.ok(r.priceNormal > 0 || r.priceDiscount > 0);
  assert.strictEqual(r.available, true);
});
```

- [ ] **Step 4: Ejecutar el test (debe fallar)**

Run: `node --test tests/larueda.test.js`
Expected: FAIL — módulo no encontrado.

- [ ] **Step 5: Implementar `extractors/larueda.js`**

```js
// extractors/larueda.js
const cheerio = require('cheerio');
const { parseCop, extractJsonLdOffer, computeDiscount, detectBenefits, detectWarranty } = require('./helpers');
const { renderHtml } = require('./render');

function parse(html) {
  const $ = cheerio.load(html);
  const bodyText = $('body').text();

  let discount = extractJsonLdOffer(html);
  const priceBlockText = $('[class*="precio"], [class*="price"]').first().text() || bodyText;
  const montos = (priceBlockText.match(/\$?\s?\d{1,3}(?:\.\d{3})+/g) || []).map(parseCop).filter(Boolean);
  const uniq = [...new Set(montos)].sort((a, b) => b - a);
  const priceNormal = uniq[0] || discount || null;
  if (!discount) discount = uniq.length > 1 ? uniq[uniq.length - 1] : priceNormal;

  const { priceNormal: n, priceDiscount: d, discountPct } = computeDiscount(priceNormal, discount);
  return {
    priceNormal: n,
    priceDiscount: d,
    discountPct,
    offerLabel: ($('[class*="descuento"], [class*="promo"]').first().text() || '').trim() || null,
    benefits: detectBenefits(bodyText),
    warranty: detectWarranty(bodyText),
    available: !!(n || d),
  };
}

async function extract(url) {
  const { status, html } = await renderHtml(url, { waitFor: '[class*="precio"], [class*="price"]' });
  if (status === 404) return { available: false, status: 'broken' };
  return parse(html);
}

module.exports = { parse, extract };
```

- [ ] **Step 6: Ejecutar el test (debe pasar)**

Run: `node --test tests/larueda.test.js`
Expected: PASS (ajustar selector según el fixture).

- [ ] **Step 7: Commit**

```bash
git add extractors/larueda.js tests/larueda.test.js tests/fixtures/larueda.html references.js
git commit -m "feat: extractor La Rueda + link descubierto"
```

---

## Task 10: `discover.js` — buscar y matchear candidatos

**Files:**
- Create: `discover.js`
- Test: `tests/discover.test.js`

- [ ] **Step 1: Escribir el test que falla (con HTML de búsqueda mockeado)**

```js
// tests/discover.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const { pickCandidate } = require('../discover');

const ref = { brand: 'Continental', model: 'PowerContact 2', size: '185/60R14', aliases: ['cpc2', 'power contac 2'] };

test('pickCandidate elige el producto que matchea exacto', () => {
  const candidates = [
    { title: 'Llanta CONTINENTAL EcoContact 6 185/60R14', url: 'u1' },
    { title: 'Llanta CONTINENTAL POWER CONTAC 2 185/60 R14', url: 'u2' },
  ];
  const r = pickCandidate(ref, candidates);
  assert.strictEqual(r.url, 'u2');
  assert.strictEqual(r.matched, 'exacto');
});

test('pickCandidate devuelve null si nada matchea exacto ni aproximado', () => {
  const candidates = [{ title: 'Llanta PIRELLI P400 195/65R15', url: 'x' }];
  assert.strictEqual(pickCandidate(ref, candidates), null);
});
```

- [ ] **Step 2: Ejecutar el test (debe fallar)**

Run: `node --test tests/discover.test.js`
Expected: FAIL — módulo no encontrado.

- [ ] **Step 3: Implementar `discover.js`**

```js
// discover.js
const { matchProduct } = require('./matcher');

// candidates: [{ title, url }]
function pickCandidate(ref, candidates) {
  const scored = candidates.map((c) => ({ ...c, ...matchProduct(ref, c.title) }));
  return scored.find((c) => c.matched === 'exacto')
      || scored.find((c) => c.matched === 'aproximado')
      || null;
}

module.exports = { pickCandidate };
```

(La obtención de `candidates` desde cada `searchUrl` es I/O y se prueba manualmente en la Task 12; `pickCandidate` concentra la lógica testeable.)

- [ ] **Step 4: Ejecutar el test (debe pasar)**

Run: `node --test tests/discover.test.js`
Expected: PASS (2 tests).

- [ ] **Step 5: Commit**

```bash
git add discover.js tests/discover.test.js
git commit -m "feat: discover.js — selección de candidato por matching"
```

---

## Task 11: `refresh.js` — refrescar precios + fallback

**Files:**
- Create: `refresh.js`
- Test: `tests/refresh.test.js`

- [ ] **Step 1: Escribir el test que falla (extractor y rediscovery inyectados)**

```js
// tests/refresh.test.js
const { test } = require('node:test');
const assert = require('node:assert');
const { refreshSite } = require('../refresh');

test('refreshSite usa el precio si el link sirve', async () => {
  const siteState = { productUrl: 'good', status: 'exacto' };
  const deps = {
    extract: async () => ({ priceNormal: 345100, priceDiscount: 320943, available: true }),
    rediscover: async () => { throw new Error('no debería llamarse'); },
  };
  const r = await refreshSite(siteState, deps);
  assert.strictEqual(r.priceDiscount, 320943);
  assert.strictEqual(r.status, 'exacto');
});

test('refreshSite re-busca y autocorrige si el link está roto', async () => {
  const siteState = { productUrl: 'broken', status: 'exacto' };
  const deps = {
    extract: async (url) => (url === 'broken'
      ? { available: false, status: 'broken' }
      : { priceNormal: 100, priceDiscount: 90, available: true }),
    rediscover: async () => 'fixed-url',
  };
  const r = await refreshSite(siteState, deps);
  assert.strictEqual(r.productUrl, 'fixed-url');
  assert.strictEqual(r.priceDiscount, 90);
  assert.strictEqual(r.status, 'exacto');
});

test('refreshSite marca revisar_manual si la re-búsqueda falla', async () => {
  const siteState = { productUrl: 'broken', status: 'exacto' };
  const deps = {
    extract: async () => ({ available: false, status: 'broken' }),
    rediscover: async () => null,
  };
  const r = await refreshSite(siteState, deps);
  assert.strictEqual(r.status, 'revisar_manual');
});
```

- [ ] **Step 2: Ejecutar el test (debe fallar)**

Run: `node --test tests/refresh.test.js`
Expected: FAIL — módulo no encontrado.

- [ ] **Step 3: Implementar `refresh.js`**

```js
// refresh.js
// siteState: { productUrl, status, ... }
// deps: { extract(url) -> {prices, available, status?}, rediscover() -> url|null }
async function refreshSite(siteState, deps) {
  let data = siteState.productUrl ? await deps.extract(siteState.productUrl) : { available: false };

  if (!data.available) {
    const newUrl = await deps.rediscover();
    if (newUrl) {
      const retry = await deps.extract(newUrl);
      if (retry.available) {
        return { ...siteState, productUrl: newUrl, ...retry, status: siteState.status === 'no_disponible' ? 'exacto' : (siteState.status || 'exacto') };
      }
    }
    return { ...siteState, ...data, status: data.status === 'bloqueado' ? 'bloqueado' : 'revisar_manual' };
  }
  return { ...siteState, ...data };
}

module.exports = { refreshSite };
```

- [ ] **Step 4: Ejecutar el test (debe pasar)**

Run: `node --test tests/refresh.test.js`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add refresh.js tests/refresh.test.js
git commit -m "feat: refresh.js — refresco con fallback de re-búsqueda"
```

---

## Task 12: `index.js` — orquestador y corrida real del ejemplo

**Files:**
- Create: `index.js`
- Test: corrida manual end-to-end

- [ ] **Step 1: Implementar `index.js`**

```js
// index.js — orquestador de la primera medida
const { loadCatalog, saveCatalog, upsertSite, refKey } = require('./catalog');
const { EXAMPLE } = require('./references');
const { printReport } = require('./report');

const EXTRACTORS = {
  virtualllantas: require('./extractors/virtualllantas'),
  tullanta: require('./extractors/tullanta'),
  alkosto: require('./extractors/alkosto'),
  larueda: require('./extractors/larueda'),
};

async function run() {
  const ref = EXAMPLE;
  const catalog = loadCatalog();
  const key = refKey(ref);
  const known = ref.knownUrls || {};

  for (const [siteId, extractor] of Object.entries(EXTRACTORS)) {
    const productUrl = (catalog[key]?.sites?.[siteId]?.productUrl) || known[siteId];
    if (!productUrl) { upsertSite(catalog, ref, siteId, { available: false, status: 'no_disponible' }); continue; }
    try {
      const data = await extractor.extract(productUrl);
      upsertSite(catalog, ref, siteId, { productUrl, ...data, status: data.status || (data.available ? 'exacto' : 'no_disponible') });
      console.log(`[${siteId}] ${data.available ? 'OK' : data.status || 'sin precio'}`);
    } catch (e) {
      upsertSite(catalog, ref, siteId, { productUrl, available: false, status: 'error' });
      console.log(`[${siteId}] error: ${e.message}`);
    }
  }

  saveCatalog(catalog);
  printReport(catalog[key]);
}

run().catch((e) => { console.error('Fatal:', e); process.exit(1); });
```

- [ ] **Step 2: Ejecutar la corrida real**

Run: `node index.js`
Expected: imprime el comparativo con precios reales de Tu Llanta (~$320.943), Virtual Llantas (~$332.900), Alkosto (CPC2) y La Rueda; Interllantas $331.900 como benchmark; la más barata marcada con ⭐. Crea/actualiza `data/catalog.json`.

- [ ] **Step 3: Ejecutar toda la suite de tests**

Run: `node --test`
Expected: PASS en todos los archivos de `tests/`.

- [ ] **Step 4: Commit**

```bash
git add index.js data/catalog.json
git commit -m "feat: index.js — orquestador + primera corrida real del comparativo"
```

---

## Self-Review (completado al escribir el plan)

**1. Cobertura del spec:**
- §5 componentes → Tasks 1–12 (catalog, matcher, helpers, extractors, render, discover, refresh, report, index, sites/references). ✔
- §6 modelo de datos → Task 1 (`catalog.js`) + Task 12 (estructura escrita en el catálogo). ✔
- §7 matching tolerante → Task 2 con casos reales (PowerContact 2 / POWER CONTAC 2 / CPC2). ✔
- §8 extractores por sitio (fetch vs Puppeteer) → Tasks 6–9 + `render.js`. ✔
- §9 datos a capturar (descuento completo, beneficios, garantía) → Task 3 (helpers) usado por todos los extractores. ✔
- §11 fallback/autocorrección → Task 11. ✔
- §12 no disponible → manejado en Task 11/12 (status `no_disponible`). ✔
- §13 reporte → Task 4 + corrida en Task 12. ✔
- §14 estructura/legacy → Task 0. ✔
- §15 pruebas → tests TDD en cada task. ✔

**2. Placeholders:** Los extractores incluyen código completo con estrategia JSON-LD → montos del bloque de precio; los steps de "inspeccionar el fixture" apuntan a un valor conocido concreto (no son TODO abiertos). Sin "TBD"/"manejo apropiado".

**3. Consistencia de tipos:** `extract(url)`/`parse(html)` uniformes en los 4 extractores; `refreshSite(siteState, deps)` con `deps.extract`/`deps.rediscover`; `upsertSite(catalog, ref, siteId, fields)`, `refKey(ref)`, `buildRows(entry)` coherentes entre tasks.

**Riesgo conocido:** los selectores de fallback (`[class*="price"]`) pueden necesitar ajuste tras ver los fixtures reales; por eso cada extractor se valida contra su fixture con el precio conocido antes de avanzar.
