// The safety limits (js/limites-dados.js): figures, sources, and the formulas kept within them. Run: node tests/test_limites.mjs [program ...]
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import loadHighs from '../vendor/highs.mjs';
import { SPECIES } from '../js/species.js';
import { withProfit } from '../engine/lucro.js';
import { run, costOf } from '../js/run.js';
import { withSet } from '../js/curvas.js';
import { bookCurve } from '../engine/fitase.js';
import { respCols } from '../js/mine.js';
import * as D from '../js/limites-dados.js';

const root = new URL('../', import.meta.url), rd = (f) => JSON.parse(readFileSync(new URL(f, root)));
const highs = await loadHighs({ locateFile: () => new URL('vendor/highs.wasm', root).pathname });
let n = 0; const ok = (c, m) => { assert.ok(c, m); n++; };
function example(S, json) {
  const pristine = new S.Engine(json, null).book, cell = (s, a) => pristine.get(s, a), scale = S.limitScale ?? 1, ingredients = [];
  for (let r = 5; r < 5 + (S.maxIngs ?? 30); r++) {
    const saved = cell('Ingredientes', 'B' + r), index = saved > 1 ? S.listIndex?.(r, saved) ?? saved : saved;
    if (S.isFeed ? S.isFeed(index) : index > 1) ingredients.push({ index, cost: S.examplePrices?.[index] ?? cell('Ingredientes', 'C' + r), min: (cell('Ingredientes', 'D' + r) ?? 0) * scale, max: (cell('Ingredientes', 'E' + r) ?? S.defMax) * scale });
  }
  const calc = {}; for (const [col, c] of Object.entries(S.CALCS)) calc[col] = Object.fromEntries(c.fields.map((f) => [f.id, f.def ?? cell(c.sheet, f.cell) ?? 0]));
  return { v: 1, species: S.id, set: S.DEFAULT_SET, calc, ingredients, ...S.defaults(cell) };
}
const look = (S, st, r) => D.review(S, st, r.p, r.s.E);

// Names beside the indexes, so a change in a library shows
const NAMES = { suinos: { 50: /mamona/i, 7: /algod/i }, frango: { 50: /mamona/i, 9: /algod/i }, poedeiras: { 50: /mamona/i }, caes: { 378: /alho/i, 379: /alho/i, 403: /cebola/i, 303: /chocolate/i, 305: /chocolate/i, 310: /chocolate/i, 49: /mamona/i, 6: /algod/i, 8: /algod/i },
  coelhos: { 39: /mamona/i, 5: /algod/i }, avestruz: { 39: /mamona/i, 6: /algod/i }, exoticas: { 39: /mamona/i, 6: /algod/i }, peixes: { 5: /algod/i, 26: /algod/i, 103: /algod/i, 106: /algod/i },
  equinos: { 23: /algod/i, 218: /algod/i, 60: /caro.o/i, 216: /caro.o/i, 294: /caro.o/i }, leite: { 40: /algod/i, 38: /caro.o/i, 156: /caro.o/i }, leitelucro: { 31: /caro.o/i }, corte: { 327: /farelo de mamona$/i, 329: /torta de mamona$/i, 119: /algod/i, 209: /algod/i, 33: /caro.o/i, 205: /caro.o/i } };
NAMES.gatos = NAMES.caes; NAMES.lucro = NAMES.frango;

