'use strict';
const { test } = require('node:test');
const assert = require('node:assert');
const { familyMatch, pickExact } = require('../family-matcher');

const atr  = { marca: 'Continental', medida: '215/65R16', raiz: 'cross ?contact', sufijo: 'atr',    aliases: [] };
const lx25 = { marca: 'Continental', medida: '215/65R16', raiz: 'cross ?contact', sufijo: 'lx ?25', aliases: [] };
const at   = { marca: 'Continental', medida: '235/65R17', raiz: 'cross ?contact', sufijo: 'at',     aliases: [] };
const pc2  = { marca: 'Continental', medida: '185/60R14', raiz: 'power ?contact?', sufijo: '2',     aliases: ['cpc2'] };

test('ATR matchea ATR; AT y LX25 NO (misma medida)', () => {
  const title = 'Llanta CONTINENTAL CrossContact ATR 215/65R16 98H';
  assert.ok(familyMatch(atr, title));
  assert.ok(!familyMatch({ ...at, medida: '215/65R16' }, title), 'AT no debe matchear ATR');
  assert.ok(!familyMatch(lx25, title), 'LX25 no debe matchear ATR');
});

test('AT matchea AT; ATR NO (misma medida)', () => {
  const title = 'Continental ContiCrossContact AT 235/65 R17';
  assert.ok(familyMatch(at, title));
  assert.ok(!familyMatch({ ...atr, medida: '235/65R17' }, title), 'ATR no debe matchear AT');
});

test('LX25 matchea LX25', () => {
  assert.ok(familyMatch(lx25, 'Continental CrossContact LX25 215/65R16'));
  assert.ok(familyMatch(lx25, 'Continental Cross Contact LX 25 215/65 R16'));
});

test('PowerContact 2: raíz tolerante a espacios/typo y alias CPC2', () => {
  assert.ok(familyMatch(pc2, 'CONTINENTAL POWER CONTAC 2 185/60 R14'));
  assert.ok(familyMatch(pc2, 'Continental PowerContact 2 185/60R14'));
  assert.ok(familyMatch(pc2, 'Llanta CONTINENTAL CPC2 185/60 R14'));
});

test('otra familia misma marca+medida → NO (no sustituye)', () => {
  assert.ok(!familyMatch(pc2, 'Continental EcoContact 6 185/60R14'));
  assert.ok(!familyMatch(atr, 'Continental PremiumContact 6 215/65R16'));
});

test('marca distinta → NO', () => {
  assert.ok(!familyMatch(atr, 'Pirelli Scorpion ATR 215/65R16'));
});

test('medida distinta → NO', () => {
  assert.ok(!familyMatch(atr, 'Continental CrossContact ATR 235/65R17'));
});

test('alias con límite de palabra: ccatr matchea, ccat NO matchea dentro de ccatr', () => {
  const atrAlias = { ...atr, aliases: ['ccatr'] };
  const atAlias = { marca: 'Continental', medida: '215/65R16', raiz: 'cross ?contact?', sufijo: 'at', aliases: ['ccat'] };
  // Título estilo La Rueda: "Continental ATR 215/65R16 98H FR CCATR"
  const tituloLaRueda = 'Continental ATR 215/65R16 98H FR CCATR';
  assert.ok(familyMatch(atrAlias, tituloLaRueda), 'ccatr debe matchear el título de La Rueda');
  assert.ok(!familyMatch(atAlias, tituloLaRueda), 'ccat NO debe matchear dentro de ccatr');
});

test('excluir gana sobre alias: CPC2 + "Premium" NO cuenta como PowerContact 2', () => {
  const pc2excl = { marca: 'Continental', medida: '195/65R15', raiz: 'power ?contact?', sufijo: '2', aliases: ['cpc2'], excluir: ['premium'] };
  assert.ok(!familyMatch(pc2excl, 'Continental CPC2 ContiPremiumContact 2 D8 195/65R15'), '"premium" debe excluir aunque tenga alias cpc2');
  assert.ok(familyMatch(pc2excl, 'Continental PowerContact 2 195/65R15 91H'), 'PowerContact 2 sí matchea');
});

test('UltraContact (familia sin sufijo) matchea', () => {
  const ultra = { marca: 'Continental', medida: '195/65R15', raiz: 'ultra ?contact?', sufijo: '', aliases: [] };
  assert.ok(familyMatch(ultra, 'CONTINENTAL UltraContact 195/65R15 91H'));
  assert.ok(!familyMatch(ultra, 'Continental PowerContact 2 195/65R15'));
});

test('pickExact elige el de la familia, o null', () => {
  const cands = [
    { titulo: 'Continental CrossContact LX25 215/65R16', url: 'u-lx' },
    { titulo: 'Continental CrossContact ATR 215/65R16',  url: 'u-atr' },
  ];
  assert.strictEqual(pickExact(atr, cands).url, 'u-atr');
  assert.strictEqual(pickExact(lx25, cands).url, 'u-lx');
  assert.strictEqual(pickExact(atr, [{ titulo: 'Continental EcoContact 6 215/65R16', url: 'x' }]), null);
});
