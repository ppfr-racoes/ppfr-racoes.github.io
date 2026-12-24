// Engine checks against Excel. Run: node tests/test_engine.mjs
// 1. every formula vs the value Excel saved; 2. 24 Excel scenarios (inputs changed, Excel recalculated);
// 3. the saved Solver case; 4. energy paste; 5. every requirement set solves, judged by the workbook's own formulas;
// 6. an infeasible case is diagnosed; 7. the Costs tab's figures hold when formulating again.
// Broilers (engine/frango.json): 8. every formula; 9. the saved Solver case; 10. all 57 sets; 11. the Costs tab; 12. skin colour.
// Both: 13. what users add (js/mine.js): an ingredient in an empty row, a new nutrient, the link and file format.
// (Against Excel itself these were checked by typing the same rows into the workbooks: 62 scenarios, identical.)
import { readFileSync } from 'fs';
import { gunzipSync } from 'zlib';
import loadHighs from '../vendor/highs.mjs';
import { Book, isErr, colNum, colStr } from '../engine/xl.js';
import { PPFR } from '../engine/ppfr.js';
import { run, stricter, enteringPrice, guessPrice, costOf } from '../js/run.js';
import { CALCS } from '../js/sets.js';
import { Frango } from '../engine/frango.js';
import { SPECIES } from '../js/species.js';
import * as MINE from '../js/mine.js';

