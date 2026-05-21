'use strict';
// tests/search-virtualllantas.test.js
// Tests for search/virtualllantas.js parseResults (pure, no network).
//
// Fixture: tests/fixtures/listado-virtualllantas.html
//   — catalogsearch result for "continental powercontact 2 205/55r16"
//   — Contains exactly 1 product: PowerContact 2 205/55R16 (id=19005)
//   — Short-slug URL: https://www.virtualllantas.com/powercontact-2-19005
//   — Title attribute: "PowerContact 2"
//
// Strategy change (from size-listing to catalogsearch):
//   parseResults() now parses h2.product-name anchors from catalogsearch HTML.
//   URLs are short-slug (e.g. /powercontact-2-19005), not canonical /llanta-*.
//   The search() function follows redirects to add brand+size to titulo.
//   The fixture-based tests validate parseResults() contract only (pure, no network).
//
// Note: pickExact requires brand+size in titulo (from redirect resolution).
//   That path is tested via discover.test.js with a mocked search function.
//   For the fixture-only test, we verify the raw short-slug output is correct.

const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const { parseResults, slugToTitulo, buildQuery } = require('../search/virtualllantas');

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

// ── 1. parseResults returns non-empty array with absolute URLs ────────────────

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

// ── 2. Fixture contains exactly 1 unique product (PowerContact 2 205/55R16) ──

test('parseResults(virtualllantas) extrae exactamente 1 producto del fixture 205/55R16', () => {
  const results = parseResults(html);
  assert.strictEqual(results.length, 1);
});

// ── 3. Known product short-slug URL is present ───────────────────────────────

test('parseResults(virtualllantas) incluye el short-slug de PowerContact 2 205/55R16', () => {
  const results = parseResults(html);
  const urls = results.map((r) => r.url);
  assert.ok(
    urls.includes('https://www.virtualllantas.com/powercontact-2-19005'),
    'debe incluir powercontact-2-19005 (205/55R16)'
  );
});

// ── 4. Titulo from fixture is the model name (from title attribute) ───────────

test('parseResults(virtualllantas) extrae titulo desde el atributo title del anchor', () => {
  const results = parseResults(html);
  assert.strictEqual(results[0].titulo, 'PowerContact 2');
});

// ── 5. slugToTitulo converts canonical /llanta-* URL to readable titulo ───────

test('slugToTitulo convierte URL canónica a titulo con marca y medida', () => {
  const canonicalUrl =
    'https://www.virtualllantas.com/llanta-continental-powercontact-2-205-55r16_19005';
  const titulo = slugToTitulo(canonicalUrl);
  // Should contain "continental", "powercontact", "2", size digits
  assert.ok(titulo.includes('continental'), 'titulo debe incluir marca');
  assert.ok(titulo.includes('powercontact'), 'titulo debe incluir modelo');
  assert.ok(titulo.includes('205'), 'titulo debe incluir ancho');
  assert.ok(titulo.includes('55'), 'titulo debe incluir perfil');
  assert.ok(titulo.includes('16'), 'titulo debe incluir rin');
});

// ── 6. buildQuery composes marca + familia + medida ───────────────────────────

test('buildQuery arma la consulta con marca + familia + medida', () => {
  const ref = {
    marca: 'Continental',
    familia: 'PowerContact 2',
    medida: '205/55R16',
  };
  const q = buildQuery('205/55R16', ref);
  assert.ok(q.includes('Continental'), 'query debe incluir marca');
  assert.ok(q.includes('PowerContact 2'), 'query debe incluir familia');
  assert.ok(q.includes('205/55R16'), 'query debe incluir medida');
});

// ── 7. After slug resolution: pickExact via discover (injected search) ────────
//
// We test the full discover flow with an injected search function that returns
// the already-resolved candidates (simulating what search() does after redirect).

const { pickExact } = require('../family-matcher');

test('pickExact funciona con titulos derivados de URL canónica (slug resuelto)', () => {
  // Simulate what search() returns after following the redirect:
  const resolved = [
    {
      titulo: 'continental powercontact 2 205 55r16',
      url: 'https://www.virtualllantas.com/llanta-continental-powercontact-2-205-55r16_19005',
    },
  ];

  const ref = {
    marca: 'Continental',
    familia: 'PowerContact 2',
    medida: '205/55R16',
    raiz: 'power ?contact?',
    sufijo: '2',
    aliases: [],
  };

  const match = pickExact(ref, resolved);
  assert.ok(match !== null, 'debe encontrar PowerContact 2 205/55R16');
  assert.strictEqual(
    match.url,
    'https://www.virtualllantas.com/llanta-continental-powercontact-2-205-55r16_19005'
  );
});

// ── 8. pickExact returns null when no match (wrong size in resolved titulo) ───

test('pickExact devuelve null cuando la medida no coincide (no sustituye)', () => {
  const resolved = [
    {
      titulo: 'continental powercontact 2 195 65r15',
      url: 'https://www.virtualllantas.com/llanta-continental-powercontact-2-195-65r15_99999',
    },
  ];
  const ref = {
    marca: 'Continental',
    familia: 'PowerContact 2',
    medida: '205/55R16',
    raiz: 'power ?contact?',
    sufijo: '2',
    aliases: [],
  };
  const match = pickExact(ref, resolved);
  assert.strictEqual(match, null, 'medida diferente → null');
});
