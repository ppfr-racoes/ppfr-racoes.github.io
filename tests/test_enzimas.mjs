// Phytase by the makers' tables (st.maker) and the enzymes on the market (js/enzimas.js). Run: node tests/test_enzimas.mjs (or only some: suinos frango lucro poedeiras)
import { readFileSync } from 'node:fs';
import loadHighs from '../vendor/highs.mjs';
import { SPECIES } from '../js/species.js';
import { run, costOf } from '../js/run.js';
import { respCols, newIndex, check, compCols } from '../js/mine.js';
import { withProfit } from '../engine/lucro.js';
import { bookCurve } from '../engine/fitase.js';
import { enzymes, curveOf, kindOf, fixed, SRC, KINDS } from '../js/enzimas.js';
import { X as WORDS } from '../js/rendimentos-textos.js';
import { equation, okCurves, perShare, contentOf } from '../engine/resposta.js';

const highs = await loadHighs({ locateFile: (f) => new URL('../vendor/highs.wasm', import.meta.url).pathname }), read = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url))), only = process.argv.slice(2);
let bad = 0, n = 0; const ok = (c, what) => { n++; if (!c) { bad++; console.log('FAIL', what); } }, near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1e-3, Math.abs(a), Math.abs(b));
// The sources' own figures, typed again here from the sources: [species, key, nutrient's column, dose, released (g/kg, kcal/kg; % for broilers), tolerance]
const KSU = { 'fit-gold': [130, 160, 190, 220, 260, 300, 340, 390, 450, 510, 590], 'fit-gra': [500, 620, 750, 900, 1070, 1260, 1490, 1770, 2100, 2500, 3000], 'fit-nate': [190, 230, 270, 320, 370, 430, 500, 580, 660, 770, 880], 'fit-opt': [180, 220, 270, 330, 400, 480, 590, 710, 880, 1100, 1410], 'fit-qbl': [140, 170, 210, 250, 290, 350, 410, 480, 580, 690, 830], 'fit-hip': [200, 260, 320, 400, 490, 620, 770, 990, 1310, 1820], 'fit-smi': [160, 210, 270, 350, 470, 630, 890, 1380] };
const POINTS = [...Object.entries(KSU).flatMap(([k, x]) => x.flatMap((d, i) => [['suinos', k, 'L', d, 0.6 + 0.1 * i, 0.012], ['suinos', k, 'K', d, [0.7, 0.8, 0.9, 1, 1.1, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8][i], 0.062]])),
  ...[[500, 0.15, 0.165, 0.035], [1000, 0.195, 0.215, 0.045], [1500, 0.225, 0.245, 0.053]].flatMap(([d, p, ca, na]) => [['frango', 'fit-qbl', 'J', d, p, 1e-9], ['frango', 'fit-qbl', 'I', d, ca, 1e-9], ['frango', 'fit-qbl', 'M', d, na, 1e-9]]),
  ['frango', 'xil-hong', 'G', 1500, 66.11, 0.02], ['frango', 'xil-hong', 'G', 3000, 99.32, 0.02], ['frango', 'pro-cib', 'G', 250, 24.3, 0.05], ['frango', 'pro-cib', 'Q', 250, 0.03325, 1e-9], ['frango', 'pro-acta', 'H', 200, 0.881, 1e-9], ['frango', 'pro-acta', 'Q', 200, 0.0384, 1e-9], ['frango', 'fit-goldc', 'G', 1000, 76, 0], ['frango', 'fit-goldc', 'T', 1000, 0.029, 1e-9], ['frango', 'mix-xapb', 'G', 100, 98.9, 1e-9], ['poedeiras', 'fit-gold', 'H', 500, 61.46, 0], ['poedeiras', 'fit-gold', 'K', 500, 1.86, 0]];