const read = (p) => readFileSync(new URL(p, import.meta.url));
const fresh = () => JSON.parse(read('../engine/book.json'));
const json = fresh();
const same = (a, b) => {
  if (isErr(a)) return typeof b === 'string' && b.startsWith('#');
  if (typeof b === 'number' || typeof a === 'number') { const x = typeof a === 'boolean' ? +a : a ?? 0, y = b ?? 0; return typeof x === 'number' && Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y)); }
  if (typeof b === 'boolean') return a === b;
  return String(a ?? '') === String(b ?? '');
};
let failed = 0;
const report = (name, ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${msg}`); if (!ok) failed++; };

{ // 1
  const book = new Book(json); let n = 0, bad = 0;
  for (const [s, cells] of Object.entries(json.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || /NOW\(\)/.test(f)) continue;
    n++; if (!same(book.get(s, a), cached)) bad++;
  }
  report('formulas', bad === 0, `${n} formulas, ${bad} mismatches`);
}
{ // 2
  const book = new Book(json), scen = JSON.parse(read('./fixtures/scenarios.json')), excel = JSON.parse(gunzipSync(read('./fixtures/excel_results.json.gz')));
  let n = 0, bad = 0;
  scen.forEach((s, k) => {
    book.reset(); for (const [sh, c, v] of s) book.set(sh, c, v);
    for (const [sh, cells] of Object.entries(excel[k])) for (const [a, want] of Object.entries(cells)) {
      if (sh === 'Especif. Ração' && a === 'H1') continue;
      n++; if (!same(book.get(sh, a), want)) bad++;
    }
  });
  report('excel scenarios', bad === 0, `${scen.length} scenarios, ${n} results, ${bad} mismatches`);
}
const highs = await loadHighs();
{ // 3
  const p = new PPFR(fresh(), highs), s = p.solve();
  const xlE = Array.from({ length: 30 }, (_, i) => json.sheets.Formular['E' + (8 + i)][0]);
  const d = Math.max(...s.E.map((e, i) => Math.abs(e - xlE[i])));
  report('saved Solver case', s.status === 'Optimal' && s.check.length === 0 && d < 0.01,
    `cost ${s.cost.toFixed(8)} vs Excel ${json.sheets.Formular.K1[1].toFixed(8)}, max amount diff ${d.toFixed(4)} g of 6000, violations ${s.check.length}`);
}
{ // 4
  const p = new PPFR(fresh(), null); p.useEnergy('porcas'); let bad = 0;
  for (let r = 49; r <= 348; r++) for (const c of ['H', 'BG', 'BH']) if (!same(p.book.get('Ingredientes', c + r), json.sheets.Ingredientes[c + r]?.[0] ?? null)) bad++;
  report('energy paste (sows) = saved workbook', bad === 0, `900 cells, ${bad} mismatches`);
}
{ // 5
  const rows = [];
  for (let c = colNum('G'); c <= colNum('BS'); c++) for (const energy of ['suinos', 'porcas']) {
    const col = colStr(c), p = new PPFR(fresh(), highs);
    p.useRequirementColumn(col); p.useEnergy(energy);
    const s = p.solve();
    rows.push({ col, energy, status: s.status, it: s.history?.length, viol: s.check?.length ?? '-' });
  }
  const opt = rows.filter((r) => r.status === 'Optimal'), slow = opt.filter((r) => r.it >= 60), viol = opt.filter((r) => r.viol);
  report('all 65 sets x 2 energies with the saved ingredients', slow.length === 0 && viol.length === 0,
    `${opt.length} optimal, ${rows.length - opt.length} infeasible, max iterations ${Math.max(...opt.map((r) => r.it))}, optimal with violations ${viol.length}`);
  const inf = rows.filter((r) => r.status !== 'Optimal').map((r) => r.col + '/' + r.energy);
  if (inf.length) console.log('     infeasible with these ingredients:', inf.join(' '));
}
{ // 6
  const p = new PPFR(fresh(), highs);
  p.useIngredients([{ index: 56, cost: 0.5, min: 0, max: 10000 }, { index: 81, cost: 1.1, min: 0, max: 10000 }]); // corn + soybean meal only
  const s = p.solve(), d = s.status !== 'Optimal' && p.diagnose(s.model);
  report('infeasible case is diagnosed', !!d && d.rows?.length > 0, d ? `${d.rows?.length} constraints cannot be met (Formular rows ${d.rows?.slice(0, 8).join(', ')}…)` : s.status);
}
{ // 7: a stricter requirement never makes the minimised cost lower; each entering price is checked one search tolerance either side
  const b = new PPFR(json, null).book, ings = [];
  for (let r = 5; r <= 34; r++) { const index = b.get('Ingredientes', 'B' + r); if (index > 1) ings.push({ index, cost: b.get('Ingredientes', 'C' + r), min: b.get('Ingredientes', 'D' + r) ?? 0, max: b.get('Ingredientes', 'E' + r) ?? 10000 }); }
  const calc = Object.fromEntries(Object.entries(CALCS).map(([col, c]) => [col, Object.fromEntries(c.fields.map((f) => [f.id, b.get(c.sheet, f.cell)]))]));
  const near = (a, c) => Math.abs(a - c) <= 1e-6 * Math.max(1, Math.abs(c));
  let rows = 0, prices = 0, nevers = 0; const bad = [];
  for (const [set, full] of [['BA', true], ['L', true], ['AO', false]]) {
    const st = { set, calc, energy: 'suinos', minerals: [1, 1, 1, 1, 1], maxIntake: 6000, batch: 1000, ingredients: ings };
    const r = run(json, highs, st), c0 = costOf(r, st), g = (c, fr) => Number(r.p.book.get('Formular', c + fr)) || 0;
    for (const [lc, fr, , rc] of r.p.pairs()) {
      if (fr === 8) continue;
      const side = lc === 'I' && rc === 'J' ? 'min' : lc === 'J' && rc === 'K' ? 'max' : null;
      if (!side || !near(g('J', fr), g(side === 'min' ? 'I' : 'K', fr)) || !g(side === 'min' ? 'I' : 'K', fr)) continue;
      const v = stricter(json, highs, st, fr, side); rows++;
      if (v != null && v < c0 - 1e-7 * c0) bad.push(`${set} row ${fr} ${side}: ${v} < ${c0}`);
    }
    if (!full) continue;
    const enters = (i, cost) => { const s = run(json, highs, { ...st, ingredients: ings.map((x, k) => (k === i ? { ...x, cost } : x)) }).s; return s.E[i] > 1e-6 * s.E.reduce((a, e) => a + e, 0); };
    r.s.E.forEach((e, i) => {
      if (i >= ings.length || e > 1e-9 || r.s.model.lo[i] > 0) return;
      const gen = enteringPrice(json, highs, st, i, guessPrice(r.s, i)); let x; while (!(x = gen.next()).done);
      if (x.value == null) { nevers++; if (enters(i, 0)) bad.push(`${set} ${ings[i].index}: enters at 0`); return; }
      prices++;
      const tol = Math.max(0.005, 0.005 * x.value); // the search's own precision
      if (!enters(i, Math.max(0, x.value - tol)) || enters(i, x.value + tol)) bad.push(`${set} ${ings[i].index}: ${x.value}`);
    });
  }
  report('costs tab re-solves', bad.length === 0, `${rows} stricter requirements, ${prices} entering prices, ${nevers} never enter; ${bad.length} wrong ${bad.slice(0, 3).join('; ')}`);
}

// ---------- broilers ----------
const fjson = JSON.parse(read('../engine/frango.json')), FR = SPECIES.frango;
{ // 8
  const book = new Book(fjson); let n = 0, bad = 0;
  for (const [s, cells] of Object.entries(fjson.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || f.length < 2 || /NOW\(\)/.test(f)) continue;
    n++; if (!same(book.get(s, a), cached)) bad++;
  }
  report('broilers: formulas', bad === 0, `${n} formulas, ${bad} mismatches`);
}
const fb = new Frango(fjson, null).book, fget = (s, a) => fb.get(s, a), fings = [];
for (let r = 5; r <= 34; r++) { const index = fget('Ingredientes', 'B' + r); if (index > 1) fings.push({ index, cost: fget('Ingredientes', 'C' + r), min: fget('Ingredientes', 'D' + r) ?? 0, max: fget('Ingredientes', 'E' + r) ?? 100 }); }
const fcalc = Object.fromEntries(Object.entries(FR.CALCS).map(([col, c]) => [col, Object.fromEntries(c.fields.map((f) => [f.id, fget(c.sheet, f.cell)]))]));
const fbase = { species: 'frango', set: FR.DEFAULT_SET, calc: fcalc, ingredients: fings, ...FR.defaults(fget), batch: 1000 };
{ // 9: the app's defaults, formulated, against the amounts and cost Excel's Solver saved in the workbook
  const r = run(fjson, highs, fbase), xl = Array.from({ length: 30 }, (_, i) => fjson.sheets.Formular['E' + (8 + i)][1]);
  const d = Math.max(...r.s.E.map((e, i) => Math.abs(e - xl[i]))), c = costOf(r, fbase), want = fjson.sheets.Formular.K1[1];
  report('broilers: saved Solver case', r.s.status === 'Optimal' && Math.abs(c - want) <= 1e-6 * want && d < 1e-5 && !r.s.check.length,
    `cost ${c.toFixed(8)} vs Excel ${want.toFixed(8)}, max amount diff ${d.toExponential(1)} %, phytase ${r.s.ftu.toFixed(2)} FTU/kg, violations ${r.s.check.length}`);
}
{ // 10
  let ok = 0; const bad = [];
  for (const g of FR.GROUPS) for (const set of g.cols) {
    const s = run(fjson, highs, { ...fbase, set }).s;
    if (s.status === 'Optimal' && !s.check.length) ok++; else bad.push(`${set} ${s.status} ${s.check?.length ?? ''}`);
  }
  report('broilers: all sets with the saved ingredients', !bad.length, `${ok} optimal with no violations${bad.length ? '; ' + bad.join(', ') : ''}`);
}
{ // 11: as 7, on the saved set
  const st = fbase, r = run(fjson, highs, st), c0 = costOf(r, st), g = (c, fr) => Number(r.p.book.get('Formular', c + fr)) || 0;
  const near = (a, c) => Math.abs(a - c) <= 1e-6 * Math.max(1, Math.abs(c));
  let rows = 0, prices = 0, nevers = 0; const bad = [];
  for (const [lc, fr, , rc] of r.p.pairs()) {
    const side = lc === 'I' && rc === 'J' ? 'min' : lc === 'J' && rc === 'K' ? 'max' : null;
    if (!side || !near(g('J', fr), g(side === 'min' ? 'I' : 'K', fr)) || !g(side === 'min' ? 'I' : 'K', fr)) continue;
    const v = stricter(fjson, highs, st, fr, side); rows++;
    if (v != null && v < c0 - 1e-7 * c0) bad.push(`row ${fr} ${side}: ${v} < ${c0}`);
  }
  const enters = (i, cost) => { const s = run(fjson, highs, { ...st, ingredients: fings.map((x, k) => (k === i ? { ...x, cost } : x)) }).s; return s.E[i] > 1e-6 * 100; };
  r.s.E.forEach((e, i) => {
    if (i >= fings.length || e > 1e-9 || r.s.model.lo[i] > 0) return;
    const gen = enteringPrice(fjson, highs, st, i, guessPrice(r.s, i, st)); let x; while (!(x = gen.next()).done);
    if (x.value == null) { nevers++; if (enters(i, 0)) bad.push(`${fings[i].index}: enters at 0`); return; }
    prices++;
    const tol = Math.max(0.005, 0.005 * x.value);
    if (!enters(i, Math.max(0, x.value - tol)) || enters(i, x.value + tol)) bad.push(`${fings[i].index}: ${x.value}`);
  });
  report('broilers: costs tab re-solves', bad.length === 0, `${rows} stricter requirements, ${prices} entering prices, ${nevers} never enter; ${bad.length} wrong ${bad.slice(0, 3).join('; ')}`);
}
{ // 12: CorPele's lookup (rows 3 and 4 of its table, by colour and pigment band) becomes the yellow and red minimums
  const bad = []; let n = 0;
  for (const skin of FR.skins) {
    const st = { ...fbase, skin }, r = run(fjson, highs, st), g = (a) => Number(r.p.book.get('Formular', a));
    const col = fjson.sheets.CorPele;
    const k = Object.keys(col).find((a) => /^[A-Z]+6$/.test(a) && col[a][1] === skin + r.s.skin.band), c = k.replace('6', '');
    n++;
    if (r.s.status !== 'Optimal' || r.s.check.length || g('I100') !== col[c + '3'][1] || g('I101') !== col[c + '4'][1] || g('J100') < g('I100') - 1e-9 || g('J101') < g('I101') - 1e-9)
      bad.push(`${skin}: ${r.s.status} I100 ${g('I100')} I101 ${g('I101')}`);
  }
  report('broilers: skin colour', !bad.length, `${n} colours, minimums from the CorPele table and met${bad.length ? '; ' + bad.join(', ') : ''}`);
}
{ // 13: what users add, as the workbooks allow: empty library rows and the spare nutrient rows
  const bad = [];
  for (const [S, jj] of [[SPECIES.suinos, json], [FR, fjson]]) {
    const b = new S.Engine(jj, null).book, get = (sh, a) => b.get(sh, a), F = jj.sheets.Formular, I = jj.sheets.Ingredientes;
    const st = { species: S.id, set: S.DEFAULT_SET, calc: {}, ingredients: [], ...S.defaults(get), batch: 1000 };
    for (const [col, c] of Object.entries(S.CALCS)) st.calc[col] = Object.fromEntries(c.fields.map((f) => [f.id, get(c.sheet, f.cell)]));
    if (S.id === 'suinos') { st.energy = get('Ingredientes', 'FY1') === 1 ? 'suinos' : 'porcas'; st.maxIntake = get('Nutrientes', 'DD2'); }
    for (let r = 5; r <= 34; r++) { const index = get('Ingredientes', 'B' + r); if (index > 1) st.ingredients.push({ index, cost: get('Ingredientes', 'C' + r), min: get('Ingredientes', 'D' + r) ?? 0, max: get('Ingredientes', 'E' + r) ?? S.defMax }); }
    // the spare rows are what the workbook says: placeholder names, Solver rows, and column fr - 1 behind each
    for (const fr of S.nutSlots) {
      const m = /SUMPRODUCT\(\$E\$8:\$E\$37,\$?([A-Z]+)\$?7:/.exec(F['J' + fr][0]), c7 = F[m[1] + '7'][0];
      if (!c7.includes('Ingredientes!' + MINE.nutCol(fr) + '5')) bad.push(`${S.id} F${fr}: ${c7}`);
      if (!/^Nutri/.test(String(F['H' + fr][1]))) bad.push(`${S.id} F${fr} is not a spare row`);
      const p = new S.Engine(jj, null); if (!p.pairs().some(([lc, lr, , rc]) => lc === 'I' && rc === 'J' && lr === fr)) bad.push(`${S.id} F${fr}: no minimum in the Solver`);
      if (S.nutMax !== p.pairs().some(([lc, lr, , rc]) => lc === 'J' && rc === 'K' && lr === fr)) bad.push(`${S.id} F${fr}: maximum in the Solver differs`);
    }
    for (let i = S.free[0]; i <= S.free[1]; i++) if (I['B' + S.rowOf(i)]?.[1]) bad.push(`${S.id} row ${S.rowOf(i)} is not empty`);
    // a copy of the largest ingredient in an empty row, swapped in: the same formula
    const a = run(jj, highs, st), k = a.s.E.indexOf(Math.max(...a.s.E)), src = st.ingredients[k].index, comp = MINE.compCols(jj, S), v = {};
    for (const { col } of comp) { const x = a.p.book.get('Ingredientes', col + S.rowOf(src)); if (typeof x === 'number' && x) v[col] = x; }
    const m = { ings: [{ index: MINE.newIndex(S, get, MINE.empty()), name: 'Cópia', v }], nuts: [] };
    const b2 = run(jj, highs, { ...st, custom: m, ingredients: st.ingredients.map((x, i) => (i === k ? { ...x, index: m.ings[0].index } : x)) });
    if (Math.abs(b2.s.cost - a.s.cost) > 1e-9 * a.s.cost || b2.s.E.some((e, i) => Math.abs(e - a.s.E[i]) > 1e-7)) bad.push(`${S.id} copy: ${b2.s.cost} vs ${a.s.cost}`);
    // a new nutrient whose minimum is 5% above what the feed gives: it binds, Excel's formulas hold, the cost rises
    const n = { fr: S.nutSlots[0], name: 'Teste', unit: 'u', min: null, max: null, v: Object.fromEntries(st.ingredients.map((x) => [x.index, 1 + (x.index % 7)])) };
    const free = run(jj, highs, { ...st, custom: { ings: [], nuts: [n] } }), J0 = free.p.book.get('Formular', 'J' + n.fr);
    const c = run(jj, highs, { ...st, custom: { ings: [], nuts: [{ ...n, min: J0 * 1.05 }] } }), g = (x) => c.p.book.get('Formular', x + n.fr);
    if (c.s.status !== 'Optimal' || c.s.check.length || Math.abs(g('J') - g('I')) > 1e-7 * g('I') || c.s.cost < a.s.cost) bad.push(`${S.id} nutrient: ${c.s.status} J ${g('J')} I ${g('I')}`);
    if (S.nutMax && g('K') !== MINE.NO_MAX) bad.push(`${S.id} nutrient without a maximum: K ${g('K')}`);
    // link / file format: checked, merged once (twins reused), indexes mapped
    const mm = { ings: m.ings, nuts: [{ ...n, min: 1 }] }, u = MINE.unpack(JSON.parse(JSON.stringify(MINE.pack(mm, new Set(st.ingredients.map((x) => x.index).concat(m.ings[0].index))))));
    if (!MINE.check(u, S, comp)) bad.push(`${S.id} pack/unpack fails its check`);
    const once = MINE.merge(S, get, MINE.empty(), u), twice = once && MINE.merge(S, get, once.m, u);
    if (!twice || twice.m.ings.length !== 1 || twice.m.nuts.length !== 1) bad.push(`${S.id} merge twice: ${JSON.stringify(twice?.m.ings.length)}`);
    if (MINE.check({ ings: [{ index: 5, name: 'x', v: {} }], nuts: [] }, S, comp)) bad.push(`${S.id} check accepts a library row`);
    if (MINE.check({ ings: [], nuts: [{ fr: 8, name: 'x', unit: '', v: {} }] }, S, comp)) bad.push(`${S.id} check accepts a non-spare row`);
    if (MINE.check({ ings: [], nuts: [{ fr: S.nutSlots[0], name: 'x', unit: '', v: { 9000: 1 } }] }, S, comp)) bad.push(`${S.id} check accepts a value outside the library`);
  }
  report('added ingredients and nutrients', !bad.length, `copy in an empty row = same formula, new nutrients bind, links and files checked${bad.length ? '; ' + bad.join(', ') : ''}`);
}
process.exitCode = failed ? 1 : 0;
