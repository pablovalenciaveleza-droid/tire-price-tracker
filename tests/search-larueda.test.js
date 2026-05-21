'use strict';
// tests/search-larueda.test.js
// Tests for search/larueda.js parseResults (pure, no network).
// Fixture: tests/fixtures/listado-larueda.json — La Rueda API for 215/65R16
//
// Key observations from fixture inspection:
//   - Modelo feature provides readable name (e.g. "CROSSCONTACT LX2", "CrossContact LX25")
//   - id=6103 has Modelo="ATR" (abbreviated); titulo built as brand+modelo+title
//   - id=5099 -> CROSSCONTACT LX2 (url /tienda/5099)
//   - id=6103 -> ATR / CCATR       (url /tienda/6103)
//   - id=12018 -> CrossContact LX25 (url /tienda/12018)

const { test } = require('node:test');
const assert  = require('node:assert');
const fs      = require('node:fs');
const path    = require('node:path');

const { parseResults }    = require('../search/larueda');
const { pickExact }       = require('../family-matcher');

const fixture = JSON.parse(
  fs.readFileSync(path.join(__dirname, 'fixtures', 'listado-larueda.json'), 'utf8')
);

// ── helpers ───────────────────────────────────────────────────────────────────

function assertAbsoluteUrl(url) {
  assert.ok(url && url.startsWith('http'), `URL debe ser absoluta, recibido: ${url}`);
}

// ── 1. parseResults returns a non-empty array with absolute URLs ──────────────

test('parseResults(larueda) devuelve array no vacío con URLs absolutas', () => {
  const results = parseResults(fixture);
  assert.ok(Array.isArray(results), 'debe ser un array');
  assert.ok(results.length > 0, 'debe tener al menos un resultado');
  for (const item of results) {
    assert.ok(typeof item.titulo === 'string' && item.titulo.length > 0, 'titulo debe ser string no vacío');
    assertAbsoluteUrl(item.url);
  }
});

// ── 2. CrossContact ATR 215/65R16 → /tienda/6103 ─────────────────────────────
// Modelo feature for id=6103 is "ATR" (abbreviated). Titulo built from brand+modelo+title.
// Ref uses aliases: ['ccatr'] to match the abbreviated form in the title.

test('pickExact CrossContact ATR 215/65R16 devuelve /tienda/6103', () => {
  const ref = {
    marca: 'Continental',
    familia: 'CrossContact ATR',
    medida: '215/65R16',
    raiz: 'cross ?contact?',
    sufijo: 'atr',
    aliases: ['ccatr'],
  };
  const results = parseResults(fixture);
  const match   = pickExact(ref, results);
  assert.ok(match !== null, 'debe encontrar un match para CrossContact ATR');
  assert.strictEqual(match.url, 'https://larueda.co/tienda/6103');
});

// ── 3. CrossContact LX25 215/65R16 → /tienda/12018 (NOT /tienda/5099 LX2) ───

test('pickExact CrossContact LX25 215/65R16 devuelve /tienda/12018 no /tienda/5099', () => {
  const ref = {
    marca: 'Continental',
    familia: 'CrossContact LX25',
    medida: '215/65R16',
    raiz: 'cross ?contact?',
    sufijo: 'lx ?25',
    aliases: [],
  };
  const results = parseResults(fixture);
  const match   = pickExact(ref, results);
  assert.ok(match !== null, 'debe encontrar CrossContact LX25');
  assert.strictEqual(match.url, 'https://larueda.co/tienda/12018');
  assert.notStrictEqual(match.url, 'https://larueda.co/tienda/5099', 'no debe devolver LX2');
});

// ── 4. CrossContact LX2 215/65R16 → /tienda/5099 (strict; LX25 NOT matched) ─

test('pickExact CrossContact LX2 215/65R16 devuelve /tienda/5099', () => {
  const ref = {
    marca: 'Continental',
    familia: 'CrossContact LX2',
    medida: '215/65R16',
    raiz: 'cross ?contact?',
    sufijo: 'lx2',
    aliases: [],
  };
  const results = parseResults(fixture);
  const match   = pickExact(ref, results);
  assert.ok(match !== null, 'debe encontrar CrossContact LX2');
  assert.strictEqual(match.url, 'https://larueda.co/tienda/5099');
});
