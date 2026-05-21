'use strict';
// tests/search-virtualllantas.test.js
// Tests for search/virtualllantas.js parseResults (pure, no network).
// Fixture: tests/fixtures/listado-virtualllantas.html — Magento size listing /llantas-195-65r15/
//
// Confirmed products (18 unique, absolute URLs, no # anchors):
//   - https://www.virtualllantas.com/llanta-kumho-ecowing-es31-195-65r15_41236
//   - https://www.virtualllantas.com/llanta-continental-conti-premium-contact-2-195-65r15_46898
//   - https://www.virtualllantas.com/llanta-falken-ziex-ze310r-ecorun-195-65r15_53075
//   - ...
//
// Selectors: a[href*="/llanta-"] (absolute, no #, deduplicated).
// Titulo derived from URL slug: remove base+"/llanta-", strip _ID suffix, replace "-" with " ".
//
// PowerContact 2 195/65R15 → pickExact should return null
// (VirtualLlantas doesn't carry Continental PowerContact 2 in this size, only CPC2/PremiumContact 2)

const { test } = require('node:test');
const assert  = require('node:assert');
const fs      = require('node:fs');
const path    = require('node:path');

const { parseResults }    = require('../search/virtualllantas');
const { pickExact }       = require('../family-matcher');

const html = fs.readFileSync(
  path.join(__dirname, 'fixtures', 'listado-virtualllantas.html'),
  'utf8'
);

// ── helpers ───────────────────────────────────────────────────────────────────

function assertAbsoluteUrl(url) {
  assert.ok(
    url && url.startsWith('https://www.virtualllantas.com'),
    `URL debe ser de virtualllantas.com: ${url}`
  );
}

// ── 1. parseResults returns non-empty array with absolute URLs ───────────────

test('parseResults(virtualllantas) devuelve array no vacío con URLs absolutas', () => {
  const results = parseResults(html);
  assert.ok(Array.isArray(results), 'debe ser un array');
  assert.ok(results.length > 0, 'debe tener al menos un resultado');
  for (const item of results) {
    assert.ok(typeof item.titulo === 'string' && item.titulo.length > 0, 'titulo no vacío');
    assertAbsoluteUrl(item.url);
    assert.ok(!item.url.includes('#'), 'URL no debe tener fragment anchor');
  }
});

// ── 2. Exactly 18 unique products extracted ───────────────────────────────────

test('parseResults(virtualllantas) extrae exactamente 18 productos únicos', () => {
  const results = parseResults(html);
  assert.strictEqual(results.length, 18);
});

// ── 3. Known product URLs are present ────────────────────────────────────────

test('parseResults(virtualllantas) incluye kumho ecowing y falken sincera', () => {
  const results = parseResults(html);
  const urls    = results.map(r => r.url);
  assert.ok(
    urls.includes('https://www.virtualllantas.com/llanta-kumho-ecowing-es31-195-65r15_41236'),
    'debe incluir Kumho Ecowing ES31'
  );
  assert.ok(
    urls.includes('https://www.virtualllantas.com/llanta-falken-sincera-sn832i-195-65r15_31783'),
    'debe incluir Falken Sincera SN832I'
  );
});

// ── 4. PowerContact 2 195/65R15 → null (not stocked at VirtualLlantas) ───────

test('pickExact PowerContact 2 195/65R15 en virtualllantas devuelve null', () => {
  const ref = {
    marca: 'Continental',
    familia: 'PowerContact 2',
    medida: '195/65R15',
    raiz: 'power ?contact?',
    sufijo: '2',
    aliases: [],
  };
  const results = parseResults(html);
  const match   = pickExact(ref, results);
  assert.strictEqual(match, null, 'PowerContact 2 no está en VirtualLlantas → null (correcto)');
});
