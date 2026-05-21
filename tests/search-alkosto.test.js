'use strict';
// tests/search-alkosto.test.js
// Tests for search/alkosto.js parseResults (pure, no network).
// Fixture: tests/fixtures/listado-alkosto.html — Algolia rendered results (search for
//          "Continental CrossContact ATR 215/65R16"). Cards: li.product__item.
//
// Confirmed products in fixture (25 items):
//   - Item 1:  "Llanta CONTINENTAL Crosscontact LX2 98H 215/65 R16"
//              url: /llanta-continental-crosscontact-lx2-98h-215-65-r16/p/051342197071
//   - Item 2:  "Llanta CONTINENTAL Crosscontact ATR 114H 255/65 R17"
//              url: /llanta-continental-crosscontact-atr-114h-255-65-r17/p/051342189663
//   - Item 5:  "Llanta CONTINENTAL Van Contact 100 106/104T 215/65 R16 Camioneta"
//              url: /llanta-continental-van-contact-100-106-104t-215-65-r16/p/051342170838
//
// NOTE: No CrossContact ATR in size 215/65R16 is present in the fixture;
//       ATR entries are in 255/65R17, 225/65R17, 245/65R17.
//       CrossContact LX2 IS present in 215/65R16 (item 1).
//       We test: ATR ref for 255/65R17 → picks the 255/65R17 ATR product.
//       We also verify LX2 ref for 215/65R16 picks item 1.

const { test } = require('node:test');
const assert  = require('node:assert');
const fs      = require('node:fs');
const path    = require('node:path');

const { parseResults }    = require('../search/alkosto');
const { pickExact }       = require('../family-matcher');

const html = fs.readFileSync(
  path.join(__dirname, 'fixtures', 'listado-alkosto.html'),
  'utf8'
);

// ── helpers ───────────────────────────────────────────────────────────────────

function assertAbsoluteUrl(url) {
  assert.ok(url && url.startsWith('http'), `URL debe ser absoluta: ${url}`);
}

// ── 1. parseResults returns a non-empty array with absolute URLs ──────────────

test('parseResults(alkosto) devuelve array no vacío con URLs absolutas', () => {
  const results = parseResults(html);
  assert.ok(Array.isArray(results), 'debe ser un array');
  assert.ok(results.length > 0, 'debe tener al menos un resultado');
  for (const item of results) {
    assert.ok(typeof item.titulo === 'string' && item.titulo.length > 0, 'titulo no vacío');
    assertAbsoluteUrl(item.url);
    assert.ok(!item.url.includes('?'), 'URL no debe tener query string');
  }
});

// ── 2. All 25 products are extracted ─────────────────────────────────────────

test('parseResults(alkosto) extrae los 25 productos del fixture', () => {
  const results = parseResults(html);
  assert.strictEqual(results.length, 25);
});

// ── 3. CrossContact LX2 215/65R16 → picks the LX2 item (not ATR) ─────────────

test('pickExact CrossContact LX2 215/65R16 en alkosto devuelve producto LX2', () => {
  const ref = {
    marca: 'Continental',
    familia: 'CrossContact LX2',
    medida: '215/65R16',
    raiz: 'cross ?contact?',
    sufijo: 'lx2',
    aliases: [],
  };
  const results = parseResults(html);
  const match   = pickExact(ref, results);
  assert.ok(match !== null, 'debe encontrar CrossContact LX2 en 215/65R16');
  assert.ok(match.url.includes('/p/051342197071'), 'URL debe ser la del LX2 215/65R16');
  assert.ok(match.titulo.toLowerCase().includes('lx2'), 'titulo debe contener lx2');
  assert.ok(!match.titulo.toLowerCase().includes('atr'), 'no debe ser el ATR');
});

// ── 4. CrossContact ATR 255/65R17 → picks ATR product ───────────────────────
// (No ATR in 215/65R16 in this fixture; use 255/65R17 which IS present)

test('pickExact CrossContact ATR 255/65R17 en alkosto devuelve producto ATR', () => {
  const ref = {
    marca: 'Continental',
    familia: 'CrossContact ATR',
    medida: '255/65R17',
    raiz: 'cross ?contact?',
    sufijo: 'atr',
    aliases: [],
  };
  const results = parseResults(html);
  const match   = pickExact(ref, results);
  assert.ok(match !== null, 'debe encontrar CrossContact ATR en 255/65R17');
  assert.ok(match.url.includes('/p/051342189663'), 'URL debe ser la del ATR 255/65R17');
});

// ── 5. CrossContact ATR 215/65R16 → null (not in fixture at that size) ───────

test('pickExact CrossContact ATR 215/65R16 en alkosto devuelve null (no está en esa talla)', () => {
  const ref = {
    marca: 'Continental',
    familia: 'CrossContact ATR',
    medida: '215/65R16',
    raiz: 'cross ?contact?',
    sufijo: 'atr',
    aliases: [],
  };
  const results = parseResults(html);
  const match   = pickExact(ref, results);
  assert.strictEqual(match, null, 'ATR 215/65R16 no está en el fixture → null');
});