const only = process.argv.slice(2), t0 = Date.now();
for (const id of Object.keys(D.ROWS).filter((x) => !only.length || only.includes(x))) {
  const S = SPECIES[id], json = S.patch ? withProfit(rd(S.book), rd(S.patch)) : rd(S.book), st = example(S, json), book = new S.Engine(json, null).book;
  for (const [i, re] of Object.entries(NAMES[id] ?? {})) ok(re.test(S.ingName(book.get.bind(book), +i, 'pt')), `${id} ${i}`);
  const sets = S.GROUPS.flatMap((g) => g.cols);
  for (const set of sets) for (const [key, l] of Object.entries(D.limitsOf(S, id, set, st))) for (const side of ['min', 'max']) for (const [v, src] of l[side] ?? []) {
    ok(v > 0 && D.SRC[src], `${id} ${set} ${key}`); const q = D.quotient(id, key, S.unit); ok(q.a && q.b && q.k > 0, `${id} ${key}`);
    if (l.min && l.max) ok(Math.max(...l.min.map(([x]) => x)) < Math.min(...l.max.map(([x]) => x)), `${id} ${set} ${key}: minimum above maximum`);
  }
  { // the figures of the page against the library itself, each nutrient in the unit its own heading gives
    const r = run(json, highs, st), g = r.p.book.get.bind(r.p.book), E = r.s.E.slice(0, st.ingredients.length), B = D.BASIS(id);
    const head = (fr) => { const c = D.letterOf(json, fr); return /Ingredientes!\$?([A-Z]+)/.exec(json.sheets.Formular[c + 7][0])[1]; }, lib = (L, i) => Number(g('Ingredientes', L + S.rowOf(st.ingredients[i].index))) || 0;
    const part = (u) => (/^%/.test(u) ? 0.01 : /^kg$/.test(u) ? 1 : /^g(\/kg)?$/.test(u) ? 1e-3 : /^(mg|ppm)/.test(u) ? 1e-6 : NaN), dmL = head(D.ROWS[id].dm), dmU = part(String(g('Ingredientes', dmL + 4)).trim());
    const dm = E.reduce((t, e, i) => t + e * (lib(dmL, i) > 0 ? lib(dmL, i) * dmU : 1), 0);
    for (const x of D.review(S, st, r.p, r.s.E).nut) if (!/^(CaP|NNP|Vol|A|D|E)$/.test(x.key)) {
      const L = head(x.fr), u = part(String(g('Ingredientes', L + 4)).trim()); if (!Number.isFinite(u) || !Number.isFinite(dmU)) assert.fail(`${id} ${x.key}: unit`);
      const v = (E.reduce((t, e, i) => t + e * lib(L, i) * u, 0) / dm) * (B / 100) * (D.UNIT(x.key) === '%' ? 100 : 1e6);
      ok(Math.abs(v - x.v) <= 1e-6 * Math.max(Math.abs(v), 1e-9) + 1e-12, `${id} ${x.key}: ${x.v}, and the library gives ${v}`);
    }
  }
  let done = 0, none = 0; const t1 = Date.now();
  for (const set of [S.DEFAULT_SET, ...sets.filter((x) => x !== S.DEFAULT_SET)]) {
    if (done + none >= 4 || Date.now() - t1 > 5000) break;
    let s0; try { s0 = set === st.set ? st : withSet(st, set, json, null); } catch { continue; }
    const r0 = run(json, highs, s0); if (r0.s.status !== 'Optimal') continue;
    const off = run(json, highs, { ...s0, safe: { n: 0, i: 0 } }); assert.deepEqual(off.s.E, r0.s.E); n++;
    for (const safe of [{ n: 1, i: 0 }, { n: 0, i: 1 }, { n: 1, i: 1 }]) {
      const s1 = { ...s0, safe }, r = run(json, highs, s1);
      if (r.s.status !== 'Optimal') { none++; continue; }
      const { nut, ing } = look(S, s1, r), on = (l) => l.filter((x) => x.level).map((x) => `${x.key ?? x.index}=${x.v}`).join(' ');
      if (safe.n) ok(!on(nut), `${id} ${set}: ${on(nut)}`);
      if (safe.i) ok(!on(ing), `${id} ${set}: ${on(ing)}`);
      const w = (x) => x.s.profit?.value ?? -costOf(x, s1), free = look(S, s0, r0), a = w(r), b = w(r0);
      ok(a <= b + 1e-6 * Math.abs(b), `${id} ${set}: better with limits`);
      if (!on(free.nut) && !on(free.ing)) ok(Math.abs(a - b) <= 1e-6 * Math.abs(b), `${id} ${set}: already within the limits, and the value changed ${a} ${b}`);
      done++;
    }
  }
  console.log(id, `ok (${done} within the limits, ${none} impossible)`);
}
// With a phytase curve (engine/resposta.js) the figures are still those of the workbook
if (!only.length || only.includes('suinos')) {
  const S = SPECIES.suinos, json = rd(S.book), st = example(S, json), b = new S.Engine(json, null).book, curve = bookCurve(json, S, 286, respCols(json, S).map((c) => c.col), Number(b.get('Ingredientes', S.activity.col + S.rowOf(286))));
  const s1 = { ...st, ingredients: st.ingredients.some((x) => x.index === 286) ? st.ingredients : [...st.ingredients, { index: 286, cost: 30, min: 0, max: 5 }], resp: [curve] };
  for (const safe of [undefined, { n: 1, i: 0 }]) {
    const r = run(json, highs, { ...s1, safe }); ok(r.s.status === 'Optimal' && r.s.resp?.length === 1, 'phytase'); const J = D.reader('suinos', r.p, r.s.E.slice(0, s1.ingredients.length));
    for (const k of ['P', 'Ca', 'Cu', 'Na']) ok(Math.abs(J(D.ROWS.suinos[k]) - r.p.book.get('Formular', 'J' + D.ROWS.suinos[k])) < 1e-6, `${k} with a curve`);
    if (safe) ok(!look(S, s1, r).nut.some((x) => x.level), 'within the limits with a curve');
  }
}
// The words: the same keys in the three languages, one name for each nutrient, one note for each kind of ingredient
{ const { X } = await import('../js/limites.js'), keys = (o, at = '') => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, at + k + '.') : [at + k])).sort(); assert.deepEqual(keys(X.en), keys(X.pt)); assert.deepEqual(keys(X.es), keys(X.pt)); n += 2;
  for (const R of Object.values(D.ROWS)) for (const k of Object.keys(R)) ok(X.pt.n[k] || /^(dm|CP)$/.test(k), `name of ${k}`); }
