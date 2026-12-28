// The market prices window: the published file, and what it would change in each animal's list.
import fs from 'node:fs'; import assert from 'node:assert/strict';
import { compare, hasMarket, ABROAD, SELLS, STATES } from '../js/mercado.js';
import { PRICE_KEYS } from '../js/precos.js';
import { T } from '../js/i18n.js';
import { SPECIES } from '../js/species.js';
const { states, checked, imported } = JSON.parse(fs.readFileSync(new URL('../dados/mercado.json', import.meta.url)));
assert.match(checked, /^\d{4}-\d\d-\d\d$/); assert.deepEqual(Object.keys(states).sort(), Object.keys(STATES).sort());
assert.ok(['PR', 'MT', 'RS'].every((uf) => !states[uf].estimate && ['milho', 'fareloSoja'].every((k) => states[uf].prices[k].level !== 'estimativa')));
assert.ok(Object.values(states).filter((s) => s.estimate).every((s) => Object.values(s.prices).every((p) => p.level === 'estimativa')));
for (const [uf, s] of Object.entries(states)) {
  assert.ok(s.prices.milho && s.prices.fareloSoja && s.source && s.url.startsWith('https://'), uf);
  for (const [k, p] of Object.entries(s.prices)) {
    const kg = { '60 kg': 60, t: 1000, kg: 1, litro: 1.03, arroba: 15, '30 dz': 20.7 }[p.unit];
    assert.ok(Math.abs(p.value / kg - p.kg) <= 0.0051, `${uf} ${k}`); assert.match(p.date, /^\d{4}-\d\d-\d\d$/);
    if (!['suino', 'boiGordo', 'ovo'].includes(k)) for (const L of Object.values(T)) // those are for the PPO site
      assert.ok(L.mkUnits[p.unit] && L.mkLevels[p.level], `${uf} ${k}: text`);
  }
}
const q = (kg) => ({ kg, value: kg, unit: 'kg', level: 'atacado', date: '2026-12-17' }), st = { prices: { milho: q(1.06), fareloSoja: q(2.25), frangoVivo: q(4.97) } };
const list = [{ index: 56, cost: 1.1 }, { index: 999, cost: 2.1 }, { index: 146, cost: 0.45 }, { index: 81, cost: null }];
const c = compare('lucro', list, st, 50, (i) => (i === 999 ? 81 : i)); // 999: the user's Z-score of soybean meal
assert.deepEqual(c.quoted.map((r) => [r.i, r.now, r.next]), [[0, 1.1, 1.11], [1, 2.1, 2.3], [3, null, 2.3]]);
assert.deepEqual(c.rest, [2]); assert.equal(c.sell.kg, 4.97);
assert.equal(compare('suinos', [], st).sell, null);
assert.ok(Object.keys(SPECIES).every(hasMarket));
// the supplements: every ingredient of the examples has an international reference, except those bought in Brazil or without a quotation
const HERE = ['calcario', 'sal', 'bicalcico', 'rocha', 'gesso', 'selenito'], used = new Set(ABROAD.flatMap((id) => Object.values(PRICE_KEYS[id])));
assert.deepEqual([...used].filter((k) => !HERE.includes(k)).sort(), Object.keys(imported.prices).sort());
assert.ok(imported.source && imported.url.startsWith('https://') && imported.dollar > 3 && /^\d{4}-\d\d-\d\d$/.test(imported.fx));
for (const [k, p] of Object.entries(imported.prices)) {
  assert.ok(p.kg > 0 && p.value > 0 && ['US$', '¥'].includes(p.cur), k); assert.match(p.date, /^\d{4}-\d\d-\d\d$/);
  for (const L of Object.values(T)) assert.ok(L.mkUnits[p.unit] && L.mkLevels[p.level], `${k}: text`);
}
for (const L of Object.values(T)) assert.ok(L.mkAbroad && L.mkRestAbroad && L.mkNoneAbroad && L.mkAbroadNote.includes('{d}') && L.mkAbroadNote.includes('{x}'));
const m = compare('mineral', [{ index: 106, cost: 8 }, { index: 3, cost: 0.45 }], imported, 100);
assert.equal(m.quoted[0].next, +(imported.prices.borico.kg + 0.1).toFixed(2)); assert.deepEqual(m.rest, [1]); assert.equal(m.sell, null);
for (const id of Object.keys(SELLS)) assert.ok(PRICE_KEYS[id]);
console.log('market ok', Object.keys(states).length, 'states');
