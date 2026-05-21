'use strict';
// tests/search-tullanta.test.js
// Tests for search/tullanta.js parseResults (pure, no network).
// Fixture: tests/fixtures/listado-tullanta.html — tullanta.com brand listing,
//          page 2 of /llantas/continental. 12 unique products.
//
// Confirmed products from fixture inspection:
//   - PowerContact 2  195/65R15  → https://tullanta.com/llantas/continental/powercontact-2/195-65-15/26036
//   - CrossContact ATR 225/65R17 → https://tullanta.com/llantas/continental/fr-crosscontact-atr/225-65-17/26200
//   - CrossContact LX25 225/65R17→ https://tullanta.com/llantas/continental/fr-crosscontact-lx25/225-65-17/26202
//   - ContiCrossContact LX2 215/65R16 → https://tullanta.com/llantas/continental/fr-conticrosscontact-lx-2/215-65-16/26110
//
// Selectors: a[href*="llantas/continental/"] (exclude page=); h2.tit inside .row for name.
// Size is extracted from the URL path segment (e.g. "195-65-15") to build the titulo.

const { test } = require('node:test');
const assert  = require('node:assert');
const fs      = require('node:fs');
const path    = require('node:path');

const { parseResults }    = require('../search/tullanta');
const { pickExact }       = require('../family-matcher');

const html = fs.readFileSync(
  path.join(__dirname, 'fixtures', 'listado-tullanta.html'),
  'utf8'
);

// ── helpers ───────────────────────────────────────────────────────────────────

function assertAbsoluteUrl(url) {
  assert.ok(url && url.startsWith('https://tullanta.com'), `URL debe ser absoluta: ${url}`);
}

// ── 1. parseResults returns non-empty array with absolute URLs ───────────────

test('parseResults(tullanta) devuelve array no vacío con URLs absolutas', () => {
  const results = parseResults(html);
  assert.ok(Array.isArray(results), 'debe ser un array');
  assert.ok(results.length > 0, 'debe tener al menos un resultado');
  for (const item of results) {
    assert.ok(typeof item.titulo === 'string' && item.titulo.length > 0, 'titulo no vacío');
    assertAbsoluteUrl(item.url);
  }
});

// ── 2. Exactly 12 unique products from page-2 fixture ────────────────────────

test('parseResults(tullanta) extrae exactamente 12 productos únicos', () => {
  const results = parseResults(html);
  assert.strictEqual(results.length, 12);
});

// ── 3. PowerContact 2 195/65R15 → /llantas/continental/powercontact-2/195-65-15/26036 ──

test('pickExact PowerContact 2 195/65R15 en tullanta devuelve la URL correcta', () => {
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
  assert.ok(match !== null, 'debe encontrar PowerContact 2');
  assert.strictEqual(
    match.url,
    'https://tullanta.com/llantas/continental/powercontact-2/195-65-15/26036'
  );
});

// ── 4. CrossContact ATR 225/65R17 → /fr-crosscontact-atr/225-65-17/26200 ─────

test('pickExact CrossContact ATR 225/65R17 en tullanta devuelve la URL correcta', () => {
  const ref = {
    marca: 'Continental',
    familia: 'CrossContact ATR',
    medida: '225/65R17',
    raiz: 'cross ?contact?',
    sufijo: 'atr',
    aliases: [],
  };
  const results = parseResults(html);
  const match   = pickExact(ref, results);
  assert.ok(match !== null, 'debe encontrar CrossContact ATR 225/65R17');
  assert.strictEqual(
    match.url,
    'https://tullanta.com/llantas/continental/fr-crosscontact-atr/225-65-17/26200'
  );
});

// ── 5. PowerContact 2 at wrong size → null ───────────────────────────────────

test('pickExact PowerContact 2 215/65R16 en tullanta devuelve null (talla no presente)', () => {
  const ref = {
    marca: 'Continental',
    familia: 'PowerContact 2',
    medida: '215/65R16',
    raiz: 'power ?contact?',
    sufijo: '2',
    aliases: [],
  };
  const results = parseResults(html);
  const match   = pickExact(ref, results);
  assert.strictEqual(match, null, 'PowerContact 2 215/65R16 no está en el fixture → null');
});