const book = (S) => (S.patch ? withProfit(read(S.book), read(S.patch)) : read(S.book));
function example(S, json) {
  const pristine = new S.Engine(json, null).book, cell = (s, a) => pristine.get(s, a), ingredients = [];
  for (let r = 5; r < 35; r++) { const v = cell('Ingredientes', 'B' + r), index = v > 1 ? S.listIndex?.(r, v) ?? v : v; if (index > 1) ingredients.push({ index, cost: S.examplePrices?.[index] ?? cell('Ingredientes', 'C' + r), min: cell('Ingredientes', 'D' + r) ?? 0, max: cell('Ingredientes', 'E' + r) ?? S.defMax }); }
  const calc = {}; for (const [col, c] of Object.entries(S.CALCS)) calc[col] = Object.fromEntries(c.fields.map((f) => [f.id, f.def ?? cell(c.sheet, f.cell) ?? 0]));
  return { v: 1, species: S.id, set: S.DEFAULT_SET, calc, ingredients, ...S.defaults(cell) };
}
const MADE = { suinos: [286, 288, 297], frango: [281, 282, 291, 292], lucro: [281, 282, 291, 292], poedeiras: [281, 293, 294, 295] };
for (const id of ['suinos', 'frango', 'lucro', 'poedeiras']) {
  if (only.length && !only.includes(id)) continue;
  const S = SPECIES[id], json = book(S), st = { ...example(S, json), maker: true }, PH = MADE[id], go = (o) => run(json, highs, { ...st, ...o }), cols = respCols(json, S).map((c) => c.col), names = Object.fromEntries(respCols(json, S).map((c) => [c.col, c.fr]));
  const value = (r) => r.s.profit?.value ?? -costOf(r, st), good = (r, what) => { ok(r.s.status === 'Optimal' && !r.s.check?.length, `${id}, ${what}: ${r.s.status} ${r.s.check}`); return r.s.status === 'Optimal'; };
  const has = st.ingredients.find((x) => PH.includes(x.index)), rest = st.ingredients.filter((x) => x !== has), using = (list) => [...rest, ...list], dosesOk = (r, what) => { const on = r.s.resp.filter((o) => r.s.E[o.i] > 1e-9); ok(on.every((o) => o.x >= o.curve.min * (1 - 1e-6) && (!o.curve.maker || o.x <= o.curve.max * (1 + 1e-6))), `${id}, ${what}: doses within the tables (${on.map((o) => o.x)})`); ok(new Set(on.flatMap((o) => o.kinds)).size === on.flatMap((o) => o.kinds).length, `${id}, ${what}: one of each kind`); };
  // ---------- by the makers' tables ----------
  const none = go({ ingredients: rest }), single = PH.map((i) => go({ ingredients: using([{ ...has, index: i }]) })), price = [1, 6]; single.forEach((r, k) => { if (good(r, `phytase ${PH[k]}`)) dosesOk(r, `phytase ${PH[k]}`); });
  for (const r of single) for (const o of r.s.resp) { const c = bookCurve(json, S, o.curve.index, cols, 1e6); ok(Object.entries(c.eq).every(([col, e]) => o.x < c.min || near(o.eq[col].content, equation(e.t).f(o.x), 1e-6)), `${id} ${o.curve.index}: the contents of the maker's table at its dose, energy included`); }
  for (const f of price) { // together: the same as the best of them alone (or none)
    const list = PH.map((index) => ({ ...has, index, cost: has.cost * f })), all = go({ ingredients: using(list) }); if (!good(all, `all phytases, price x${f}`)) continue; dosesOk(all, `all phytases, price x${f}`);
    const one = f === 1 ? single.map(value) : list.map((x) => value(go({ ingredients: using([x]) }))), best = Math.max(...one, none.s.status === 'Optimal' ? value(none) : -Infinity);
    ok(near(value(all), best, 1e-5), `${id}, all phytases, price x${f}: the best of them alone (${value(all)} ${best})`);
  }
  for (const mode of ['ing', 'feed']) { const r = go({ risk: { mode, p: 70 } }); if (r.s.status === 'Optimal') { good(r, `Z-score ${mode}`); dosesOk(r, `Z-score ${mode}`); } else ok(run(json, highs, { ...st, maker: false, risk: { mode, p: 70 } }).s.status !== 'Optimal', `${id}, Z-score ${mode}: no formula with the workbook's phytase either`); }
  const own = { ...bookCurve(json, S, has.index, cols, 5e6), min: 300 }, mine = go({ resp: [own] }); good(mine, "the person's own curve"); ok(mine.s.resp.length === 1 && !mine.s.resp[0].curve.maker, `${id}: the person's own curve takes the place of the maker's`);
  // ---------- the market's ----------
  const list = enzymes(S), K = new Set(); let ings = [], resp = []; ok(list.length, `${id}: some`);
  for (const e of list) {
    const index = newIndex(S, () => undefined, { ings, nuts: [] }), c = curveOf(S, e, index, e.act ?? 5000); ings.push({ index, name: e.key, v: {} }); resp.push(c);
    ok(!K.has(e.key) && KINDS.includes(kindOf(e)) && SRC[e.src]?.[1].startsWith('https://') && ['maker', 'sum', 'trial', 'use'].includes(e.from), `${id} ${e.key}: key, kind and source`); K.add(e.key);
    ok(Object.keys(c.eq).every((col) => cols.includes(col)), `${id} ${e.key}: columns`); ok(JSON.stringify(okCurves([c], () => true, cols)) === JSON.stringify(okCurves(okCurves([c], () => true, cols), () => true, cols)) && okCurves([c], () => true, cols)[0]?.mk === e.key && Object.keys(okCurves([c], () => true, cols)[0].eq).length === Object.keys(c.eq).length, `${id} ${e.key}: accepted from a link`);
    const alone = { ingredients: using([has, { index, cost: 0, min: 0, max: S.defMax }]), custom: { ings: [ings.at(-1)], nuts: [] }, resp: [c] }, r = go(alone);
    if (good(r, e.key)) { dosesOk(r, e.key); const base = go({}), o = r.s.resp.find((y) => y.curve.mk === e.key); ok(value(r) >= value(base) - 1e-6 * Math.abs(value(base)), `${id} ${e.key}: free, never worse`); if (r.s.E[o.i] > 1e-9) for (const [col, q] of Object.entries(o.eq)) { const t = equation(c.eq[col].t).f(Math.min(o.x, c.max)); ok(near(q.supply, t, 1e-6), `${id} ${e.key} ${col}: releases what the source says (${q.supply} ${t})`); } }
  }
  ok(check({ ings, nuts: [] }, S, compCols(json, S)), `${id}: the ingredients are accepted`);
  for (const [sp, key, col, d, v, tol] of POINTS) if (sp === (S.kin ?? id)) { const c = resp.find((y) => y.mk === key), x = equation(c.eq[col].t).f(d); ok(Math.abs(x - v) <= tol + 1e-9, `${id} ${key} ${col} at ${d}: ${x}, in the source ${v}`); }
  // one of each kind, chosen by the program, at realistic prices
  const pick = KINDS.flatMap((k) => resp.filter((c) => c.mk.startsWith(k)).slice(0, 2)), many = go({ ingredients: using([has, ...pick.map((c) => ({ index: c.index, cost: has.cost, min: 0, max: S.defMax }))]), custom: { ings, nuts: [] }, resp: pick }), t = performance.now(); if (good(many, 'several kinds')) dosesOk(many, 'several kinds');
}
if (!only.length || only.includes('textos')) for (const l of ['pt', 'en', 'es']) { const T = WORDS[l]; ok(KINDS.every((k) => T.kinds[k]) && ['maker', 'sum', 'trial', 'use'].every((k) => T.from[k]) && T.phases.length === 3 && T.stages.nursery && T.stages.finish, `words, ${l}`); }
ok(fixed({ eq: { A: { t: '2', r: 1 } } }) && !fixed({ eq: { A: { t: '2*x/(3+x)' } } }) && !fixed({ eq: { A: { t: '2*(1-exp(-0.1*x))' } } }) && perShare({ u: 'gt' }) === 1e6 && contentOf({ u: 'gt', min: 200, max: 400 }, { f: () => 3, r: 1 })(3e-4) === 1e4, 'a matrix for one dose');
console.log(`${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0);