// Every letter of the state the page sends, by hand: a feed with too much copper, selenium and little fibre
{ const S = SPECIES.coelhos, v = (k, x) => D.verdict(x, D.limitsOf(S, 'coelhos', 'G', {})[k]);
  ok(v('ADF', 16).level === 2 && v('ADF', 18).level === 1 && v('ADF', 20).level === 0); ok(v('CF', 13).level === 1 && v('CF', 13).side === 'min'); ok(v('Starch', 21).level === 2); }
{ const S = SPECIES.corte, L = D.limitsOf(S, 'corte', S.GROUPS[0].cols[0], {}); ok(D.verdict(45, L.Cu).level === 2 && D.verdict(35, L.Cu).level === 0 && D.verdict(3, L.Se).level === 1); }
{ const I = (id, set, i) => D.inclusion(SPECIES[id], id, set, {}, i); ok(I('caes', 'I', 403).max === 0 && !I('caes', 'I', 403).warn); ok(I('suinos', SPECIES.suinos.DEFAULT_SET, 50).kind === 'castor'); ok(I('suinos', SPECIES.suinos.DEFAULT_SET, 7).kind === 'book'); }
// The soya and babassu rows, which the workbooks have beside other names
for (const [id, set, name, usual, max] of [['frango', null, /^soja, farelo/i, 35, 35], ['frango', null, /^soja, integral extr/i, 10, 20], ['frango', null, /^baba.u, farelo/i, 4, 8], ['poedeiras', null, /^soja, farelo/i, 30, 30], ['poedeiras', null, /^soja, casca/i, null, 5], ['poedeiras', null, /^baba.u, farelo/i, 5, 8], ['suinos', null, /^soja, semi integral extr/i, 10, 30], ['suinos', null, /^soja, semi integral tost/i, 10, 30], ['suinos', null, /^soja, isolado/i, 0, 0]]) {
  const S = SPECIES[id], b = new S.Engine(rd(S.book), null).book, all = Array.from({ length: 120 }, (_, i) => i + 2).filter((i) => name.test(String(S.ingName(b.get.bind(b), i, 'pt') ?? ''))); ok(all.length, `${id} ${name}`);
  for (const i of all) { const L = D.inclusion(S, id, S.DEFAULT_SET, {}, i); ok(max === 0 ? L === null : L.usual === usual && L.max === max, `${id} ${i}: ${L?.usual} ${L?.max}`); }
}
console.log(`test_limites ok: ${n} checks, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
