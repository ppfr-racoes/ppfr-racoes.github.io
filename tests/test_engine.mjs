// Engine checks against Excel. Run: node tests/test_engine.mjs (everything) or with part numbers, e.g. ... 5 10, to run
// the slow parts (5, 10, 15) side by side in separate processes.
// 1. every formula vs the value Excel saved; 2. 24 Excel scenarios (inputs changed, Excel recalculated);
// 3. the saved Solver case; 4. energy paste; 5. every requirement set solves, judged by the workbook's own formulas;
// 6. an infeasible case is diagnosed; 7. the Costs tab's figures hold when formulating again.
// Broilers (engine/frango.json): 8. every formula; 9. the saved Solver case; 10. all 57 sets; 11. the Costs tab; 12. skin colour.
// Hens and quails (engine/poedeiras.json): 15. formulas, the saved case, all 119 sets, phytase search, yolk colour, energy, links.
// Dairy (engine/leite.json): 16. formulas, the saved case, all 38 tables, the degradable protein, costs, links, added items.
// Dairy, maximum profit: 17. Beef (engine/corte.json): 18. formulas, the saved case, all 44 tables, inputs, costs, added items.
// Beef, the BR-CORTE 2023 tables: 21. against rows of the book's own tables 17.3 to 17.16 and the figures of its chapter 11.
// Swine, the tables of the NRC, 2012: 37. every figure as printed, the total amino acids and STTD phosphorus held, the other tables untouched, labels, all solved.
// Poultry, the tables of the NRC, 2026: 38. every figure as printed, labels, sources and notes in three languages, all solved, the laying tables per day and per cent alike.
// Swine, the tables of Rostagno et al., 2024: 22. every figure of the book, the book's own sums, the misprints corrected, all 88 tables solved.
// Dogs and cats (engine/pet.json): 19. formulas, the saved case, all 41 tables, inputs, energy by animal, names, costs, links, added items.
// Horses (engine/equinos.json): 20. formulas, the saved case, all 225 tables, the forage share, names, costs, added items.
// Horses, the NRC's 2007 tables: 23. every printed figure, the misprints corrected, the calculated minerals and vitamins against other sources.
// Fish (engine/peixes.json): 24. Rabbits (engine/coelhos.json): 25. Formulas, the saved case, the corrections, all tables, names, missing data, costs, added items.
// Ostrich and exotic birds (engine/avestruz.json, exoticas.json): 26. Formulas, the saved cases, all 73 tables, names, notes, costs, added items.
// Mineral and vitamin supplements (engine/mineral.json, vitaminico.json): 27. Formulas, the saved cases, every table and inclusion, the user's own levels, names, added items.
// The Z-score feeds of tools/zscore.mjs, every animal: 29. the table's mean at 50%, the broiler workbook's own shift at other probabilities, solving, links.
// The Z-score of an ingredient the user chooses: 30. the workbook's own corn repeated from its deviations, the library's feeds, solving, links.
// Broilers, the three ways of formulating (js/zscore.js): 32. conventional unchanged, Z-score of the ingredients = the workbook's feeds, of the whole feed: margins, probability, all tables.
// The published standard deviations behind them (js/desvios.js): 35. as the tool writes them, figures as printed, means against the broilers' library.
// The other animals, the same three ways: 33. deviations, feeds, margins and probability worked out apart, tables, diagnosis, links.
// The supplements, the same three ways with coefficients of variation: 36. published ones, the user's, margins and probability worked out apart, all tables, links.
// Both: 13. what users add (js/mine.js): an ingredient in an empty row, a new nutrient, the link and file format.
// (Against Excel itself these were checked by typing the same rows into the workbooks: 62 scenarios, identical.)
import { readFileSync } from 'fs';
import { gunzipSync } from 'zlib';
import loadHighs from '../vendor/highs.mjs';
import { Book, isErr, colNum, colStr } from '../engine/xl.js';
import { PPFR } from '../engine/ppfr.js';
import { run, configure, stricter, enteringPrice, guessPrice, costOf } from '../js/run.js';
import { CALCS } from '../js/sets.js';
import * as SW2 from '../js/sets.js';
import { Frango } from '../engine/frango.js';
import { Poedeiras } from '../engine/poedeiras.js';
import { SPECIES, Z_FEEDS } from '../js/species.js';
import * as MINE from '../js/mine.js';
import { load as loadText } from '../js/i18n.js';

await Promise.all(['pt', 'en', 'es'].map(loadText));

const read = (p) => readFileSync(new URL(p, import.meta.url));
const fresh = () => JSON.parse(read('../engine/book.json'));
const json = fresh();
const same = (a, b) => {
  if (isErr(a)) return typeof b === 'string' && b.startsWith('#');
  if (typeof b === 'number' || typeof a === 'number') { const x = typeof a === 'boolean' ? +a : a ?? 0, y = b ?? 0; return typeof x === 'number' && Math.abs(x - y) <= 1e-9 * Math.max(1, Math.abs(y)); }
  if (typeof b === 'boolean') return a === b;
  return String(a ?? '') === String(b ?? '');
};
// the last rows of a library hold its Z-score feeds (tools/zscore.mjs, part 29), empty in the author's workbook
const lastFree = (S) => S.free[1] - (Z_FEEDS[S.id]?.length ?? 0), zRow = (S, a) => Z_FEEDS[S.id] && +a.replace(/\D+/, '') > S.rowOf(lastFree(S)) && +a.replace(/\D+/, '') <= S.rowOf(S.free[1]);
const num0 = (c) => Number(c?.[0]) || 0;
let failed = 0;
const only = process.argv.slice(2).map(Number), part = (n) => !only.length || only.includes(n);
const report = (name, ok, msg) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}: ${msg}`); if (!ok) failed++; };

if (part(1)) { // 1
  const book = new Book(json); let n = 0, bad = 0;
  for (const [s, cells] of Object.entries(json.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || /NOW\(\)/.test(f)) continue;
    n++; if (!same(book.get(s, a), cached)) bad++;
  }
  report('formulas', bad === 0, `${n} formulas, ${bad} mismatches`);
}
if (part(2)) { // 2
  const book = new Book(json), scen = JSON.parse(read('./fixtures/scenarios.json')), excel = JSON.parse(gunzipSync(read('./fixtures/excel_results.json.gz')));
  let n = 0, bad = 0;
  scen.forEach((s, k) => {
    book.reset(); for (const [sh, c, v] of s) book.set(sh, c, v);
    for (const [sh, cells] of Object.entries(excel[k])) for (const [a, want] of Object.entries(cells)) {
      if ((sh === 'Especif. Ração' && a === 'H1') || (sh === 'Ingredientes' && zRow(SPECIES.suinos, a))) continue;
      n++; if (!same(book.get(sh, a), want)) bad++;
    }
  });
  report('excel scenarios', bad === 0, `${scen.length} scenarios, ${n} results, ${bad} mismatches`);
}
const highs = await loadHighs();
if (part(3)) { // 3
  const p = new PPFR(fresh(), highs), s = p.solve();
  const xlE = Array.from({ length: 30 }, (_, i) => json.sheets.Formular['E' + (8 + i)][0]);
  const d = Math.max(...s.E.map((e, i) => Math.abs(e - xlE[i])));
  report('saved Solver case', s.status === 'Optimal' && s.check.length === 0 && d < 0.01,
    `cost ${s.cost.toFixed(8)} vs Excel ${json.sheets.Formular.K1[1].toFixed(8)}, max amount diff ${d.toFixed(4)} g of 6000, violations ${s.check.length}`);
}
if (part(4)) { // 4
  const p = new PPFR(fresh(), null); p.useEnergy('porcas'); let bad = 0;
  for (let r = 49; r <= 348; r++) for (const c of ['H', 'BG', 'BH']) if (!same(p.book.get('Ingredientes', c + r), json.sheets.Ingredientes[c + r]?.[0] ?? null)) bad++;
  report('energy paste (sows) = saved workbook', bad === 0, `900 cells, ${bad} mismatches`);
}
if (part(5)) { // 5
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
if (part(6)) { // 6
  const p = new PPFR(fresh(), highs);
  p.useIngredients([{ index: 56, cost: 0.5, min: 0, max: 10000 }, { index: 81, cost: 1.1, min: 0, max: 10000 }]); // corn + soybean meal only
  const s = p.solve(), d = s.status !== 'Optimal' && p.diagnose(s.model);
  report('infeasible case is diagnosed', !!d && d.rows?.length > 0, d ? `${d.rows?.length} constraints cannot be met (Formular rows ${d.rows?.slice(0, 8).join(', ')}…)` : s.status);
}
if (part(7)) { // 7: a stricter requirement never makes the minimised cost lower; each entering price is checked one search tolerance either side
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
if (part(8)) { // 8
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
if (part(9)) { // 9: the app's defaults, formulated, against the amounts and cost Excel's Solver saved in the workbook
  const r = run(fjson, highs, fbase), xl = Array.from({ length: 30 }, (_, i) => fjson.sheets.Formular['E' + (8 + i)][1]);
  const d = Math.max(...r.s.E.map((e, i) => Math.abs(e - xl[i]))), c = costOf(r, fbase), want = fjson.sheets.Formular.K1[1];
  report('broilers: saved Solver case', r.s.status === 'Optimal' && Math.abs(c - want) <= 1e-6 * want && d < 1e-5 && !r.s.check.length,
    `cost ${c.toFixed(8)} vs Excel ${want.toFixed(8)}, max amount diff ${d.toExponential(1)} %, phytase ${r.s.ftu.toFixed(2)} FTU/kg, violations ${r.s.check.length}`);
}
if (part(10)) { // 10
  let ok = 0; const bad = [];
  for (const g of FR.GROUPS) for (const set of g.cols) {
    const s = run(fjson, highs, { ...fbase, set }).s;
    if (s.status === 'Optimal' && !s.check.length) ok++; else bad.push(`${set} ${s.status} ${s.check?.length ?? ''}`);
  }
  report('broilers: all sets with the saved ingredients', !bad.length, `${ok} optimal with no violations${bad.length ? '; ' + bad.join(', ') : ''}`);
}
if (part(11)) { // 11: as 7, on the saved set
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
if (part(12)) { // 12: CorPele's lookup (rows 3 and 4 of its table, by colour and pigment band) becomes the yellow and red minimums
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
if (part(13)) { // 13: what users add, as the workbooks allow: empty library rows and the spare nutrient rows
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
    for (let i = S.free[0]; i <= lastFree(S); i++) if (I['B' + S.rowOf(i)]?.[1]) bad.push(`${S.id} row ${S.rowOf(i)} is not empty`);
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

// 14. Broilers, maximum profit (engine/lucro.js over frango.json): Guevara's growth formulas against the profit workbook's
// own cached values, the solve against a dense search of the energy, and the share-link settings.
if (part(14)) {
  const { Lucro, withProfit } = await import('../engine/lucro.js');
  const LU = SPECIES.lucro, patch = JSON.parse(read('../engine/lucro.json'));
  const lj = withProfit(JSON.parse(read('../engine/frango.json')), patch), bad = [];
  const g0 = new Lucro(lj, highs), ex = patch.example;
  g0.book.set('Formular', 'J174', ex.J174);
  // "PPFR_Frango PNL Lucro Máximo 10.xlsm", FORMULAR NÃO-LINEAR GO26, GO27, GO29 as saved (× 1000 for S3, S5)
  for (const [a, want] of [['S3', 4047.7161960840204], ['S5', 5682.109272204553], ['S7', 1.4195633649379222]]) {
    const v = g0.book.get('Formular', a); if (Math.abs(v - want) > 1e-9 * Math.abs(want)) bad.push(`${a} ${v} vs Excel ${want}`);
  }
  const lb = new Lucro(lj, null).book, lget = (sh, a) => lb.get(sh, a);
  const lst = { ...fbase, species: 'lucro', ...LU.defaults(lget) };
  // The example's prices: a real ingredient behind each, and live < carcass < cuts for the same bird, all of them profitable.
  for (const i of Object.keys(LU.examplePrices)) if (!lget('Ingredientes', 'B' + (44 + +i)) || !fbase.ingredients.some((x) => x.index === +i)) bad.push(`example price of ${i}: not in the example`);
  { const st = { ...lst, ingredients: fbase.ingredients.map((x) => ({ ...x, cost: LU.examplePrices[x.index] ?? x.cost })) }, at = (own) => [1, 2, 3].map((weight) => run(lj, highs, { ...st, profit: { ...lst.profit, ...own, weight } }).s.profit?.value), v = at({ wCarcass: 0, wParts: 0 }), c = at({});
    if (!(v[0] > 0 && v[1] > v[0] && v[2] > v[1])) bad.push(`example profits before the slaughter ${v}`); if (!(c[0] === v[0] && c[1] > 0 && c[1] < v[1] && c[2] > c[1] && c[2] < v[2])) bad.push(`example profits ${c}`);
    console.log('     example profits, live, carcass, cuts:', c.map((x) => x?.toFixed(2)).join(' '), '| without slaughter and cutting:', v.map((x) => x?.toFixed(2)).join(' ')); }
  lst.profit.price = ex.Q4 / 100; // the workbook's own from here on
  if (lst.profit.age !== ex.U2) bad.push(`defaults ${JSON.stringify(lst.profit)}`);
  for (const q of [lst.profit, { ...lst.profit, price: 12, age: 42, lot: 2, feed: 1 }]) {
    const st = { ...lst, profit: q }, { p, s } = run(lj, highs, st), pf = s.profit;
    if (s.status !== 'Optimal' || s.check.length || !pf) { bad.push(`${JSON.stringify(q)}: ${s.status} ${s.check?.length}`); continue; }
    const g = (a) => p.book.get('Formular', a), want = g('S3') * g('P4') - g('S5') * g('I7');
    if (Math.abs(pf.value - want) > 1e-6 * Math.abs(want)) bad.push(`profit ${pf.value} vs P7 formula ${want}`);
    if (Math.abs(g('J8') - g('I8')) > 1e-6 * g('I8') || Math.abs(g('I8') - pf.energy * 1000) > 1e-6) bad.push(`energy row: I8 ${g('I8')} J8 ${g('J8')} E ${pf.energy}`);
    let best = -Infinity; for (let k = 0; k <= 30; k++) best = Math.max(best, p.fullAt(2.85 + 0.015 * k).profit);
    if (best > pf.value + 0.01) bad.push(`${JSON.stringify(q)}: a grid energy earns ${best} > ${pf.value}`);
  }
  // The yields: the author's workbook's own results at 3 kg (Objetivos ROSS G11..K15, COBB G11..L15), then every published table.
  const { STRAINS, CUTS, cutsAt, weightRange } = await import('../engine/cortes.js'), KEYS = ['carcass', ...CUTS];
  const WB = { ross308ap: [[2212.881, 796.98, 421.611, 293.832, 235.977], [2231.148, 862.191, 413.565, 275.718, 234.603], [2222.0145, 829.5855, 417.588, 284.775, 235.29]],
    cobb500: [[2272.3825767687445, 776.1905620719419, 415.10140094951703, 291.4022208227313, 229.7346979375233], [2283.6543084807963, 819.241741183425, 410.76754602570304, null, 225.1850033254602], [2278.02381708843, 797.7338166140371, 413.8140355046489, 280.83047560256614, 227.48436148811967]] };
  for (const [id, lots] of Object.entries(WB)) lots.forEach((want, i) => { const g = cutsAt(id, i + 1, 3000); KEYS.forEach((k, j) => { if (want[j] != null && Math.abs(g[k] - want[j]) > 1e-6) bad.push(`${id} ${i + 1} ${k}: ${g[k]} vs workbook ${want[j]}`); }); });
  const tables = JSON.parse(read('./fixtures/rendimento-frango.json')); let nt = 0;
  for (const id of Object.keys(STRAINS).filter((k) => !STRAINS[k].like)) for (const [sex, rows] of Object.entries(tables[id])) for (const [kg, ...pct] of rows) {
    const g = cutsAt(id, { m: 1, f: 2, a: 3 }[sex], kg * 1000);
    KEYS.forEach((k, j) => { nt++; if (!(Math.abs(g[k] / kg / 10 - pct[j]) <= 0.1)) bad.push(`${id} ${sex} ${kg} kg ${k}: ${g[k] / kg / 10} vs table ${pct[j]}`); });
    if (!(g.rest > 0)) bad.push(`${id} ${sex} ${kg} kg: the cuts weigh more than the carcass`);
  }
  // Hubbard Flex, estimated: Table 5 of Nogueira et al. (2019) worked out by hand, at every weight, sex and lot; the cuts fit in the carcass.
  const HF = { carcass: 0.98841, breast: 0.91693, thigh: 1.01173, drum: 1.05447, wing: 1.01306 };
  for (const lot of [1, 2, 3]) for (const w of [1600, 2500, 4000]) { const h = cutsAt('hubbardflex', lot, w), r = cutsAt('ross308ap', lot, w);
    for (const k of KEYS) if (Math.abs(h[k] / r[k] - HF[k]) > 2e-5) bad.push(`hubbardflex ${lot} ${w} ${k}: ${h[k] / r[k]}`);
    if (!(h.rest > 0)) bad.push('hubbardflex: the cuts weigh more than the carcass'); }
  if (cutsAt('hubbardflex', 1, 1500)) bad.push('hubbardflex: no range');
  // Each basis: profit = the sum of what is sold less the feed, and no energy (within the equations' range) earns more.
  const cutP = { pCarcass: 4.2, pBreast: 9, pThigh: 5, pDrum: 4.5, pWing: 6, pRest: 0.5, wCarcass: 1.1, wParts: 1.6 };
  for (const q of [{ ...lst.profit, ...cutP, weight: 2, strain: 'cobb500', age: 42, lot: 2 }, { ...lst.profit, ...cutP, weight: 3, age: 42, lot: 3 }, { ...lst.profit, ...cutP, weight: 3, strain: 'ross708', age: 28, lot: 1 }]) {
    const st = { ...lst, profit: q }, { p, s } = run(lj, highs, st), pf = s.profit, name = `${q.strain} ${q.weight} ${q.age}`;
    if (s.status !== 'Optimal' || s.check.length) { bad.push(`${name}: ${s.status}`); continue; }
    const g = cutsAt(q.strain, q.lot, pf.weight), inc = q.weight === 2 ? g.carcass * q.pCarcass : g.breast * q.pBreast + g.thigh * q.pThigh + g.drum * q.pDrum + g.wing * q.pWing + g.rest * q.pRest;
    const work = g.carcass * (q.weight === 2 ? 1.1 : 1.6); if (Math.abs(pf.work.total - work) > 1e-9 * work) bad.push(`${name}: slaughter ${pf.work.total} vs ${work}`);
    if (Math.abs(pf.value - (inc - work - pf.feedTotal)) > 1e-6 * Math.abs(pf.value) || Math.abs(pf.income - inc) > 1e-6 * inc) bad.push(`${name}: profit ${pf.value} vs ${inc} - ${work} - ${pf.feedTotal}`);
    const [lo, hi] = p.yieldRange(2.85, 3.3).energies ?? []; let best = -Infinity;
    for (let k = 0; k <= 15; k++) best = Math.max(best, p.fullAt(lo + ((hi - lo) * k) / 15).profit);
    if (best > pf.value + 0.01) bad.push(`${name}: a grid energy earns ${best} > ${pf.value}`);
  }
  // Too light for the equations: said so, not formulated; the live price still works. At the edge, only the energies in range count.
  const young = run(lj, highs, { ...lst, profit: { ...lst.profit, weight: 3, age: 14 } }).s;
  if (young.status !== 'Weight' || !(young.weights[0] < 1600)) bad.push(`14 days: ${young.status}`);
  const edge = Array.from({ length: 50 }, (_, i) => i + 7).map((age) => { const p = new Lucro(lj, null); p.useProfit({ ...lst.profit, weight: 3, age }); return [age, p.yieldRange(2.85, 3.3)]; }).find(([, y]) => y.energies && (y.energies[0] > 2.85 || y.energies[1] < 3.3));
  if (edge) {
    const { s } = run(lj, highs, { ...lst, profit: { ...lst.profit, weight: 3, age: edge[0] } }), pf = s.profit, [a, b] = weightRange('ross308ap', lst.profit.lot);
    if (s.status !== 'Optimal' || !pf.cut || pf.weight < a * 1000 - 1e-3 || pf.weight > b * 1000 + 1e-3) bad.push(`edge at ${edge[0]} days: ${s.status} ${pf?.weight}`);
  } else bad.push('no age at the edge of the range');
  // Settings kept before the cuts existed: the carcass had the one price.
  const old = LU.upgrade({ profit: { price: 5, age: 42, lot: 1, feed: 2, weight: 2, energy: null } }).profit;
  if (old.pCarcass !== 5 || old.strain !== 'ross308ap' || !LU.decode({ ...LU.encode({ ...lst, profit: old }), l: { price: 5, age: 42, lot: 1, feed: 2, weight: 2, energy: null } })) bad.push('old settings');
  // Kept or linked before the slaughter cost existed: none where it counts, so nothing changes; the live bird has none in any case.
  if (old.wCarcass !== 0 || old.wParts !== 0 || LU.upgrade({ profit: { price: 5, age: 42, lot: 1, feed: 2, weight: 1, energy: null } }).profit.wParts !== lst.profit.wParts) bad.push('old settings, slaughter');
  const d = { s: 'L', ...LU.encode(lst) };
  if (JSON.stringify(LU.decode(JSON.parse(JSON.stringify(d))).profit) !== JSON.stringify(lst.profit)) bad.push('link round trip');
  if (LU.decode({ ...d, l: { ...lst.profit, weight: 4 } }) || LU.decode({ ...d, l: { ...lst.profit, strain: 'toString' } }) || LU.decode({ ...d, l: { ...lst.profit, pWing: -1 } }) || LU.decode({ ...d, l: { ...lst.profit, energy: 2000 } })) bad.push('link accepts a bad profit setting');
  report('maximum profit', !bad.length, `growth formulas = Excel, profit = P7, no grid energy beats the optimum, ${nt} published yields within 0.1 point, live/carcass/cuts, links checked${bad.length ? '; ' + bad.join(', ') : ''}`);
}
// 15. Laying hens and quails (engine/poedeiras.json, PPFRPoedeirasgramas2024.xlsm).
if (part(15)) {
  const pj = JSON.parse(read('../engine/poedeiras.json')), PO = SPECIES.poedeiras, bad = [];
  const book = new Book(pj); let n = 0, nb = 0, refs = 0;
  for (const [s, cells] of Object.entries(pj.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || f.length < 2 || /NOW\(\)/.test(f)) continue;
    // Nutrientes K9 has #REF! in the workbook: it and the cells that read it are errors in Excel too
    let v; try { v = book.get(s, a); } catch { refs++; if (!String(cached).startsWith('#')) nb++; continue; }
    n++; if (!same(v, cached)) nb++;
  }
  report('hens: formulas', nb === 0, `${n} formulas, ${nb} mismatches (${refs} that read the workbook's #REF!, errors in Excel too)`);
  const pb = new Poedeiras(pj, null).book, pget = (s, a) => pb.get(s, a), pings = [];
  for (let r = 5; r <= 34; r++) { const index = pget('Ingredientes', 'B' + r); if (index > 1) pings.push({ index, cost: pget('Ingredientes', 'C' + r), min: pget('Ingredientes', 'D' + r) ?? 0, max: pget('Ingredientes', 'E' + r) ?? 1000 }); }
  const pbase = { species: 'poedeiras', set: PO.DEFAULT_SET, calc: {}, ingredients: pings, ...PO.defaults(pget), batch: 500 };
  // The saved case: Excel's own solution meets every constraint (judged by the workbook), and the app's is as cheap or cheaper
  // and meets them too. (Excel's GRG stopped at corn 74 g with sorghum, cheaper per kg, at 0.3 g: not the least cost.)
  const xl = new Poedeiras(pj, null), xlCost = pj.sheets.Formular.K1[1], r0 = run(pj, highs, pbase), c0 = r0.s.cost;
  if (xl.check().length) bad.push('Excel saved solution violates ' + xl.check()[0]);
  if (r0.s.status !== 'Optimal' || r0.s.check.length || c0 > xlCost * (1 + 1e-9)) bad.push(`saved case ${r0.s.status} ${c0} vs Excel ${xlCost}`);
  report('hens: saved Solver case', !bad.length, `cost ${c0.toFixed(8)} per bird/day vs Excel ${xlCost.toFixed(8)} (${((c0 / xlCost - 1) * 100).toFixed(2)}%), both meet every constraint, phytase ${r0.s.ftu.toFixed(1)} FTU/kg${bad.length ? '; ' + bad.join(', ') : ''}`);
  // Every set with both energies: optimal ones meet every constraint; only the European quail sets fail with the saved list
  // (no L-isoleucine, quail premixes at 0 g), and they solve once those are there. Each group's basis matches row 5.
  const b2 = [], infeas = new Set(); let ok = 0;
  for (const g of PO.GROUPS) for (const col of g.cols) {
    if ((pget('Nutrientes', col + 5) === 'kcal or g/bird/day') !== g.id.endsWith('_d')) b2.push(`${col}: basis`);
    for (const energy of ['galinhas', 'aves']) {
      const { s } = run(pj, highs, { ...pbase, set: col, energy, maxIntake: PO.intakeOf(pj, col) });
      if (s.status !== 'Optimal') infeas.add(col); else if (s.check.length) b2.push(`${col} ${energy}: ${s.check[0]}`); else ok++;
    }
  }
  const eu = ['CO', 'CQ', 'CR', 'CS', 'CT'], fixed = pings.map((x) => (x.max === 0 ? { ...x, max: 1000 } : x)).concat([{ index: 273, cost: 20, min: 0, max: 1000 }]);
  if ([...infeas].join() !== eu.join()) b2.push('infeasible: ' + [...infeas].join());
  for (const col of eu) { const { s } = run(pj, highs, { ...pbase, set: col, ingredients: fixed, maxIntake: PO.intakeOf(pj, col) }); if (s.status !== 'Optimal' || s.check.length) b2.push(`${col} with isoleucine: ${s.status}`); }
  report('hens: all 119 sets x 2 energies', !b2.length, `${ok} optimal with no violations; ${eu.join(', ')} need L-isoleucine and the quail premixes, and solve with them${b2.length ? '; ' + b2.slice(0, 5).join(', ') : ''}`);
  // The phytase level: no level on a dense grid gives a cheaper feed than the one found. Yolk colour: the minimum is met
  // (the workbook's own CorGema!G85), and a higher minimum never costs less.
  const b3 = [];
  for (const set of ['BC', 'M', 'CK', 'BF']) {
    const st = { ...pbase, set, maxIntake: PO.intakeOf(pj, set) }, { p, s } = run(pj, highs, st), max = p.parts().phy.max;
    for (let k = 0; k <= 60; k++) { const x = p.doseLP((max * k) / 60); if (x.cost < s.model.cost.reduce((a, c, i) => a + c * s.E[i], 0) - 1e-9 * Math.abs(x.cost)) b3.push(`${set}: phytase ${x.t} cheaper`); }
  }
  let prev = 0;
  for (const yolk of [0, 6, 10, 14]) {
    const { p, s } = run(pj, highs, { ...pbase, yolk }), J94 = Number(p.book.get('Formular', 'J94'));
    if (s.status !== 'Optimal' || s.check.length || J94 < yolk - 1e-7) b3.push(`yolk ${yolk}: ${s.status} J94 ${J94}`);
    if (s.cost < prev - 1e-12) b3.push(`yolk ${yolk} costs less`); prev = s.cost;
  }
  // EMGalinhas reproduces the saved H column; a share link carries the settings and refuses bad ones.
  const e = new Poedeiras(pj, null); e.useEnergy('galinhas');
  for (let r = 47; r <= 155; r++) if (!same(e.book.get('Ingredientes', 'H' + r), pj.sheets.Ingredientes['H' + r]?.[1])) { b3.push('energy paste row ' + r); break; }
  const d = { s: 'BC', ...PO.encode(pbase) }, back = PO.decode(JSON.parse(JSON.stringify(d)));
  // yolk colour only on the laying hen tables: pullets, breeders, quails and cockerels ignore it
  for (const set of ['M', 'BU', 'CG', 'CU']) { const { p } = run(pj, highs, { ...pbase, set, yolk: 10 }); if (Number(p.book.get('Formular', 'I94')) !== 0 || PO.hasYolk(set)) b3.push(`yolk on ${set}`); }
  if (!['AC', 'AU', 'BC', 'BL'].every(PO.hasYolk)) b3.push('yolk missing on a laying hen table');
  if (!back || back.maxIntake !== pbase.maxIntake || back.yolk !== pbase.yolk || back.energy !== pbase.energy) b3.push('link round trip');
  if (PO.decode({ ...d, k: 15 }) || PO.decode({ ...d, p: 7000 }) || PO.decode({ ...d, x: -1 })) b3.push('link accepts a bad setting');
  report('hens: phytase, yolk colour, energy, links', !b3.length, `no phytase level on a 61-point grid is cheaper; yolk 0–14 met, cost rises with it; EMGalinhas = saved; links checked${b3.length ? '; ' + b3.slice(0, 5).join(', ') : ''}`);
}
// 16. Dairy cattle, least cost (engine/leite.json, the v2.0 dairy workbook of July 2012).
if (part(16)) {
  const { Leite } = await import('../engine/leite.js'), LE = SPECIES.leite, lj = JSON.parse(read('../engine/leite.json')), F = 'Formular';
  const book = new Book(lj); let n = 0, nb = 0;
  for (const [s, cells] of Object.entries(lj.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || /NOW\(\)/.test(f)) continue;
    const v = book.get(s, a);
    n++; if (!same(v, cached) && String(v).replace(/(\d)\.(\d)/g, '$1,$2') !== cached) nb++; // Excel joined text with decimal commas
  }
  report('dairy: formulas', nb === 0, `${n} formulas, ${nb} mismatches`);
  const get = (s, a) => book.get(s, a), saved = [], ings = [];
  for (let r = 5; r <= 34; r++) {
    const i = get('Ingredientes', 'B' + r); if (!(i > 1)) continue;
    const x = { cost: get('Ingredientes', 'C' + r), min: get('Ingredientes', 'D' + r) ?? 0, max: get('Ingredientes', 'E' + r) ?? 100 };
    saved.push({ index: i, ...x }); ings.push({ index: LE.listIndex(r, i), ...x });
  }
  const base = { species: 'leite', set: 'R', calc: {}, ingredients: saved, ...LE.defaults(get), batch: 450 };
  // The table R pasted by the app is what the workbook holds in C:D, and the saved Solver answer is found again.
  const { p, s } = run(lj, highs, base), diff = Math.max(...s.E.map((e, i) => Math.abs(e - (get(F, 'E' + (8 + i)) || 0))));
  let paste = 0; for (let r = 2; r <= 40; r++) for (const c of ['C', 'D']) if (!same(p.book.get('Nutrientes', c + r), get('Nutrientes', c + r))) paste++;
  report('dairy: saved Solver case', !paste && !s.check.length && Math.abs(s.cost / get(F, 'K1') - 1) < 1e-9 && diff < 1e-6, `cost ${s.cost} vs Excel ${get(F, 'K1')}, max amount diff ${diff.toExponential(1)} kg, ${paste} table cells differ`);
  // Every table, with the workbook's list and with the ingredients its menus show: optimal, or shown to have no diet.
  const bad = [], none = []; let opt = 0;
  for (const list of [saved, ings]) for (const set of LE.GROUPS.flatMap((g) => g.cols)) {
    const st = { ...base, set, ingredients: list, maxIntake: LE.intakeOf(lj, set) }, r = run(lj, highs, st);
    if (r.s.status === 'Optimal') { opt++; if (r.s.check.length) bad.push(`${set}: ${r.s.check[0]}`); } else { none.push(set); if (!r.p.diagnose(r.s.model).rows?.length) bad.push(`${set}: no diagnosis`); }
  }
  report('dairy: all 38 tables x 2 lists', !bad.length && none.every((x) => x === 'AW'), `${opt} optimal with no violations; no diet: ${none.join(', ') || 'none'}${bad.length ? '; ' + bad.slice(0, 4).join(', ') : ''}`);
  // The degradable protein row. Random prices and extra feeds in every table, and six cases with a higher minimum: the workbook's
  // own J11 meets it, and wherever it binds no diet on a grid of the three intakes behind it, each solved exactly, is cheaper.
  const b2 = [], how = {}; let seed = 7, bind = 0;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648), lib = LE.lib(get).filter((i) => i <= 193), cases = [];
  for (let t = 0; t < 4; t++) for (const set of LE.GROUPS.flatMap((g) => g.cols)) {
    const list = ings.map((x) => ({ ...x, cost: x.cost * (0.7 + 0.6 * rnd()) }));
    for (let k = 0; k < 4; k++) { const index = lib[Math.floor(rnd() * lib.length)]; if (list.length < 30 && !list.some((x) => x.index === index)) list.push({ index, cost: 0.05 + rnd() * 1.2, min: 0, max: 100 }); }
    cases.push([set, null, list]);
  }
  for (const [set, need] of [['R', 1.95], ['R', 2.1], ['R', 2.3], ['AF', 3.4], ['H', 1.6], ['BA', 2.0]]) cases.push([set, need, ings]);
  for (const [set, need, list] of cases) {
    const q = new Leite(lj, highs); LE.configure(q, { ...base, set, ingredients: list, maxIntake: LE.intakeOf(lj, set) }); if (need) q.set('Nutrientes', 'C10', need);
    const x = q.solve(), h = x.how ?? x.status; how[h] = (how[h] ?? 0) + 1;
    if (x.check?.length) b2.push(`${set} ${need ?? ''}: ${x.check}`);
    if (h === 'free' || (h !== 'Optimal' && !x.how && !need)) continue;
    bind++; const g = q.search(q.parts(), 9, 1)?.cost ?? Infinity, c = x.how ? x.cost : Infinity;
    if (g < c - 1e-6 * c) b2.push(`${set} ${need ?? ''} ${h}: ${c} vs grid ${g}`);
  }
  report('dairy: degradable protein', !b2.length, `${cases.length} cases (${JSON.stringify(how)}), ${bind} binding, none beaten by a 10 x 10 x 10 grid${b2.length ? '; ' + b2.join(', ') : ''}`);
  // Costs, link, labels, what users add.
  const b3 = [], st = { ...base, ingredients: ings }, r0 = run(lj, highs, st), c0 = costOf(r0, st);
  for (const [fr, side] of [[9, 'min'], [10, 'min'], [14, 'min'], [26, 'min'], [16, 'max'], [18, 'max'], [8, 'max']]) { const v = stricter(lj, highs, st, fr, side); if (v == null || v < c0 - 1e-9) b3.push(`stricter ${fr} ${side} ${v}`); }
  const k = st.ingredients.findIndex((x, i) => r0.s.E[i] < 1e-9 && x.cost > 0), gen = enteringPrice(lj, highs, st, k, guessPrice(r0.s, k, st)); let step; do step = gen.next(); while (!step.done);
  if (step.value != null) { const at = (c) => run(lj, highs, { ...st, ingredients: st.ingredients.map((x, i) => (i === k ? { ...x, cost: c } : x)) }).s.E[k] > 1e-8; if (at(step.value * 1.02 + 0.01) || !at(step.value * 0.98 - 0.01)) b3.push(`entering price ${step.value}`); }
  if (JSON.stringify(LE.decode(JSON.parse(JSON.stringify(LE.encode(st))))) !== JSON.stringify({ maxIntake: st.maxIntake, risk: { mode: 'none', p: 75 }, prob: st.prob }) || LE.decode({ x: 500 })) b3.push('link');
  const { tr } = await import('../js/i18n.js');
  for (const l of ['pt', 'en', 'es']) { const seen = new Set(LE.GROUPS.flatMap((g) => g.cols).map((c) => LE.setLabel(c, (a) => book.get('Nutrientes', a), tr(l, 'leite'), 'pt-BR'))); if (seen.size !== 38 || [...seen].some((x) => /undefined|NaN|\{v\}/.test(x))) b3.push(`labels ${l}: ${seen.size}`); }
  const cols = MINE.compCols(lj, LE), v = Object.fromEntries(cols.map(({ col }) => [col, get('Ingredientes', col + LE.rowOf(ings[2].index))]).filter(([, y]) => typeof y === 'number'));
  const own = { ings: [{ index: 200, name: 'Minha silagem', v }], nuts: [{ fr: 41, name: 'Teste', unit: 'g', min: 50, max: null, v: { 200: 3 } }] };
  if (!MINE.check(own, LE, cols)) b3.push('added items refused');
  const a = run(lj, highs, { ...st, ingredients: ings.map((x, i) => (i === 2 ? { ...x, index: 200 } : x)), custom: { ings: own.ings, nuts: [] } });
  if (Math.abs(a.s.cost - r0.s.cost) > 0.01) b3.push(`copied ingredient: ${a.s.cost} vs ${r0.s.cost}`);
  const w = run(lj, highs, { ...st, ingredients: ings.map((x, i) => (i === 2 ? { ...x, index: 200 } : x)), custom: own });
  if (w.s.status !== 'Optimal' || w.p.book.get(F, 'J41') < 50 - 1e-6) b3.push(`added nutrient: ${w.s.status} ${w.p.book.get(F, 'J41')}`);
  const L0 = LE.lib(get); // every feed has its own name in the three languages; meals and fats of animal origin are out
  for (const l of ['pt', 'en', 'es']) { const all = L0.map((i) => LE.ingName(get, i, l)); if (all.some((x) => !x) || new Set(all).size !== all.length) b3.push(`feed names ${l}: ${all.filter((x, i) => !x || all.indexOf(x) !== i)}`); }
  const wb = (i) => get('Ingredientes', 'B' + (45 + i)); if (L0.length !== 176 || L0.some((i) => /BLOOD|FEATHER|FISH|MEAT|tallow|hydrogenated|Peixe/i.test(wb(i)))) b3.push(`feeds: ${L0.length}`);
  for (const i of L0) if (i <= 122 && (LE.ingName(get, i, 'pt') === wb(i) || LE.ingName(get, i, 'es') === wb(i)) || (i > 122 && i !== 177 && LE.ingName(get, i, 'en') === wb(i))) b3.push(`not translated: ${wb(i)}`);
  report('dairy: costs, link, labels, added items', !b3.length, `menus' list costs ${c0.toFixed(4)} per cow per day${b3.length ? '; ' + b3.join(', ') : ''}`);
}
// 17. Dairy cattle, maximum profit (engine/leitelucro.json, the v1.1 workbook of July 2012).
if (part(17)) {
  const { LeiteLucro } = await import('../engine/leitelucro.js'), LL = SPECIES.leitelucro, lj = JSON.parse(read('../engine/leitelucro.json')), F = 'Formular';
  const book = new Book(lj), get = (s, a) => book.get(s, a); let n = 0, nb = 0;
  for (const [s, cells] of Object.entries(lj.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || /NOW\(\)/.test(f)) continue;
    const v = book.get(s, a);
    n++; if (!same(v, cached) && String(v).replace(/(\d)\.(\d)/g, '$1,$2') !== cached) nb++;
  }
  report('dairy profit: formulas', nb === 0, `${n} formulas, ${nb} mismatches`);
  const ings = [];
  for (let r = 5; r <= 29; r++) { const i = get('Ingredientes', 'B' + r); if (LL.isFeed(i)) ings.push({ index: i, cost: get('Ingredientes', 'C' + r), min: get('Ingredientes', 'D' + r) ?? 0, max: get('Ingredientes', 'E' + r) ?? 100 }); }
  const base = { species: 'leitelucro', set: 'AH', calc: {}, ingredients: ings, ...LL.defaults(get), profit: { price: get('Ingredientes', 'A44') / 100, milk: get('Nutrientes', 'C3') }, batch: 130 };
  const { p, s } = run(lj, highs, base), diff = Math.max(...s.E.map((e, i) => Math.abs(e - (get(F, 'E' + (8 + i)) || 0))));
  let paste = 0; for (let r = 2; r <= 38; r++) for (const c of ['C', 'D']) if (!same(p.book.get('Nutrientes', c + r), get('Nutrientes', c + r))) paste++;
  report('dairy profit: saved Solver case', !paste && !s.check.length && Math.abs(s.profit.value / get(F, 'K1') - 1) < 1e-9 && diff < 1e-6 && Math.abs(s.profit.milk - get(F, 'E33')) < 1e-6,
    `profit ${s.profit.value} vs Excel ${get(F, 'K1')}, milk ${s.profit.milk.toFixed(4)} kg, max amount diff ${diff.toExponential(1)} kg, ${paste} table cells differ`);
  // Random prices, feeds and milk limits in every table: feasible for the workbook's own formulas, and no milk yield on the curve earns more.
  const bad = []; let seed = 5, opt = 0; const none = [];
  const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648), lib = LL.lib(get);
  for (let t = 0; t < 6; t++) for (const set of LL.GROUPS.flatMap((g) => g.cols)) {
    const list = ings.map((x) => ({ ...x, cost: x.cost * (0.7 + 0.6 * rnd()) })), index = lib[Math.floor(rnd() * lib.length)];
    if (t && !list.some((x) => x.index === index)) list.push({ index, cost: 0.05 + rnd(), min: 0, max: 100 });
    const st = { ...base, set, ingredients: list, maxIntake: LL.intakeOf(lj, set), profit: t ? { price: 0.1 + 0.9 * rnd(), milk: Math.round(60 * rnd()) } : { price: 0.7, milk: LL.milkOf(lj, set) } }, r = run(lj, highs, st);
    if (r.s.status !== 'Optimal') { none.push(set); if (!r.p.diagnose(r.s.model).rows?.length) bad.push(`${set}: no diagnosis`); continue; }
    opt++; const q = r.s.profit;
    if (r.s.check.length) bad.push(`${set}: ${r.s.check[0]}`);
    if (Math.max(...q.curve.map((c) => c.profit), -Infinity) > q.value + 1e-6) bad.push(`${set}: the curve beats the answer`);
    if (Math.abs(q.income - r.p.book.get(F, 'L4') - q.value) > 1e-6 || q.milk > st.profit.milk + 1e-6) bad.push(`${set}: sums`);
    for (const fr of LL.nutList) { const [I, J, K] = LL.shown((a, b) => r.p.book.get(a, b), fr); if (I > J + 1e-5 * Math.max(1, I) || J > K + 1e-5 * Math.max(1, K)) bad.push(`${set}: shown row ${fr}`); }
  }
  report('dairy profit: 19 tables x 6', !bad.length, `${opt} optimal with no violations, no curve point earns more; no diet: ${none.join(', ') || 'none'}${bad.length ? '; ' + bad.slice(0, 4).join(', ') : ''}`);
  // Link, labels, names, what users add.
  const b3 = [], { tr } = await import('../js/i18n.js');
  if (JSON.stringify(LL.decode(JSON.parse(JSON.stringify(LL.encode(base))))) !== JSON.stringify({ maxIntake: base.maxIntake, profit: base.profit, risk: { mode: 'none', p: 75 }, prob: base.prob }) || LL.decode({ x: 20, l: { price: 1, milk: 99 } })) b3.push('link');
  for (const l of ['pt', 'en', 'es']) {
    const seen = new Set(LL.GROUPS.flatMap((g) => g.cols).map((c) => LL.setLabel(c, (a) => get('Nutrientes', a), tr(l, 'leitelucro'), 'pt-BR'))), names = lib.map((i) => LL.ingName(get, i, l));
    if (seen.size !== 19 || [...seen].some((x) => /undefined|NaN|\{v\}/.test(x))) b3.push(`labels ${l}`);
    if (names.some((x) => !x) || new Set(names).size !== lib.length) b3.push(`names ${l}`);
  }
  if (lib.length !== 63 || lib.some((i) => /Peixe/.test(get('Ingredientes', 'B' + (58 + i))))) b3.push(`feeds ${lib.length}`);
  const plainName = (x) => String(x ?? '').replace(/\s+/g, ' ').trim(), other = JSON.parse(read('../engine/leite.json')).sheets.Ingredientes; // the names come from the other workbook's rows
  for (const i of lib) if (i !== 62 && i <= lastFree(LL) && plainName(other['B' + (45 + i + 125)]?.[0]) !== plainName(get('Ingredientes', 'B' + (58 + i)))) b3.push(`library row ${i}`);
  const cols = MINE.compCols(lj, LL), src = ings.findIndex((x) => x.index === 23), v = Object.fromEntries(cols.map(({ col }) => [col, get('Ingredientes', col + LL.rowOf(23))]).filter(([, y]) => typeof y === 'number'));
  const own = { ings: [{ index: 69, name: 'Meu milho', v }], nuts: [{ fr: 35, name: 'Teste', unit: 'g', min: 50, max: null, v: { 1: 1, 69: 3 } }] }, swap = ings.map((x, i) => (i === src ? { ...x, index: 69 } : x));
  if (!MINE.check(own, LL, cols)) b3.push('added items refused');
  const a = run(lj, highs, { ...base, ingredients: swap, custom: { ings: own.ings, nuts: [] } }), w = run(lj, highs, { ...base, ingredients: swap, custom: own });
  if (Math.abs(a.s.profit?.value - s.profit.value) > 0.01) b3.push(`copied feed: ${a.s.profit?.value}`);
  if (w.s.status !== 'Optimal' || w.p.book.get(F, 'J35') < 50 - 1e-6) b3.push(`added nutrient: ${w.s.status} ${w.p.book.get(F, 'J35')}`);
  report('dairy profit: link, labels, names, added items', !b3.length, `${lib.length} feeds, ${cols.length} composition columns${b3.length ? '; ' + b3.join(', ') : ''}`);
}
// 18. Beef cattle, least cost (engine/corte.json, the v2.1 beef workbook of 2021).
if (part(18)) {
  const { Corte, MILK } = await import('../engine/corte.js'), CO = SPECIES.corte, cj = JSON.parse(read('../engine/corte.json')), F = 'Formular', { tr } = await import('../js/i18n.js');
  const book = new Book(cj), get = (s, a) => book.get(s, a); let n = 0, nb = 0;
  for (const [s, cells] of Object.entries(cj.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || /NOW\(\)/.test(f)) continue;
    const v = get(s, a); n++; if (!same(v, cached) && String(v).replace(/(\d)\.(\d)/g, '$1,$2') !== cached) nb++; // text joined with decimal commas
  }
  report('beef: formulas', nb === 0, `${n} formulas, ${nb} mismatches`);
  const ings = [], sets = CO.GROUPS.flatMap((g) => g.cols);
  for (let r = 5; r <= 29; r++) { const i = get('Ingredientes', 'B' + r); if (CO.isFeed(i)) ings.push({ index: i, cost: get('Ingredientes', 'C' + r), min: get('Ingredientes', 'D' + r) ?? 0, max: get('Ingredientes', 'E' + r) ?? 100 }); }
  const calc = Object.fromEntries(Object.entries(CO.CALCS).map(([c, q]) => [c, Object.fromEntries(q.fields.map((f) => [f.id, get(q.sheet, f.cell)]))]));
  const base = { species: 'corte', set: 'AF', calc, ingredients: ings, ...CO.defaults(get), batch: 1200 }, milk = { index: MILK, cost: 0, min: 0, max: 100 }, selenite = { index: CO.extra.index, cost: CO.extra.cost, min: 0, max: 100 };
  if (get('Ingredientes', 'B' + CO.rowOf(CO.extra.index)).trim() !== 'Selenito Na (Se)' || !CO.lib(get).includes(CO.extra.index)) report('beef: selenium source', false, 'not in the library');
  const { p, s } = run(cj, highs, base), diff = Math.max(...ings.map((x, i) => Math.abs(s.E[i] - (get(F, 'E' + (8 + i)) || 0))));
  const pq = new Corte(cj, null); pq.useRequirementColumn('AF');
  let paste = 0; for (let r = 2; r <= 46; r++) for (const c of ['C', 'D']) if (!same(pq.book.get('Nutrientes', c + r), get('Nutrientes', c + r))) paste++;
  report('beef: saved Solver case', !paste && !s.check.length && s.how === 'proved' && Math.abs(s.cost / get(F, 'K1') - 1) < 1e-7 && diff < 1e-5, `cost ${s.cost} vs Excel ${get(F, 'K1')}, max amount diff ${diff.toExponential(1)} kg, ${paste} table cells differ`);
  // Every table with random weights, gains, prices and extra feeds: no violation, and no diet on a grid of TDN x concentrate
  // share, each solved exactly (both held fixed, so the limits are plain numbers), is cheaper than the answer.
  let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648), lib = CO.lib(get).filter((i) => i !== MILK), bad = [], how = {}; let most = 0, slices = 0;
  for (let t = 0; t < 7; t++) for (const set of sets) {
    const st = structuredClone({ ...base, set });
    if (t) {
      for (const f of CO.CALCS[set]?.fields ?? []) st.calc[set][f.id] = f.options ? f.options[Math.floor(rnd() * f.options.length)][0] : Math.round(f.min + rnd() * (f.id === 'bGain' ? Math.min(1500, f.max - f.min) : f.max - f.min));
      for (const x of st.ingredients) x.cost *= 0.6 + 0.8 * rnd();
      for (let k = 0; k < 4 && st.ingredients.length < 23; k++) { const index = lib[Math.floor(rnd() * lib.length)]; if (!st.ingredients.some((x) => x.index === index)) st.ingredients.push({ index, cost: 0.05 + rnd() * 2, min: 0, max: 100 }); }
    }
    if (CO.milkSet.includes(set)) st.ingredients.push(milk);
    if (CO.notInExcel(set)) st.ingredients.push(selenite); // the 2023 selenium does not fit under the 2023 copper maximum with the example's mineral mixes alone
    const r = run(cj, highs, st), w = `${set}#${t}`, h = r.s.how ?? r.s.status; how[h] = (how[h] ?? 0) + 1; most = Math.max(most, r.s.nodes ?? 0);
    if (r.s.check?.length) bad.push(`${w}: ${r.s.check[0]}`);
    if (h === 'best found' || (!t && h !== 'proved')) bad.push(`${w}: ${h}`);
    if (h === 'Infeasible' && !r.p.diagnose(r.s.model).rows?.length) bad.push(`${w}: no diagnosis`);
    if (t > 2) continue;
    const q = new Corte(cj, highs); CO.configure(q, st); const P = q.parts(), T1 = h === 'proved' ? r.p.num(F, 'J9') : P.need;
    for (let i = 0; i <= 12; i++) for (let j = 0; j <= 10; j++) {
      const T = P.need * 0.98 + (Math.max(T1, P.need) * 1.5 - P.need * 0.98) * (i / 12), nc = j / 10, m = q.tangent(P, T, nc); slices++;
      for (const sense of ['>=', '<=']) m.cons.push({ r: 0, sense, coef: P.y, rhs: T }, { r: 0, sense, coef: P.c.map((x, k) => x - nc * P.z[k]), rhs: 0 });
      const x = q.lp(m); if (x.ok && x.cost < (r.s.cost ?? Infinity) - 1e-6) bad.push(`${w}: ${r.s.cost} beaten by ${x.cost}`);
    }
  }
  report('beef: all 44 tables, random cases', !bad.length, `${JSON.stringify(how)}, up to ${most} nodes; none beaten by ${slices} diets with TDN and concentrate held${bad.length ? '; ' + bad.slice(0, 5).join(', ') : ''}`);
  // Each input moves its table; the milk enters the calves' diet only.
  const b3 = [], L = (l) => tr(l, 'corte');
  for (const set of sets) for (const f of CO.CALCS[set]?.fields ?? []) {
    const need = (v) => { const q = new Corte(cj, highs); CO.configure(q, { ...base, set, ingredients: [...ings, milk], calc: { ...calc, [set]: { ...calc[set], [f.id]: v } } }); return [...Array.from({ length: 40 }, (_, i) => q.num(F, 'I' + (8 + i))), q.num('Ingredientes', 'E29')].join(); };
    if (need(f.options?.[0][0] ?? f.min) === need(f.options?.at(-1)[0] ?? f.max)) b3.push(`${set}: ${f.id} changes nothing`);
  }
  for (const set of ['Z', 'FC', 'H']) { const r = run(cj, highs, { ...base, set, ingredients: [...ings, milk] }), e = r.s.E[ings.length], top = r.p.num('Ingredientes', 'E41'); if (r.p.num(F, 'BK' + (7 + ings.length)) !== 0) b3.push('milk counted as concentrate'); if (set !== 'H' ? !(e > 0 && e <= top + 1e-6) : e !== 0) b3.push(`milk ${set}: ${e} of ${top}`); }
  // Costs, labels, names, what users add.
  const c0 = costOf({ p, s }, base);
  for (const [fr, side] of [[9, 'min'], [10, 'min'], [11, 'min'], [12, 'min'], [17, 'min'], [22, 'min'], [8, 'max'], [30, 'max']]) { const v = stricter(cj, highs, base, fr, side); if (v == null || v < c0 - 1e-9) b3.push(`stricter ${fr} ${side} ${v}`); }
  const k = ings.findIndex((x, i) => s.E[i] < 1e-9 && x.cost > 0 && x.max > 0), gen = enteringPrice(cj, highs, base, k, guessPrice(s, k, base)); let step; do step = gen.next(); while (!step.done);
  if (step.value != null) { const at = (c) => run(cj, highs, { ...base, ingredients: ings.map((x, i) => (i === k ? { ...x, cost: c } : x)) }).s.E[k] > 1e-7; if (at(step.value * 1.02 + 0.01) || !at(step.value * 0.98 - 0.01)) b3.push(`entering price ${step.value}`); }
  const all = CO.lib(get), wb = (i) => get('Ingredientes', 'B' + CO.rowOf(i));
  for (const l of ['pt', 'en', 'es']) {
    const labels = CO.GROUPS.flatMap((g) => g.cols.map((c) => `${L(l).g[g.id]} ${CO.setLabel(c, null, L(l))}`)), names = all.map((i) => CO.ingName(get, i, l)), nuts = Array.from({ length: 40 }, (_, i) => CO.nutName(get, 8 + i, l));
    if (new Set(labels).size !== 44 || labels.some((x) => /undefined/.test(x))) b3.push(`labels ${l}`);
    if (names.some((x) => !x) || new Set(names).size !== names.length) b3.push(`feed names ${l}: ${names.filter((x, i) => !x || names.indexOf(x) !== i)}`);
    if (new Set(nuts).size !== 40 || nuts.includes(undefined)) b3.push(`nutrient names ${l}`);
    if (!L(l).note23 || !L(l).note23cow || !L(l).note16 || !L(l).note16cow || CO.GROUPS.some((g) => g.cols.some((c) => (CO.CALCS[c]?.fields ?? []).some((f) => !L(l)[f.id] || f.options?.some(([, k]) => !L(l)[k]))))) b3.push(`note ${l}`);
    for (const g of CO.GROUPS) if (!L(l).tagShort[g.fam]) b3.push(`tag ${l} ${g.fam}`);
    for (const c of Object.values(CO.CALCS)) for (const f of c.fields) if (!L(l)[f.id]) b3.push(`input ${l} ${f.id}`);
  }
  if (all.some((i) => /BLOOD|FEATHER|FISH|MEAT|tallow|hydrogenated|Peixe/i.test(wb(i)))) b3.push('forbidden feed listed');
  const rows = CO.chartLists.flat().map((x) => x + CO.chartOff).sort((a, b) => a - b); if (rows.join() !== Array.from({ length: 40 }, (_, i) => 8 + i).join()) b3.push('chart rows');
  const cols = MINE.compCols(cj, CO), big = s.E.indexOf(Math.max(...s.E)), v = Object.fromEntries(cols.map(({ col }) => [col, get('Ingredientes', col + CO.rowOf(ings[big].index))]).filter(([, y]) => typeof y === 'number'));
  const own = { ings: [{ index: 402, name: 'Meu volumoso', v }], nuts: [] }, copy = run(cj, highs, { ...base, custom: own, ingredients: ings.map((x, i) => (i === big ? { ...x, index: 402 } : x)) });
  if (cols.length !== 39 || cols.some((c) => c.fr === 45) || /* the concentrate is worked out from the forage */ !MINE.check(own, CO, cols)) b3.push(`added items: ${cols.length} columns`);
  if (Math.abs(copy.s.cost - s.cost) > 1e-7) b3.push(`copied ingredient: ${copy.s.cost} vs ${s.cost}`);
  // A new nutrient binds at its minimum and at its maximum, costs nothing when it is loose, and survives a link.
  const vals = Object.fromEntries(ings.map((x) => [x.index, 1 + (x.index % 7)])), nut = (min, max) => ({ ings: [], nuts: CO.nutSlots.map((fr, i) => ({ fr, name: 'Teste ' + i, unit: 'g', min: i ? null : min, max: i ? null : max, v: i ? {} : vals })) });
  const withNut = (min, max) => run(cj, highs, { ...base, custom: nut(min, max) }), loose = withNut(null, null), have = loose.p.num(F, 'J49');
  if (Math.abs(have - ings.reduce((a, x, i) => a + loose.s.E[i] * vals[x.index], 0)) > 1e-9 || !(have > 0) || Math.abs(loose.s.cost - s.cost) > 1e-9) b3.push(`loose nutrient ${loose.s.cost} vs ${s.cost}`);
  for (const [r, want] of [[withNut(have * 1.05, null), have * 1.05], [withNut(null, have * 0.95), have * 0.95]]) if (r.s.how !== 'proved' || r.s.check.length || Math.abs(r.p.num(F, 'J49') / want - 1) > 1e-7 || !(r.s.cost > s.cost)) b3.push(`new nutrient: ${r.s.status} ${r.p.num(F, 'J49')} for ${want}`);
  const m5 = nut(have, have * 2), back = MINE.unpack(JSON.parse(JSON.stringify(MINE.pack(m5, new Set(ings.map((x) => x.index)))))); if (!MINE.check(m5, CO, cols) || JSON.stringify(back.nuts) !== JSON.stringify(m5.nuts) || MINE.newSlot(CO, m5) !== null) b3.push('new nutrients: link or slots');
  report('beef: inputs, milk, costs, labels, added items', !b3.length, `${all.length} feeds${b3.length ? '; ' + b3.slice(0, 8).join(', ') : ''}`);
}
if (part(19)) { // dogs and cats
  const { tr } = await import('../js/i18n.js'), { petName } = await import('../js/names-pet.js'), highs = await loadHighs(), F = 'Formular', D = SPECIES.caes, C = SPECIES.gatos;
  const pj = JSON.parse(read('../engine/pet.json')), wb = new Book(pj); let n = 0; const bad = [];
  for (const [s, cells] of Object.entries(pj.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || /NOW\(\)/.test(f)) continue;
    n++; const v = wb.get(s, a);
    if (!same(v, cached) && !(s === F && /^BR\d+$/.test(a) /* blank/1000: #VALUE! in Excel, read by nothing */) && String(v).replace('.', ',') !== cached /* 1.75 typed as text */) bad.push(`${s}!${a} ${JSON.stringify(v)} vs ${JSON.stringify(cached)}`);
  }
  report('pets: formulas', !bad.length, `${n} formulas, ${bad.length} mismatches${bad.length ? '; ' + bad.slice(0, 5).join(' | ') : ''}`);
  const state = (S) => { const b = new S.Engine(pj, null).book, g = (s, a) => b.get(s, a), ings = [];
    for (let r = 5; r <= 34; r++) { const i = g('Ingredientes', 'B' + r); if (S.isFeed(i)) ings.push({ index: i, cost: g('Ingredientes', 'C' + r), min: g('Ingredientes', 'D' + r) ?? 0, max: g('Ingredientes', 'E' + r) ?? S.defMax }); }
    return { species: S.id, set: S.DEFAULT_SET, calc: Object.fromEntries(Object.entries(S.CALCS).map(([c, x]) => [c, Object.fromEntries(x.fields.map((f) => [f.id, f.def ?? g(x.sheet, f.cell)]))])), ingredients: ings, ...S.defaults(g) }; };
  const dog = state(D), cat = state(C), saved = run(pj, highs, dog), want = wb.get(F, 'K1');
  report('pets: the saved Excel case', Math.abs(saved.s.cost - want) < 1e-6 && Array.from({ length: 65 }, (_, i) => i).every((i) => Math.abs(saved.p.num(F, 'J' + (8 + i)) - wb.get(F, 'J' + (8 + i))) < 1e-3) && !saved.s.check.length, `${saved.s.cost} vs ${want}`);
  const b = [], how = {}; let seed = 5, times = []; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (const [S, base] of [[D, dog], [C, cat]]) {
    const sets = S.GROUPS.flatMap((g) => g.cols), get = (s, a) => wb.get(s, a), lib = S.lib(get);
    if (new Set(sets).size !== sets.length || sets.some((c) => !S.CALCS[c])) b.push(`${S.id}: tables`);
    if (base.ingredients.some((x) => !lib.includes(x.index))) b.push(`${S.id}: default food not in the library`);
    for (let t = 0; t < 8; t++) for (const set of sets) {
      const st = structuredClone({ ...base, set });
      if (t) {
        for (const f of S.CALCS[set].fields) st.calc[set][f.id] = f.options ? f.options[Math.floor(rnd() * f.options.length)][0] : f.id === 'pWeight' ? Math.round(100 + rnd() * 500) : f.id === 'pAdult' ? Math.round(600 + rnd() * 300) : Math.round(f.min + rnd() * (f.max - f.min));
        st.maxIntake = t > 4 ? S.intakeRange[1] : st.maxIntake;
        for (const x of st.ingredients) x.cost *= 0.6 + 0.8 * rnd();
        for (let k = 0; k < 6; k++) { const index = lib[Math.floor(rnd() * lib.length)]; if (!st.ingredients.some((x) => x.index === index)) st.ingredients.push({ index, cost: 0.5 + rnd() * 20, min: 0, max: 10000 }); }
      }
      const t0 = performance.now(), r = run(pj, highs, st), w = `${S.id} ${set}#${t}`; times.push(performance.now() - t0); how[r.s.status] = (how[r.s.status] ?? 0) + 1;
      if (!t && r.s.status !== 'Optimal' && set !== 'AS') b.push(`${w}: ${r.s.status} as offered`); // AS: a sled dog eats more than 680 g
      if (r.s.check?.length) b.push(`${w}: ${r.s.check[0]}`);
      if (r.s.status !== 'Optimal' && !r.p.diagnose(r.s.model).rows?.length) b.push(`${w}: no diagnosis`);
    }
    for (const set of sets) for (const f of S.CALCS[set].fields) { // each input moves its table
      const need = (v) => { const p = new S.Engine(pj, null); S.configure(p, { ...base, set, calc: { ...base.calc, [set]: { ...base.calc[set], [f.id]: v } } }); return Array.from({ length: 64 }, (_, i) => p.num(F, 'I' + (8 + i)).toPrecision(12)).join(); };
      const vs = f.options ? f.options.map(([v]) => need(v)) : [need(f.min), need(f.max)]; if (new Set(vs).size !== vs.length) b.push(`${S.id} ${set}: ${f.id} changes nothing`);
      if (f.options ? !f.options.some(([v]) => v === base.calc[set][f.id]) : !(base.calc[set][f.id] >= f.min && base.calc[set][f.id] <= f.max)) b.push(`${S.id} ${set}: ${f.id} starts at ${base.calc[set][f.id]}`);
    }
    for (const l of ['pt', 'en', 'es']) {
      const L = tr(l, S.id), labels = S.GROUPS.flatMap((g) => g.cols.map((c) => `${L.g[g.id]} ${S.setLabel(c, null, L)}`)), names = lib.map((i) => S.ingName(get, i, l));
      if (new Set(labels).size !== sets.length || labels.some((x) => /undefined/.test(x))) b.push(`labels ${S.id} ${l}`);
      if (names.some((x) => !x || /undefined/.test(x))) b.push(`names ${S.id} ${l}`);
      for (const g of S.GROUPS) if (!L.tagShort[g.fam]) b.push(`tag ${l} ${g.fam}`);
      for (const x of Object.values(S.CALCS)) for (const f of x.fields) { if (!L[f.id]) b.push(`input ${l} ${f.id}`); for (const [, k] of f.options ?? []) if (!L[k]) b.push(`option ${l} ${k}`); }
      for (const g of L.chartGroups.keys()) if (!S.chartLists[g]) b.push(`chart group ${l}`);
      if (Array.from({ length: 64 }, (_, i) => S.nutName(get, 8 + i, l)).some((x, i, a) => !x || a.indexOf(x) !== i)) b.push(`nutrient names ${l}`);
      if (/undefined/.test([L.pWeight, L.pEnergy, L.pDensity, L.pProtein, L.kcalDay, L.compEnergy])) b.push(`texts ${l}`);
    }
    const toxic = lib.filter((i) => /alho|cebola|\buva|abacate|cacau|chocolate|carambola|tamarindo|mamona|guaraná|refogad/i.test(get('Ingredientes', 'B' + (53 + i))) && i !== 485 /* caqui chocolate: a persimmon */); if (toxic.length) b.push(`toxic: ${toxic}`);
    if (S.chartLists.flat().map((x) => x + 4).sort((x, y) => x - y).join() !== Array.from({ length: 64 }, (_, i) => 8 + i).join()) b.push('chart rows');
    if (JSON.stringify(S.decode(S.encode(base))) !== JSON.stringify({ maxIntake: base.maxIntake, risk: { mode: 'none', p: 75 }, prob: base.prob }) || S.decode({ x: 1e5 }) !== false) b.push('link');
    // What users add
    const cols = MINE.compCols(pj, S), r0 = run(pj, highs, base), big = r0.s.E.indexOf(Math.max(...r0.s.E)), src = base.ingredients[big].index, p0 = new S.Engine(pj, null);
    const v = Object.fromEntries(cols.map(({ col }) => [col, p0.book.get('Ingredientes', col + S.rowOf(src))]).filter(([, y]) => typeof y === 'number' && y !== 0));
    const own = (vals) => ({ ings: [{ index: 896, name: 'Teste', v: vals }], nuts: [] }), with896 = (vals) => run(pj, highs, { ...base, custom: own(vals), ingredients: base.ingredients.map((x, i) => (i === big ? { ...x, index: 896 } : x)) });
    if (!MINE.check(own(v), S, cols) || !cols.some((c) => c.col === 'H') || Math.abs(with896(v).s.cost - r0.s.cost) > 1e-7) b.push(`${S.id}: copied food ${with896(v).s.cost} vs ${r0.s.cost}`);
    const { H, ...noH } = v, blank = with896(noH); if (Math.abs(blank.p.num('Ingredientes', 'H949') - p0.num('Ingredientes', 'H' + S.rowOf(src))) > 1e-6) b.push(`${S.id}: blank energy ${blank.p.num('Ingredientes', 'H949')}`);
    const vals = Object.fromEntries(base.ingredients.filter((x) => x.index > 1 /* the free filler would supply it at no cost */).map((x) => [x.index, 1 + (x.index % 7)])), nut = (min, max, fr) => ({ ings: [], nuts: [{ fr, name: 'Teste', unit: 'g', min, max, v: vals }] });
    for (const fr of S.nutSlots) { const q = (min, max) => run(pj, highs, { ...base, custom: nut(min, max, fr) }), have = q(null, null).p.num(F, 'J' + fr);
      for (const [r, x] of [[q(have * 1.03, null), have * 1.03], [q(null, have * 0.97), have * 0.97]]) if (r.s.status !== 'Optimal' || Math.abs(r.p.num(F, 'J' + fr) / x - 1) > 1e-6 || !(r.s.cost > r0.s.cost)) b.push(`${S.id}: new nutrient ${fr} ${r.s.status} ${r.p.num(F, 'J' + fr)}/${x} ${r.s.cost}/${r0.s.cost}`); }
    const c0 = costOf(r0, base); for (const fr of [9, 10, 11, 32]) { const x = stricter(pj, highs, base, fr, 'min'); if (x == null || x < c0 - 1e-9) b.push(`stricter ${fr} ${x}`); }
  }
  const h = (S) => new S.Engine(pj, null).num('Ingredientes', 'H' + 108); if (h(D) === h(C) || !(h(C) > 1000)) b.push('energy by animal');
  // FEDIAF puppies past half the adult weight: no maximum for linoleic acid, one before that
  const lin = (stage) => { const p = new D.Engine(pj, null); D.configure(p, { ...dog, set: 'AK', calc: { ...dog.calc, AK: { ...dog.calc.AK, pStage: stage } } }); return p.num(F, 'K32'); }; if (lin(4) !== 10000 || !(lin(2) > 0 && lin(2) < 100)) b.push(`linoleic maximum ${lin(2)} ${lin(4)}`);
  { const p = new C.Engine(pj, null); C.configure(p, { ...cat, set: 'Z' }); if (Math.abs(p.num(F, 'I32') - 1.4 * p.num(F, 'I9') / 1000) > 1e-9) b.push(`linoleic acid, late gestation: ${p.num(F, 'I32')}`); }
  if (petName(666, 'en', 'Carne, bovina, lagarto, cru', '') !== 'Beef, eye of round, raw') b.push('beef names');
  report('pets: all 41 tables, inputs, names, links, added items', !b.length, `${JSON.stringify(how)}, ${(times.reduce((x, y) => x + y) / times.length).toFixed(0)} ms each${b.length ? '; ' + b.slice(0, 12).join(', ') : ''}`);
}
if (part(20)) { // horses
  const { Equinos, split } = await import('../engine/equinos.js'), { tr } = await import('../js/i18n.js'), S = SPECIES.equinos, F = 'Formular', qj = JSON.parse(read('../engine/equinos.json'));
  const wb = new Book(qj), get = (s, a) => wb.get(s, a), bad = []; let n = 0;
  for (const [s, cells] of Object.entries(qj.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || /NOW\(\)/.test(f)) continue;
    n++; const v = get(s, a); if (!same(v, cached) && String(v).replace(/(\d)\.(\d)/g, '$1,$2') !== cached) bad.push(`${s}!${a} ${JSON.stringify(v)} vs ${JSON.stringify(cached)}`);
  }
  report('horses: formulas', !bad.length, `${n} formulas, ${bad.length} mismatches${bad.length ? '; ' + bad.slice(0, 5).join(' | ') : ''}`);
  const ings = [], sets = S.GROUPS.flatMap((g) => g.cols), b = [];
  for (let r = 5; r <= 43; r++) { const i = get('Ingredientes', 'B' + r); if (S.isFeed(i)) ings.push({ index: i, cost: get('Ingredientes', 'C' + r), min: get('Ingredientes', 'D' + r) ?? 0, max: get('Ingredientes', 'E' + r) ?? 100 }); }
  const base = { species: 'equinos', set: 'L7', calc: Object.fromEntries(sets.map((c) => [c, { fShare: get('Nutrientes', 'A200') }])), ingredients: ings, ...S.defaults(get), batch: 70 };
  // The saved case with the workbook's own forage row (minimum = the ratio, in kg), then with the site's (minimum = zero): 60/40 exactly
  const old = run(qj, highs, base, (p) => p.book.unset(F, 'I33')), now = run(qj, highs, base), share = (r) => r.p.num(F, 'J31') / (r.p.num(F, 'J31') + r.p.num(F, 'J32'));
  let paste = 0; for (let r = 2; r <= 46; r++) for (const c of ['C', 'D']) if (!same(old.p.book.get('Nutrientes', c + r), get('Nutrientes', c + r))) paste++;
  const diff = Math.max(...ings.map((x, i) => Math.abs(old.s.E[i] - (get(F, 'E' + (8 + i)) || 0))));
  report('horses: saved Solver case', !paste && !old.s.check.length && Math.abs(old.s.cost / get(F, 'K1') - 1) < 1e-9 && diff < 1e-6 && Math.abs(share(now) - 0.6) < 1e-9 && now.s.cost < old.s.cost, `cost ${old.s.cost} vs Excel ${get(F, 'K1')}, max amount diff ${diff.toExponential(1)} kg, ${paste} table cells differ; with 60/40 exact ${now.s.cost}`);
  if (sets.length !== 225 || new Set(sets).size !== 225) b.push(`tables ${sets.length}`);
  const lib = S.lib(get), how = {}, N = qj.sheets.Nutrientes; let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  if (ings.some((x) => !lib.includes(x.index)) || lib.some((i) => typeof get('Ingredientes', 'H' + (52 + i)) !== 'number' && i < 250 && i > 179)) b.push('library');
  for (let t = 0; t < 6; t++) for (const set of sets) {
    const st = structuredClone({ ...base, set });
    if (t) {
      st.calc[set].fShare = Math.round(20 + rnd() * 70);
      for (const x of st.ingredients) x.cost *= 0.6 + 0.8 * rnd();
      for (let k = 0; k < 8; k++) { const index = lib[Math.floor(rnd() * lib.length)]; if (!st.ingredients.some((x) => x.index === index)) st.ingredients.push({ index, cost: 0.1 + rnd() * 3, min: 0, max: 100 }); }
    }
    const r = run(qj, highs, st), w = `${set}#${t}`; how[r.s.status] = (how[r.s.status] ?? 0) + 1;
    if (!t) { // the limits are the table's own cells, and the block's titles, weight and gain are where the labels look for them
      const { col, row } = split(set), mx = colStr(colNum(col) + 1), rows = Array.from({ length: 23 }, (_, k) => k);
      if (rows.some((k) => r.p.num(F, 'I' + (8 + k)) !== (N[col + (row + k)]?.[0] ?? 0) || r.p.num(F, 'K' + (8 + k)) !== (N[mx + (row + k)]?.[0] ?? 0))) b.push(`${w}: limits`);
      if (!(r.p.num('Nutrientes', 'C4') >= 65) || !(r.p.num(F, 'I9') > 5) || !(r.p.num(F, 'K8') > 2) || !/Min|Mín/.test(N[col + (row - 1)]?.[0] ?? '')) b.push(`${w}: block`);
      if (r.s.status !== 'Optimal') b.push(`${w}: ${r.s.status} as offered`);
    }
    if (r.s.check?.length) b.push(`${w}: ${r.s.check[0]}`);
    if (r.s.status === 'Optimal' && share(r) < st.calc[set].fShare / 100 - 1e-9) b.push(`${w}: forage ${share(r)} < ${st.calc[set].fShare}%`);
    if (r.s.status !== 'Optimal' && !r.p.diagnose(r.s.model).rows?.length) b.push(`${w}: no diagnosis`);
  }
  // each category name against the workbook's own title, and the adult weight against the maintenance table
  const word = [/Manten/, /cobertura/, /gestantes com 9/, /gestantes com 10/, /gestantes com 11/, /lactantes até 3/, /mais de 3/, /Leve/, /Moderado/, /Intenso/, /Desmamando, 4/, /6 meses ?\/ ?Crescimento mod/i, /6 meses\/ Crescimento r/, /12 meses\/ Crescimento m/, /12 meses\/ Crescimento r/, /18 meses\/ sem/, /18 meses\/ Em/, /2 anos\/ sem/, /2 anos\/ em/], L = tr('pt', 'equinos');
  for (const g of S.GROUPS) if (!/^ex|n$/.test(g.id)) for (const [i, set] of g.cols.entries()) {
    const { col, row } = split(set), k = i + (g.id === 'w400' ? 1 : 0); if (!word[k].test(N[col + (row - 5)][0])) b.push(`title ${set}: ${N[col + (row - 5)][0]} vs ${L.cats[k]}`);
    if (k < 10 && 'w' + N[col + (row - 3)][0] !== g.id) b.push(`weight ${set}`);
  }
  for (const l of ['pt', 'en', 'es']) {
    const T = tr(l, 'equinos'), labels = S.GROUPS.flatMap((g) => g.cols.map((c) => `${T.g[g.id]} ${S.setLabel(c, null, T)}`)), names = lib.map((i) => S.ingName(get, i, l));
    if (new Set(labels).size !== 225 || labels.some((x) => /undefined/.test(x))) b.push(`labels ${l}`);
    if (names.some((x) => !x || /undefined/.test(x)) || new Set(names).size !== names.length) b.push(`names ${l}: ${names.filter((x, i) => names.indexOf(x) !== i)}`);
    if (sets.some((c) => !T.tagShort[S.familyOf(c)] || !S.famTag[S.familyOf(c)])) b.push(`tag ${l}`);
    if (S.nutName(get, 33, l) == null || Array.from({ length: 26 }, (_, i) => S.nutName(get, 8 + i, l)).some((x, i, a) => !x || a.indexOf(x) !== i)) b.push(`nutrients ${l}`);
    if (T.chartGroups.length !== S.chartLists.length || [T.fShare, T.forageShare, T.fewMinerals, T.bWeight, T.bGain, T.dmIntake, T.fedIntake, T.kgDay, T.spEquinos, T.pickEquinos].some((x) => !x)) b.push(`texts ${l}`);
  }
  if (S.chartLists.flat().map((x) => x + 4).sort((x, y) => x - y).join() !== Array.from({ length: 26 }, (_, i) => 8 + i).join()) b.push('chart rows');
  // What users add
  const cols = MINE.compCols(qj, S), big = now.s.E.indexOf(Math.max(...now.s.E)), src = 52 + ings[big].index, v = Object.fromEntries(cols.map(({ col }) => [col, get('Ingredientes', col + src)]).filter(([, y]) => typeof y === 'number' && y !== 0));
  const own = { ings: [{ index: 378, name: 'Teste', v }], nuts: [] }, same2 = run(qj, highs, { ...base, custom: own, ingredients: ings.map((x, i) => (i === big ? { ...x, index: 378 } : x)) });
  if (!MINE.check(own, S, cols) || cols.length !== 25 || Math.abs(same2.s.cost - now.s.cost) > 1e-9) b.push(`copied feed ${cols.length} ${same2.s.cost}`);
  for (const fr of S.nutSlots) {
    const q = (min, max) => run(qj, highs, { ...base, custom: { ings: [], nuts: [{ fr, name: 'Teste', unit: 'g', min, max, v: Object.fromEntries(ings.map((x) => [x.index, 1 + (x.index % 7)])) }] } }), have = q(null, null).p.num(F, 'J' + fr);
    for (const [r, x] of [[q(have * 1.02, null), have * 1.02], [q(null, have * 0.98), have * 0.98]]) if (r.s.status !== 'Optimal' || Math.abs(r.p.num(F, 'J' + fr) / x - 1) > 1e-6 || !(r.s.cost > now.s.cost)) b.push(`new nutrient ${fr} ${r.s.status} ${r.p.num(F, 'J' + fr)}/${x}`);
  }
  const c0 = costOf(now, base); for (const fr of [9, 11, 12, 33]) { const x = stricter(qj, highs, base, fr, 'min'); if (!(x > c0)) b.push(`stricter ${fr} ${x} vs ${c0}`); }
  { const i = now.s.E.findIndex((e, k) => e < 1e-9 && ings[k].cost > 0.3), gen = enteringPrice(qj, highs, base, i, guessPrice(now.s, i, base)); let step; do step = gen.next(); while (!step.done); if (step.value != null && !(step.value < ings[i].cost)) b.push(`entering price ${step.value}`); }
  report('horses: all 225 tables, forage, names, links, added items', !b.length, `${JSON.stringify(how)}${b.length ? '; ' + b.slice(0, 12).join(', ') : ''}`);
}
for (const [no, id, E1, EN, last, nTables, nLib] of [[24, 'peixes', 5, 29, 92, 14, 139], [25, 'coelhos', 5, 28, 107, 10, 118]]) if (part(no)) { // fish, rabbits: % of a complete feed
  const { tr } = await import('../js/i18n.js'), S = SPECIES[id], F = 'Formular', qj = JSON.parse(read(`../${S.book}`)), bad = [], b = []; let n = 0;
  const asIs = structuredClone(qj); for (const [a, v] of qj.workbook) if (v == null) delete asIs.sheets.Ingredientes[a]; else asIs.sheets.Ingredientes[a] = [v]; // the workbook, before tools/correcoes-peixes-coelhos.mjs
  const wb = new Book(asIs), get = (s, a) => wb.get(s, a), fixedBook = new Book(qj), fixed = (c, i) => fixedBook.get('Ingredientes', c + S.rowOf(i));
  for (const [s, cells] of Object.entries(asIs.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || /NOW\(\)/.test(f)) continue;
    if (s === 'Ingredientes' && zRow(S, a)) continue; // (asIs has the workbook's own figures, before the corrections)
    n++; const v = get(s, a); if (!same(v, cached) && !(s === 'Ficha de Mistura' && a === 'E22' && Math.abs(v - 1000) < 1e-9)) bad.push(`${s}!${a} ${JSON.stringify(v)} vs ${JSON.stringify(cached)}`); // (E22: 1 kg less 1e-15, shown in grams)
  }
  report(`${id}: formulas`, !bad.length, `${n} formulas, ${bad.length} mismatches${bad.length ? '; ' + bad.slice(0, 5).join(' | ') : ''}`);
  const ings = [], sets = S.GROUPS.flatMap((g) => g.cols), lib = S.lib(get);
  for (let r = E1; r <= EN; r++) { const i = get('Ingredientes', 'B' + r); if (S.isFeed(i)) ings.push({ index: i, cost: get('Ingredientes', 'C' + r), min: get('Ingredientes', 'D' + r) ?? 0, max: get('Ingredientes', 'E' + r) ?? 100 }); }
  const base = { species: id, set: S.DEFAULT_SET, calc: {}, ingredients: ings, ...S.defaults(get), batch: get('Ficha de Mistura', S.batchCell ?? 'D5') }, now = run(asIs, highs, base), site = run(qj, highs, base);
  const diff = Math.max(...ings.map((x, i) => Math.abs(now.s.E[i] - (get(F, 'E' + (8 + i)) || 0))));
  report(`${id}: saved Solver case`, !now.s.check.length && Math.abs(now.s.cost / get(F, 'K1') - 1) < 1e-9 && diff < 1e-6 && costOf(now, base) === now.s.cost, `cost ${now.s.cost} vs Excel ${get(F, 'K1')}, max amount diff ${diff.toExponential(1)}%`);
  if (sets.length !== nTables || new Set(sets).size !== nTables) b.push(`tables ${sets.length}`);
  if (lib.length !== nLib || ings.some((x) => !lib.includes(x.index)) || !(base.batch > 0)) b.push(`library ${lib.length}, batch ${base.batch}`);
  const how = {}, N = qj.sheets.Nutrientes; let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const cons = new Set(qj.solver.cons.filter(([l]) => l[0] === 'I').flatMap(([l]) => { const [x, y] = l.split(':').map((a) => +a.slice(1)); return Array.from({ length: (y || x) - x + 1 }, (_, i) => x + i); }));
  for (let t = 0; t < 40; t++) for (const set of sets) {
    const st = structuredClone({ ...base, set });
    if (t) {
      for (const x of st.ingredients) x.cost *= 0.6 + 0.8 * rnd();
      while (st.ingredients.length < S.maxIngs) { const index = lib[Math.floor(rnd() * lib.length)]; if (!st.ingredients.some((x) => x.index === index)) st.ingredients.push({ index, cost: 0.1 + rnd() * 3, min: 0, max: rnd() < 0.3 ? 5 : 100 }); }
    }
    const r = run(qj, highs, st), w = `${set}#${t}`; how[r.s.status] = (how[r.s.status] ?? 0) + 1;
    if (!t) {
      for (let fr = 8; fr <= last; fr++) if (r.p.num(F, 'I' + fr) !== (Number(N[set + (fr - 2)]?.[0]) || 0)) b.push(`${w}: limit ${fr}`);
      if (r.s.status !== 'Optimal') b.push(`${w}: ${r.s.status} as offered`);
    }
    if (r.s.check?.length) b.push(`${w}: ${r.s.check[0]}`);
    if (r.s.status === 'Optimal') {
      if (Math.abs(r.s.E.reduce((x, y) => x + y) - 100) > 1e-6) b.push(`${w}: total`);
      for (const fr of cons) if (r.p.num(F, 'J' + fr) < r.p.num(F, 'I' + fr) * (1 - 1e-7) - 1e-7) b.push(`${w}: short of ${fr}`);
    } else if (!r.p.diagnose(r.s.model).rows?.length) b.push(`${w}: no diagnosis`);
  }
  // limits that cannot make 100%
  for (const [k, v] of [['max', 1], ['min', 40]]) { const r = run(qj, highs, { ...base, ingredients: ings.map((x) => ({ ...x, min: 0, max: 100, [k]: v })) }), d = r.p.diagnose(r.s.model); if (r.s.status === 'Optimal' || Math.abs(d.total - v * ings.length) > 1e-9) b.push(`total ${k} ${JSON.stringify(d)}`); }
  const fold = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), top = S.nutSlots[0] - 1;
  for (const l of ['pt', 'en', 'es']) {
    const T = tr(l, id), labels = S.GROUPS.flatMap((g) => g.cols.map((c) => `${T.g[g.id]} ${S.setLabel(c, null, T)}`)), names = lib.map((i) => S.ingName(get, i, l)), nuts = Array.from({ length: top - 7 }, (_, i) => S.nutName(get, 8 + i, l));
    if (new Set(labels).size !== nTables || labels.some((x) => /undefined/.test(x))) b.push(`labels ${l}`);
    if (names.some((x) => !x || /undefined/.test(x)) || new Set(names).size !== names.length) b.push(`names ${l}: ${names.filter((x, i) => names.indexOf(x) !== i)}`);
    if (nuts.some((x) => !x) || new Set(nuts).size !== nuts.length) b.push(`nutrients ${l}`);
    if (sets.some((c) => !T.tagShort[S.familyOf(c)] || !S.famTag[S.familyOf(c)] || !S.source(get, c, T))) b.push(`tag ${l}`);
    if (T.chartGroups.length !== S.chartLists.length || S.chartRows.length !== S.chartLists.length || [T.totalLow, T.totalHigh, T[id === 'peixes' ? 'spPeixes' : 'spCoelhos'], T[id === 'peixes' ? 'pickPeixes' : 'pickCoelhos']].some((x) => !x)) b.push(`texts ${l}`);
  }
  // each nutrient name against the workbook's own (fish: English, rabbits: Portuguese)
  const own = id === 'peixes' ? 'en' : 'pt', odd = { peixes: /^(ED |Crude Fat|Folacin|Pantathenic|Myoins|A, IU|D, IU|Total Fatty|Phenyl|Cystine|Typical|Pyrid|Ribof|Thia)/, coelhos: /^(Co$|I$|Na|Cl$|K\+|Ac\.|Ext|Fibra|FDN|FDA)/ }[id];
  for (let fr = 8; fr <= top; fr++) { const h = String(get(F, 'H' + fr)).trim(), q = S.nutName(get, fr, own); if (!odd.test(h) && fold(q).slice(0, 4) !== fold(h).slice(0, 4)) b.push(`nutrient ${fr}: ${q} / ${h}`); }
  if (S.chartLists.flat().map((x) => x + S.chartOff).sort((x, y) => x - y).join() !== Array.from({ length: top - 7 }, (_, i) => 8 + i).join()) b.push('chart rows');
  for (const gr of S.chartLists.flat()) if (qj.sheets['Gráficos']['Q' + gr]?.[0] !== `=Formular!J${gr + S.chartOff}`) b.push(`chart row ${gr}`);
  // the corrections: every one is in place, and no value of the same kind is left
  if (site.s.status !== 'Optimal' || site.s.check.length || qj.workbook.length !== (id === 'peixes' ? 29 : 17) || qj.workbook.some(([a, v]) => (qj.sheets.Ingredientes[a]?.[0] ?? null) === v)) b.push('corrections');
  if (id === 'peixes') {
    if (lib.some((i) => fixed('AT', i) > 0 && fixed('AT', i) < 50) || fixed('AT', 53) !== 2609 || fixed('AT', 29) !== 3370 || fixed('AT', 18) !== 600) b.push('choline');
    if ([['O', 8.4], ['P', 0.6], ['Q', 10.4]].some(([c, x]) => fixed(c, 31) !== x) || lib.some((i) => /fish ?meal/i.test(fixed('B', i)) && !(fixed('P', i) < 1.5))) b.push('herring meal');
  } else {
    if ([4, 10, 17, 27, 66].some((i) => Math.abs(fixed('G', i) / (get('Ingredientes', 'G' + (51 + i)) * fixed('AB', i) / 100) - 1) > 1e-5) || Math.abs(8729 * fixed('AB', 53) / 100 - fixed('G', 53)) > 0.01) b.push('energy per kg of feed');
    const AA = { 150: 'T', 151: 'Z', 152: 'Y', 153: 'W', 154: 'X', 158: 'S', 159: 'R', 160: 'V' }; // Ingredientes: the column of each pure amino acid (phenylalanine also in AA, with tyrosine)
    for (const [i, c] of Object.entries(AA)) for (let k = 15; k <= 27; k++) { const x = colStr(k), want = x === c || (i === '151' && x === 'AA'); if (want !== fixed(x, +i) > 90) b.push(`amino acid ${i} ${x}`); }
    if (lib.some((i) => fixed('Q', i) > 0 && fixed('P', i) > 0 && fixed('Q', i) > 4 * fixed('P', i)) || fixed('AO', 168) !== 420 || fixed('Q', 168) !== 0.5) b.push('alfalfa hay');
  }
  if (id === 'peixes') { // what the workbook does not give for a feed
    const T = tr('pt', id), g = (i, c) => S.gaps(get, i, c, T).length;
    if (g(3, 'N') || g(123, 'N') || g(53, 'N') !== 1 || g(53, 'K') || g(123, 'K') !== 1 || g(38, 'N') !== 2 || g(5, 'S') || g(6, 'N') !== 1 || g(141, 'S') || g(7, 'S')) b.push(`missing data ${[[3, 'N'], [123, 'N'], [53, 'N'], [53, 'K'], [123, 'K'], [38, 'N'], [5, 'S'], [6, 'N'], [141, 'S'], [7, 'S']].map(([i, c]) => g(i, c))}`);
    const r = run(qj, highs, { ...base, set: 'S' }).p, x = S.shown((s, a) => r.book.get(s, a), 77); if (Math.abs(x[1] - r.num(F, 'J76') / r.num(F, 'J75')) > 1e-12) b.push('n-3:n-6');
    if (sets.filter((c) => S.setNote(c, T)).some((c) => ![66, 67, 76].some((fr) => num0(N[c + (fr - 2)])))) b.push('fatty acid note');
  } else { // no feed without energy, none of the four rows with wrong values, and none richer than its own gross energy
    if (lib.some((i) => typeof get('Ingredientes', 'G' + (51 + i)) === 'string' && get('Ingredientes', 'G' + (51 + i)) === '?')) b.push('feeds without energy');
    if (lib.some((i) => num0([fixed('G', i)]) > 9400 || (fixed('AL', i) > 0 && num0([fixed('G', i)]) > fixed('AL', i))) || [135, 155, 156, 178].some((i) => lib.includes(i))) b.push('left out');
  }
  // What users add
  const cols = MINE.compCols(qj, S), big = site.s.E.indexOf(Math.max(...site.s.E)), src = S.rowOf(ings[big].index), v = Object.fromEntries(cols.map(({ col }) => [col, fixedBook.get('Ingredientes', col + src)]).filter(([, y]) => typeof y === 'number' && y !== 0));
  const mineIt = { ings: [{ index: S.free[0], name: 'Teste', v }], nuts: [] }, twin = run(qj, highs, { ...base, custom: mineIt, ingredients: ings.map((x, i) => (i === big ? { ...x, index: S.free[0] } : x)) });
  if (!MINE.check(mineIt, S, cols) || Math.abs(twin.s.cost - site.s.cost) > 1e-9) b.push(`copied feed ${cols.length} ${twin.s.cost}`);
  for (const i of [S.free[0], lastFree(S)]) if (get('Ingredientes', 'B' + S.rowOf(i)) != null || get('Ingredientes', 'F' + S.rowOf(i)) !== 1) b.push(`free row ${i}`);
  for (const fr of S.nutSlots) {
    const q = (min) => run(qj, highs, { ...base, custom: { ings: [], nuts: [{ fr, name: 'Teste', unit: 'mg', min, max: null, v: Object.fromEntries(ings.map((x) => [x.index, 1 + (x.index % 7)])) }] } }), have = q(null).p.num(F, 'J' + fr), r = q(have * 1.02);
    if (r.s.status !== 'Optimal' || Math.abs(r.p.num(F, 'J' + fr) / (have * 1.02) - 1) > 1e-6 || !(r.s.cost > site.s.cost) || r.p.book.get(F, 'L' + fr) !== 'mg') b.push(`new nutrient ${fr} ${r.s.status} ${r.p.num(F, 'J' + fr)}/${have * 1.02}`);
  }
  const c0 = costOf(site, base), tight = [...cons].filter((fr) => site.p.num(F, 'I' + fr) > 0 && Math.abs(site.p.num(F, 'J' + fr) / site.p.num(F, 'I' + fr) - 1) < 1e-7);
  if (tight.length < 3) b.push(`binding ${tight}`); for (const fr of tight) { const x = stricter(qj, highs, base, fr, 'min'); if (!(x > c0 - 1e-9)) b.push(`stricter ${fr} ${x} vs ${c0}`); }
  { const i = site.s.E.findIndex((e, k) => e < 1e-9 && ings[k].cost > 0.3 && ings[k].max > 0), gen = enteringPrice(qj, highs, base, i, guessPrice(site.s, i, base)); let step; do step = gen.next(); while (!step.done); if (step.value != null && !(step.value < ings[i].cost)) b.push(`entering price ${step.value}`); }
  report(`${id}: all ${nTables} tables, names, added items`, !b.length, `${JSON.stringify(how)}, ${lib.length} feeds, ${cols.length} nutrients to enter${b.length ? '; ' + [...new Set(b)].slice(0, 14).join(', ') : ''}`);
}
if (part(26)) for (const [id, EN, last, nTables, nLib] of [['avestruz', 34, 104, 16, 176], ['exoticas', 29, 97, 57, 155]]) { // ostrich, exotic birds: % of a complete feed
  const { tr } = await import('../js/i18n.js'), S = SPECIES[id], F = 'Formular', qj = JSON.parse(read(`../${S.book}`)), bad = [], b = []; let n = 0;
  const wb = new Book(qj), get = (s, a) => wb.get(s, a), N = qj.sheets.Nutrientes;
  for (const [s, cells] of Object.entries(qj.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || /NOW\(\)/.test(f)) continue;
    n++; const v = get(s, a); if (!same(v, cached)) bad.push(`${s}!${a} ${JSON.stringify(v)} vs ${JSON.stringify(cached)}`);
  }
  report(`${id}: formulas`, !bad.length, `${n} formulas, ${bad.length} mismatches${bad.length ? '; ' + bad.slice(0, 5).join(' | ') : ''}`);
  const ings = [], sets = S.GROUPS.flatMap((g) => g.cols), lib = S.lib(get);
  for (let r = 5; r <= EN; r++) { const i = get('Ingredientes', 'B' + r); if (S.isFeed(i)) ings.push({ index: i, cost: get('Ingredientes', 'C' + r), min: get('Ingredientes', 'D' + r) ?? 0, max: get('Ingredientes', 'E' + r) ?? 100 }); }
  const base = { species: id, set: S.DEFAULT_SET, calc: {}, ingredients: ings, ...S.defaults(get), batch: get('Ficha de Mistura', S.batchCell ?? 'D5') }, now = run(qj, highs, base);
  const diff = Math.max(...ings.map((x, i) => Math.abs(now.s.E[i] - (get(F, 'E' + (8 + i)) || 0)))); // (the example's feeds are all offered, so the rows match)
  report(`${id}: saved Solver case`, !now.s.check.length && Math.abs(now.s.cost / get(F, 'K1') - 1) < 1e-9 && costOf(now, base) === now.s.cost && (id === 'exoticas' || diff < 1e-6), `cost ${now.s.cost} vs Excel ${get(F, 'K1')}, max amount diff ${diff.toExponential(1)}%`);
  if (new Set(sets).size !== nTables || sets.length !== nTables || lib.length !== nLib || ings.some((x) => !lib.includes(x.index)) || !(base.batch > 0)) b.push(`tables ${sets.length}, library ${lib.length}`);
  // every filled column of Nutrientes has its table, under the species the workbook gives it
  for (const a of Object.keys(N)) if (/^[A-Z]+6$/.test(a) && !/^[A-F]6$/.test(a) && typeof N[a][0] === 'number' && !sets.includes(a.slice(0, -1))) b.push(`table ${a}`);
  const cons = new Set(qj.solver.cons.filter(([l]) => l[0] === 'I').flatMap(([l]) => { const [x, y] = l.split(':').map((a) => +a.slice(1)); return Array.from({ length: (y || x) - x + 1 }, (_, i) => x + i); }));
  const how = {}; let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let t = 0; t < (id === 'exoticas' ? 6 : 40); t++) for (const set of sets) {
    const st = structuredClone({ ...base, set });
    if (t) {
      for (const x of st.ingredients) x.cost *= 0.6 + 0.8 * rnd();
      while (st.ingredients.length < S.maxIngs) { const index = lib[Math.floor(rnd() * lib.length)]; if (!st.ingredients.some((x) => x.index === index)) st.ingredients.push({ index, cost: 0.1 + rnd() * 3, min: 0, max: rnd() < 0.3 ? 5 : 100 }); }
    }
    const r = run(qj, highs, st), w = `${set}#${t}`; how[r.s.status] = (how[r.s.status] ?? 0) + 1;
    if (!t) for (let fr = 8; fr <= last; fr++) if (r.p.num(F, 'I' + fr) !== (Number(N[set + (fr - 2)]?.[0]) || 0)) b.push(`${w}: limit ${fr}`);
    if (r.s.status !== 'Optimal' || r.s.check.length) { b.push(`${w}: ${r.s.status} ${r.s.check?.[0]}`); continue; }
    for (const fr of Array.from({ length: last - 7 }, (_, i) => 8 + i)) if (r.p.num(F, 'J' + fr) < r.p.num(F, 'I' + fr) * (1 - 1e-7) - 1e-7) b.push(`${w}: short of ${fr}`); // no requirement is left outside the Solver
  }
  const fold = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), top = S.nutSlots[0] - 1;
  for (const l of ['pt', 'en', 'es']) {
    const T = tr(l, id), labels = sets.map((c) => S.setLabel(c, null, T)), names = lib.map((i) => S.ingName(() => '', i, l)), nuts = Array.from({ length: top - 7 }, (_, i) => S.nutName(get, 8 + i, l));
    if (new Set(labels).size !== nTables || labels.some((x) => /undefined/.test(x)) || S.GROUPS.some((g) => !T.g[g.id])) b.push(`labels ${l}`);
    if (names.some((x) => !x) || new Set(names).size !== names.length) b.push(`names ${l}: ${lib.filter((i, k) => !names[k] || names.indexOf(names[k]) !== k)}`);
    if (nuts.some((x) => !x) || new Set(nuts).size !== nuts.length) b.push(`nutrients ${l}: ${nuts.filter((x, i) => nuts.indexOf(x) !== i)}`);
    if (sets.some((c) => !T.tagShort[S.familyOf(c)] || !S.famTag[S.familyOf(c)] || !S.source(get, c, T) || /undefined|\{/.test(S.setNote(c, T, get, l)))) b.push(`tag, source or note ${l}`);
    if (T.chartGroups.length !== S.chartLists.length || S.chartRows.length !== S.chartLists.length || !T[id === 'avestruz' ? 'spAvestruz' : 'spExoticas']) b.push(`texts ${l}`);
  }
  // names against the workbook's own words, and each nutrient column against its row
  for (let fr = 8; fr <= top; fr++) { const h = fold(get(F, 'H' + fr)).trim().replace(/^p disp/, 'fosforo disp').replace(/^ext\./, 'extrato').replace(/^fdn/, 'fibra').replace(/^fda/, 'fibra').replace(/^gordura dig/, 'gordura').replace(/^pb dig/, 'proteina').replace(/^coef. dig/, 'digestib').replace(/^enn/, 'enn').replace(/^co $|^co$/, 'cobalto').replace(/^i$/, 'iodo').replace(/^ac\./, 'acido').replace(/^na\+k-cl/, 'balanco').replace(/^na\+k/, 'na +').replace(/^cl \(/, 'cloro').replace(/^k\+cl/, 'k + cl').replace(/^na \(/, 'sodio').replace(/^\(k\+cl/, 'relacao').replace(/^fosforo \(p\)/, 'fosforo').replace(/^vit c/, 'vitamina c'), q = fold(S.nutName(get, fr, 'pt'));
    if (q.slice(0, 4) !== h.slice(0, 4) || (/dig\.$/.test(h) && fr < 28) !== / digestivel$/.test(q) && fr < 41) b.push(`nutrient ${fr}: ${q} / ${h}`); }
  if (S.chartLists.flat().map((x) => x + S.chartOff).sort((x, y) => x - y).join() !== Array.from({ length: top - 7 }, (_, i) => 8 + i).join() || S.chartLists.flat().some((gr) => qj.sheets['Gráficos']['Q' + gr]?.[0] !== `=Formular!J${gr + S.chartOff}`)) b.push('chart rows');
  const lacks = (c) => S.setNote(c, tr('pt', id), get, 'pt');
  if (id === 'exoticas' && (lacks('G') || !/fósforo disponível/.test(lacks('AF')) || /fósforo/.test(lacks('AD')) || !/unidade/.test(lacks('AL')) || !/treonina.*vitamina A/.test(lacks('AT')))) b.push('what a table lacks');
  // feeds: total and digestible amino acids under the same name, lysine sources and vitamins that can be real
  const v = (c, i) => num0([get('Ingredientes', c + S.rowOf(i))]);
  for (const i of lib) { if (i > 147) for (let k = 0; k < 12; k++) if ((v(colStr(15 + k), i) > 90) !== (v(colStr((k < 6 ? 27 : 28) + k), i) > 90)) b.push(`amino acid ${i}`); if (v('AG', i) > 90) b.push(`glycine + serine ${i}`); if (v('AA', i) > 80 || v('CE', i) > 1e5 || v('G', i) > 9400) b.push(`feed ${i}`); }
  if (S.gaps(get, 14, 'G', tr('pt', id)).length !== 1 || S.gaps(get, 15, 'G', tr('pt', id)).length !== 1 || S.gaps(get, 43, 'G', tr('pt', id)).length) b.push('missing data');
  { const x = S.shown((s, a) => now.p.book.get(s, a), 73); if (Math.abs(x[1] - now.p.num(F, 'J71') / now.p.num(F, 'J72')) > 1e-12) b.push('electrolyte ratio'); }
  // What users add
  const cols = MINE.compCols(qj, S), big = now.s.E.indexOf(Math.max(...now.s.E)), src = S.rowOf(ings[big].index), val = Object.fromEntries(cols.map(({ col }) => [col, get('Ingredientes', col + src)]).filter(([, y]) => typeof y === 'number' && y !== 0));
  const mineIt = { ings: [{ index: S.free[0], name: 'Teste', v: val }], nuts: [] }, twin = run(qj, highs, { ...base, custom: mineIt, ingredients: ings.map((x, i) => (i === big ? { ...x, index: S.free[0] } : x)) });
  if (!MINE.check(mineIt, S, cols) || Math.abs(twin.s.cost - now.s.cost) > 1e-9) b.push(`copied feed ${cols.length} ${twin.s.cost}`);
  for (const i of [S.free[0], lastFree(S)]) if (get('Ingredientes', 'B' + S.rowOf(i)) != null || get('Ingredientes', 'F' + S.rowOf(i)) !== 1) b.push(`free row ${i}`);
  for (const fr of S.nutSlots) {
    const q = (min) => run(qj, highs, { ...base, custom: { ings: [], nuts: [{ fr, name: 'Teste', unit: 'mg', min, max: null, v: Object.fromEntries(ings.map((x) => [x.index, 1 + (x.index % 7)])) }] } }), have = q(null).p.num(F, 'J' + fr), r = q(have * 1.02);
    if (!(have > 0) || r.s.status !== 'Optimal' || Math.abs(r.p.num(F, 'J' + fr) / (have * 1.02) - 1) > 1e-6 || !(r.s.cost > now.s.cost) || r.p.book.get(F, 'L' + fr) !== 'mg') b.push(`new nutrient ${fr} ${r.s.status} ${r.p.num(F, 'J' + fr)}/${have * 1.02}`);
  }
  const c0 = costOf(now, base), tight = [...cons].filter((fr) => now.p.num(F, 'I' + fr) > 0 && Math.abs(now.p.num(F, 'J' + fr) / now.p.num(F, 'I' + fr) - 1) < 1e-7);
  if (tight.length < 3) b.push(`binding ${tight}`); for (const fr of tight) { const x = stricter(qj, highs, base, fr, 'min'); if (!(x > c0 - 1e-9)) b.push(`stricter ${fr} ${x} vs ${c0}`); }
  { const i = now.s.E.findIndex((e, k) => e < 1e-9 && ings[k].cost > 0.3), gen = enteringPrice(qj, highs, base, i, guessPrice(now.s, i, base)); let step; do step = gen.next(); while (!step.done); if (step.value != null && !(step.value < ings[i].cost)) b.push(`entering price ${step.value}`); }
  report(`${id}: all ${nTables} tables, names, added items`, !b.length, `${JSON.stringify(how)}, ${lib.length} feeds, ${cols.length} nutrients to enter${b.length ? '; ' + [...new Set(b)].slice(0, 30).join(', ') : ''}`);
}
if (part(27)) for (const [id, nTables, nLib, saved] of [['mineral', 17, 106, 1.142308163694], ['vitaminico', 16, 58, 0.912135842525]]) { // supplements: kg per kg of product
  const { tr } = await import('../js/i18n.js'), S = SPECIES[id], F = 'Formular', A = 'Aves e Suínos', qj = JSON.parse(read(`../${S.book}`)), bad = [], b = []; let n = 0;
  const wb = new Book(qj), get = (s, a) => wb.get(s, a), N = qj.sheets.Nutrientes, top = S.nutSlots[0] - 1;
  for (const [s, cells] of Object.entries(qj.sheets)) for (const [a, [f, cached]] of Object.entries(cells)) {
    if (typeof f !== 'string' || !f.startsWith('=') || /NOW\(\)/.test(f)) continue;
    n++; const v = get(s, a); if (!same(v, cached)) bad.push(`${s}!${a} ${JSON.stringify(v)} vs ${JSON.stringify(cached)}`);
  }
  report(`${id}: formulas`, !bad.length, `${n} formulas, ${bad.length} mismatches${bad.length ? '; ' + bad.slice(0, 5).join(' | ') : ''}`);
  const all = [], sets = S.GROUPS.flatMap((g) => g.cols), lib = S.lib(get);
  for (let r = 5; r <= 29; r++) all.push({ index: get('Ingredientes', 'B' + r) || 1, cost: get('Ingredientes', 'C' + r) || 0, min: (get('Ingredientes', 'D' + r) || 0) * 100, max: (get('Ingredientes', 'E' + r) ?? 1) * 100 });
  const calc = Object.fromEntries(Object.entries(S.CALCS).map(([c, x]) => [c, Object.fromEntries(x.fields.map((f) => [f.id, get(x.sheet, f.cell) || 0]))]));
  const ings = all.filter((x) => S.isFeed(x.index)), base = { species: id, set: S.DEFAULT_SET, calc, ingredients: ings, ...S.defaults(get) }, now = run(qj, highs, base);
  // The saved case with the workbook's own list. The vitamin one fills the product up with a blank row that costs nothing (63.7%): the site has the inert carrier do it.
  const excel = run(qj, highs, { ...base, ingredients: all }), sum = (E, index) => all.reduce((s, x, i) => s + (x.index === index ? E(i) : 0), 0);
  const diff = Math.max(...all.map((x) => Math.abs(sum((i) => excel.s.E[i], x.index) - sum((i) => get(F, 'E' + (8 + i)) || 0, x.index)))); // (per ingredient: the blank row takes several places)
  report(`${id}: saved Solver case`, !excel.s.check.length && Math.abs(excel.s.cost - saved) < 1e-9 && Math.abs(excel.p.num(F, 'I1') / 1000 - saved) < 1e-9 && diff < 1e-6 && Math.abs(now.s.cost - (id === 'mineral' ? saved : saved + 0.1 * get(F, 'E24'))) < 1e-9, `cost ${excel.s.cost} vs Excel ${saved}, max amount diff ${diff.toExponential(1)} kg; on the site ${now.s.cost.toFixed(6)}`);
  if (new Set(sets).size !== nTables || lib.length !== nLib || ings.some((x) => !lib.includes(x.index))) b.push(`tables ${sets.length}, library ${lib.length}`);
  for (const a of Object.keys(qj.sheets[A])) if (/^[A-Z]+7$/.test(a) && a !== qj.feed.now + '7' && !sets.includes('a' + a.slice(0, -1))) b.push(`table ${a}`); // every filled column has its table
  const how = {}; let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let t = 0; t < 12; t++) for (const set of sets) {
    const st = structuredClone({ ...base, set });
    if (t) {
      for (const x of st.ingredients) x.cost *= 0.6 + 0.8 * rnd();
      while (st.ingredients.length < 25) { const index = lib[Math.floor(rnd() * lib.length)]; if (!st.ingredients.some((x) => x.index === index)) st.ingredients.push({ index, cost: 0.1 + rnd() * 30, min: 0, max: 100 }); }
      if (set[0] === 'a') st.calc[set].f_incl = Math.round(20 + rnd() * 200);
    }
    const r = run(qj, highs, st), w = `${set}#${t}`; how[r.s.status] = (how[r.s.status] ?? 0) + 1;
    for (let fr = 10; fr <= top; fr++) { // the requirement, worked out here from the table
      const incl = st.calc[set]?.f_incl / 100, [raw] = set[0] === 'a' ? qj.sheets[A][set.slice(1) + (id === 'mineral' ? fr - 7 : fr)] ?? [0] : N[set + (fr - 2)] ?? [0];
      const k = set[0] !== 'a' ? 1 : id === 'vitaminico' && fr === 14 ? 1000 : id === 'vitaminico' && fr >= 24 ? 0.001 : 1; // mg of B12 to mcg; mg of antioxidant to g
      const want = set[0] !== 'a' ? Number(raw) || 0 : id === 'mineral' && fr < 17 || id === 'vitaminico' && fr === 25 ? 0 : ((Number(raw) || 0) * 100 * k) / incl;
      if (Math.abs(r.p.num(F, 'I' + fr) - want) > 1e-9 * Math.max(1, want)) b.push(`${w}: limit ${fr} ${r.p.num(F, 'I' + fr)} vs ${want}`);
    }
    if (r.s.status === 'Infeasible') { const d = r.p.diagnose(r.s.model); if (!d.rows?.length) b.push(`${w}: no diagnosis`); continue; }
    if (r.s.status !== 'Optimal' || r.s.check.length || Math.abs(r.s.E.reduce((x, y) => x + y, 0) - 1) > 1e-7) b.push(`${w}: ${r.s.status} ${r.s.check?.[0]}`);
  }
  if ((how.Infeasible ?? 0) > how.Optimal / 5) b.push('too many without a formula');
  const T3 = ['pt', 'en', 'es'];
  for (const l of T3) {
    const T = tr(l, id), labels = sets.map((c) => S.setLabel(c, null, T)), names = lib.map((i) => S.ingName(() => '', i, l)), nuts = Array.from({ length: top - 8 }, (_, i) => S.nutName(get, 9 + i, l));
    if (new Set(labels).size !== nTables || labels.some((x) => !x) || S.GROUPS.some((g) => !T.g[g.id])) b.push(`labels ${l}`);
    if (names.some((x) => !x) || new Set(names).size !== names.length) b.push(`names ${l}: ${lib.filter((i, k) => !names[k] || names.indexOf(names[k]) !== k)}`);
    if (nuts.some((x) => !x) || new Set(nuts).size !== nuts.length) b.push(`nutrients ${l}`);
    if (sets.some((c) => !T.tagShort[S.familyOf(c)] || !S.famTag[S.familyOf(c)] || !S.source(get, c, T))) b.push(`tag or source ${l}`);
    if (T.chartGroups.length !== S.chartLists.length || S.chartRows.length !== S.chartLists.length || S.CALCS.C.fields.some((f) => !f.name(l)) || !T.f_incl || !T.pickSuplementos || !T.spMineral || !T.spVitaminico) b.push(`texts ${l}`);
  }
  // names against the workbook's own words and figures
  const fold = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), digits = (x) => (String(x).replace(/(\d)\.(\d{3})/g, '$1$2').match(/\d+(,\d+)?/g) ?? []);
  for (const i of lib) {
    const own = fold(get('Ingredientes', 'B' + S.rowOf(i))).replace('vitamina biotina', 'biotina').replace('colina cl', 'cloreto de colina').replace(/^piridoxina|^tiamina hidro/, 'cloridrato de').replace('tiamina mono', 'mono').replace('vit.c', 'vitamina c').replace('vit. c', 'vitamina c').replace(/^acido ascorbico |^l-asc/, 'vitamina c').replace('vitamina k', 'vitamina k3').replace('riboflavina', 'riboflavina (b2)'), site = fold(S.ingName(get, i, 'pt'));
    if (own.slice(0, 9) !== site.slice(0, 9)) b.push(`name ${i}: ${own} / ${site}`);
    if (id === 'mineral') for (const d of digits(own)) if (!digits(site).some((x) => x === d)) b.push(`grade ${i}: ${own} / ${site}`);
    const g = /, (\d+)% (P|S|Ca|Co|Fe|Zn)\b/.exec(S.ingName(get, i, 'pt')); // the grade in the name is what the row holds
    if (g) { const [c, k] = { Ca: ['I', 10], P: ['J', 10], S: ['N', 10], Co: ['P', 1e4], Fe: ['R', 1e4], Zn: ['V', 1e4] }[g[2]]; if (Math.abs(get('Ingredientes', c + S.rowOf(i)) / k - g[1]) > 1e-9) b.push(`content ${i} ${site}`); }
    const filled = Object.keys(qj.sheets.Ingredientes).some((a) => a.endsWith(String(S.rowOf(i))) && /^([I-Z]|A[A-B])\d+$/.test(a) && +a.replace(/\D/g, '') === S.rowOf(i) && num0(qj.sheets.Ingredientes[a]) > 0);
    if (!filled && !/^inerte/.test(site)) b.push(`empty ${i} ${site}`);
  }
  for (let fr = 9; fr <= top; fr++) { const h = fold(get(F, 'H' + fr)).trim().replace(/^vit\./, 'vitamina').replace(/^ac\./, 'acido').replace('bht', 'antioxidante'), q = fold(S.nutName(get, fr, 'pt')); if (q.slice(0, 5) !== h.slice(0, 5)) b.push(`nutrient ${fr}: ${q} / ${h}`); }
  for (const f of S.CALCS.C.fields) if (f.unit !== N['E' + f.cell.slice(1)][0]) b.push(`unit ${f.id}`);
  if (S.chartLists.flat().map((x) => x + 4).sort((x, y) => x - y).join() !== Array.from({ length: top - 8 }, (_, i) => 9 + i).join() || S.chartLists.flat().some((gr) => qj.sheets['Gráficos']['Q' + gr]?.[0] !== `=Formular!J${gr + 4}`)) b.push('chart rows');
  if (id === 'mineral') { const gap = (i) => S.gaps(get, i, 'R', tr('pt', id), 'pt').join(); if (gap(20) !== 'cloro' || gap(29) !== 'potássio' || gap(36) !== 'sódio' || gap(47) !== 'cobre' || gap(83) !== 'enxofre' || gap(25)) b.push('missing data'); }
  // the user's own levels: the example's to begin with, then higher ones
  const own = run(qj, highs, { ...base, set: 'C' }); if (Math.abs(own.s.cost - now.s.cost) > 1e-12) b.push(`own levels ${own.s.cost}`);
  const up = structuredClone({ ...base, set: 'C' }); for (const k in up.calc.C) up.calc.C[k] *= 1.01; const upr = run(qj, highs, up); if (upr.s.status !== 'Optimal' || !(upr.s.cost > own.s.cost) || Math.abs(upr.p.num(F, 'J10') / (now.p.num(F, 'I10') * 1.01) - 1) > 1e-6) b.push('own levels, higher');
  // limits in %, the totals and what users add
  { const q = (f) => run(qj, highs, { ...base, ingredients: ings.map(f) }), some = q((x, i) => (i ? x : { ...x, min: 20 })); if (Math.abs(some.s.E[0] - 0.2) > 1e-9 && some.s.E[0] < 0.2) b.push('minimum in %');
    const low = q((x) => ({ ...x, max: 2 })), d = low.p.diagnose(low.s.model); if (Math.abs(d.total - 2 * ings.length) > 1e-9) b.push(`total ${d.total}`); }
  const cols = MINE.compCols(qj, S), big = now.s.E.indexOf(Math.max(...now.s.E)), src = S.rowOf(ings[big].index), val = Object.fromEntries(cols.map(({ col }) => [col, get('Ingredientes', col + src)]).filter(([, y]) => typeof y === 'number' && y !== 0));
  const mineIt = { ings: [{ index: S.free[0], name: 'Teste', v: val }], nuts: [] }, twin = run(qj, highs, { ...base, custom: mineIt, ingredients: ings.map((x, i) => (i === big ? { ...x, index: S.free[0] } : x)) });
  if (cols.length !== top - 8 || !MINE.check(mineIt, S, cols) || Math.abs(twin.s.cost - now.s.cost) > 1e-9) b.push(`copied ingredient ${cols.length} ${twin.s.cost}`);
  for (const i of S.free) if (get('Ingredientes', 'B' + S.rowOf(i)) != null || get('Ingredientes', 'G' + S.rowOf(i)) !== 1) b.push(`free row ${i}`);
  for (const fr of S.nutSlots) {
    const q = (min, max) => run(qj, highs, { ...base, custom: { ings: [], nuts: [{ fr, name: 'Teste', unit: 'mg', min, max, v: Object.fromEntries(ings.map((x) => [x.index, 1 + (x.index % 7)])) }] } }), have = q(null, null).p.num(F, 'J' + fr), r = q(have * 1.002, null), z = q(null, have * 0.998);
    if (!(have > 0) || r.s.status !== 'Optimal' || Math.abs(r.p.num(F, 'J' + fr) / (have * 1.002) - 1) > 1e-6 || r.p.book.get(F, 'L' + fr) !== 'mg' || (z.s.status === 'Optimal' && z.p.num(F, 'J' + fr) > have * 0.998 * (1 + 1e-7))) b.push(`new nutrient ${fr} ${r.s.status} ${z.s.status}`);
  }
  const c0 = costOf(now, base), tight = Array.from({ length: top - 9 }, (_, i) => 10 + i).filter((fr) => now.p.num(F, 'I' + fr) > 0 && Math.abs(now.p.num(F, 'J' + fr) / now.p.num(F, 'I' + fr) - 1) < 1e-7);
  if (Math.abs(c0 - 1000 * now.s.cost) > 1e-6 || tight.length < 8) b.push(`binding ${tight}`);
  for (const fr of tight) { const x = stricter(qj, highs, base, fr, 'min'); if (!(x > c0 - 1e-9)) b.push(`stricter ${fr} ${x} vs ${c0}`); }
  { const i = now.s.E.findIndex((e, k) => e < 1e-9 && ings[k].cost > 0.3); if (i >= 0) { const gen = enteringPrice(qj, highs, base, i, guessPrice(now.s, i, base)); let step; do step = gen.next(); while (!step.done); if (step.value != null && !(step.value < ings[i].cost)) b.push(`entering price ${step.value}`); } }
  report(`${id}: all ${nTables} tables, names, added items`, !b.length, `${JSON.stringify(how)}, ${lib.length} ingredients, ${cols.length} nutrients to enter${b.length ? '; ' + [...new Set(b)].slice(0, 30).join(', ') : ''}`);
}
if (part(28)) { // minerals and vitamins in one product (minvit.json, from tools/suplemento-completo.mjs): the same as each workbook on its own
  const { tr } = await import('../js/i18n.js'), { VITAMINS } = await import('../js/names-suplementos.js'), S = SPECIES.minvit, F = 'Formular', J = Object.fromEntries(['mineral', 'vitaminico', 'minvit'].map((id) => [id, JSON.parse(read(`../engine/${id}.json`))])), b = [];
  const start = (id) => { // the page's own starting state
    const X = SPECIES[id], wb = new Book(J[id]), get = (s, a) => wb.get(s, a), ingredients = [];
    for (let r = 5; r < 5 + X.maxIngs; r++) { const index = get('Ingredientes', 'B' + r); if (X.isFeed(index)) ingredients.push({ index, cost: get('Ingredientes', 'C' + r), min: 0, max: 100 }); }
    return { get, st: { species: id, set: X.DEFAULT_SET, calc: Object.fromEntries(Object.entries(X.CALCS).map(([c, x]) => [c, Object.fromEntries(x.fields.map((f) => [f.id, get(x.sheet, f.cell) || 0]))])), ingredients, ...X.defaults(get) } };
  };
  const M = start('mineral'), V = start('vitaminico'), B = start('minvit'), sets = S.GROUPS.flatMap((g) => g.cols), lib = S.lib(B.get);
  const here = (i) => ({ 3: 107, 8: 108, 12: 109, 47: 110, 58: 111, 59: 105 })[i] ?? 112 + VITAMINS.indexOf(i); // a vitamin-workbook ingredient's index in this one
  const ROW = { 10: 26, 11: 27, 12: 28, 13: 30, 14: 31, 15: 32, 16: 33, 17: 34, 18: 35, 19: 36, 20: 25, 21: 37, 22: 38, 23: 39, 24: 29 }, k = (fr) => (+fr === 24 ? 1000 : 1); // Formular rows, vitamin workbook -> here; antioxidant g -> mg
  if (sets.length !== 16 || lib.length !== 158 || B.st.ingredients.length !== 35) b.push(`tables ${sets.length}, library ${lib.length}, list ${B.st.ingredients.length}`);
  // one kind of nutrient only: the cost of each workbook's saved case
  const cow = run(J.minvit, highs, { ...B.st, set: 'R', ingredients: M.st.ingredients }), hen = run(J.vitaminico, highs, V.st);
  const own = Object.fromEntries(S.CALCS.C.fields.map((f) => [f.id, 0])); for (const [v, r] of Object.entries(ROW)) own['n' + (r - 2)] = hen.p.num(F, 'I' + v) * k(v);
  const hen2 = run(J.minvit, highs, { ...B.st, set: 'C', calc: { ...B.st.calc, C: own }, ingredients: V.st.ingredients.map((x) => ({ ...x, index: here(x.index) })) });
  if (!(Math.abs(cow.s.cost - 1.142308163694) < 1e-9)) b.push(`mineral case ${cow.s.cost}`);
  if (!(Math.abs(hen2.s.cost - hen.s.cost) < 1e-9)) b.push(`vitamin case ${hen2.s.cost} vs ${hen.s.cost}`);
  report('mineral + vitamin: each workbook\'s own case', !b.length, `${cow.s.cost.toFixed(6)} and ${hen2.s.cost.toFixed(6)}${b.length ? '; ' + b.join(', ') : ''}`);
  // every ingredient's composition, against its own workbook
  const c = []; const val = (id, a) => Number(J[id].sheets.Ingredientes[a]?.[0]) || 0, COL = (n) => (n > 26 ? 'A' + String.fromCharCode(38 + n) : String.fromCharCode(64 + n));
  for (const i of lib) for (let fr = 9; fr <= 41; fr++) { // Ingredientes column: Formular row - 1
    const v = i < 112 ? Number(Object.entries({ 3: 107, 8: 108, 12: 109, 47: 110, 58: 111, 59: 105 }).find(([, x]) => x === i)?.[0] ?? 0) : VITAMINS[i - 112], vr = Object.keys(ROW).find((x) => ROW[x] === fr);
    const want = i < 112 ? val('mineral', COL(fr - 1) + (45 + i)) : fr === 9 ? val('vitaminico', 'H' + (43 + v)) : vr ? val('vitaminico', COL(+vr - 1) + (43 + v)) * k(vr) : 0, got = val('minvit', COL(fr - 1) + (45 + i));
    if (got !== want) c.push(`${i} row ${fr}: ${got} vs ${want}`);
    if (v && i < 112 && vr && val('vitaminico', COL(+vr - 1) + (43 + v)) * k(vr) !== got) c.push(`shared ${i} row ${fr}`); // the six in both workbooks agree
  }
  report('mineral + vitamin: composition', !c.length, `${lib.length} ingredients${c.length ? '; ' + c.slice(0, 5).join(', ') : ''}`);
  // every table: the limits of the two workbooks at the same inclusion, met
  const bad = [], how = {}; let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (let t = 0; t < 8; t++) for (const set of sets.filter((x) => x[0] === 'a')) {
    const st = structuredClone({ ...B.st, set }), g = S.groupOf(set), pos = g.cols.indexOf(set), vset = SPECIES.vitaminico.GROUPS.find((x) => x.id === g.id).cols[pos], w = `${set}#${t}`;
    if (t) { for (const x of st.ingredients) x.cost *= 0.6 + 0.8 * rnd(); while (st.ingredients.length < 40) { const index = lib[Math.floor(rnd() * lib.length)]; if (!st.ingredients.some((x) => x.index === index)) st.ingredients.push({ index, cost: 0.1 + rnd() * 30, min: 0, max: 100 }); } }
    const incl = t ? Math.round(30 + rnd() * 200) : st.calc[set].f_incl; st.calc[set].f_incl = incl;
    const r = run(J.minvit, highs, st); how[r.s.status] = (how[r.s.status] ?? 0) + 1;
    const need = (id, x) => { const p = new SPECIES[id].Engine(J[id], null); p.useRequirement(x, incl); return p; }, pm = need('mineral', set), pv = need('vitaminico', vset);
    for (let fr = 10; fr <= 39; fr++) { const v = Object.keys(ROW).find((x) => ROW[x] === fr), want = v ? pv.num(F, 'I' + v) * k(v) : pm.num(F, 'I' + fr); if (Math.abs(r.p.num(F, 'I' + fr) - want) > 1e-9 * Math.max(1, want)) bad.push(`${w}: limit ${fr} ${r.p.num(F, 'I' + fr)} vs ${want}`); }
    if (r.s.status === 'Infeasible') { if (!r.p.diagnose(r.s.model).rows?.length) bad.push(`${w}: no diagnosis`); continue; }
    if (r.s.status !== 'Optimal' || r.s.check.length || Math.abs(r.s.E.reduce((x, y) => x + y, 0) - 1) > 1e-7) bad.push(`${w}: ${r.s.status} ${r.s.check?.[0]}`);
  }
  if ((how.Infeasible ?? 0) > how.Optimal / 5 || !how.Optimal) bad.push('too many without a formula');
  for (const l of ['pt', 'en', 'es']) {
    const T = tr(l, 'minvit'), names = lib.map((i) => S.ingName(() => '', i, l)), nuts = Array.from({ length: 31 }, (_, i) => S.nutName(B.get, 9 + i, l)), labels = sets.map((x) => S.setLabel(x, null, T));
    if (names.some((x) => !x) || new Set(names).size !== names.length || nuts.some((x) => !x) || new Set(nuts).size !== 31 || labels.some((x) => !x) || new Set(labels).size !== 16) bad.push(`names ${l}`);
    if (T.chartGroups.length !== S.chartLists.length || !T.spMinvit || !T.noteFeed || sets.some((x) => !S.setNote(x, T).startsWith(T.noteMix) || !T.noteMix) || S.CALCS.C.fields.length !== 30 || S.CALCS.C.fields.some((f) => !f.name(l) || !f.unit) || sets.some((x) => !S.source(B.get, x, T) || !T.tagShort[S.familyOf(x)])) bad.push(`texts ${l}`);
  }
  if (new Set([...S.nutList]).size !== 33 || new Set(S.chartLists.flat()).size !== 31) bad.push('nutrients missing from the table or the charts');
  report('mineral + vitamin: all 16 tables, names', !bad.length, `${JSON.stringify(how)}${bad.length ? '; ' + [...new Set(bad)].slice(0, 12).join(', ') : ''}`);
}
if (part(34)) { // Formular's limits stand nutOff rows below the Nutrientes ones: the Costs tab and the nutrients a user adds write there
  for (const [id, S] of Object.entries(SPECIES)) {
    const f = JSON.parse(read('../' + S.book)).sheets.Formular, bad = []; let n = 0;
    for (let r = S.nutRows[0]; r <= S.nutRows[1]; r++) for (const [a, c] of [['I', 'C'], ['K', 'D']]) { const m = new RegExp(`Nutrientes!\\$?${c}\\$?(\\d+)`).exec(String(f[a + r]?.[0] ?? '')); if (!m) continue; n++; if (r - m[1] !== (S.nutOff ?? 2)) bad.push(a + r); }
    report(`${id}: rows of the limits`, n > 20 && !bad.length, `${n} limits, ${bad.length} elsewhere ${bad.slice(0, 5)}`);
  }
}
if (part(29)) { // Z-score corn, soybean meal and gluten in the other animals' libraries, against the broiler workbook's own rows 343, 345 and 347
  const { COLS } = await import('../tools/zscore.mjs'), FROM = { me: 'G', cp: 'H', ca: 'I', k: 'L', na: 'M', cl: 'N', dm: 'AQ', ee: 'AR', st: 'AV', cf: 'AW', ndf: 'AX', adf: 'AY', ash: 'BD', p: 'BE', mg: 'BH', s: 'BI', ge: 'CI', phy: 'CX' };
  const fr = new Book(JSON.parse(read('../engine/frango.json'))), highs = await loadHighs(), I = 'Ingredientes', n = (b, a) => Number(b.get(I, a)) || 0;
  for (const [id, feeds] of Object.entries(Z_FEEDS)) {
    const S = SPECIES[id], j = JSON.parse(read('../' + S.book)), b = new Book(j), get = (s, a) => b.get(s, a), bad = [], first = S.free[1] - feeds.length + 1, lib = S.lib(get), how = {};
    for (const s of ['Z-score', I]) for (const [a, c] of Object.entries(j.sheets[s])) if ((s === 'Z-score' || +a.replace(/\D+/, '') >= S.rowOf(first)) && typeof c[0] === 'string' && c[0][0] === '=' && !same(b.get(s, a), c[1] ?? null) && c.length > 1) bad.push(`saved value ${s}!${a}`);
    if (feeds.some((x, k) => !lib.includes(x) || !lib.includes(first + k)) || new Set(lib).size !== lib.length) bad.push('library');
    for (const l of ['pt', 'en', 'es']) if (feeds.some((_, k) => !/\S · Z-score$/.test(S.ingName(get, first + k, l)))) bad.push('names ' + l);
    const cols = Object.keys(j.sheets[I]).filter((a) => /^[A-Z]+5$/.test(a) && /^=OFFSET/.test(j.sheets[I][a][0])).map((a) => a.slice(0, -1)).filter((c) => c !== 'A');
    const at = COLS[id === 'gatos' ? 'caes' : id].split(' ').map((x) => x.split(':'));
    for (const p of [50, 70, 95, 20]) {
      feeds.forEach((_, k) => b.set('Z-score', 'B' + (2 + k), p)); for (const c of ['J563', 'R563', 'Z563']) fr.set(I, c, p);
      feeds.forEach((x, k) => {
        const z = S.rowOf(first + k), m = S.rowOf(x);
        if (p === 50) { for (const c of cols) if (Math.abs(n(b, c + z) - n(b, c + m)) > 1e-9 * Math.max(1, Math.abs(n(b, c + m)))) bad.push(`50% ${c}${z}`); return; }
        for (const [key, c, f] of at) { // the same shift as the broiler workbook's, unless it would go below zero
          const mean = n(b, c + m), shift = (n(fr, FROM[key] + (343 + 2 * k)) - n(fr, FROM[key] + [100, 125, 106][k])) * f, want = mean ? Math.max(0, mean + shift) : 0;
          if (Math.abs(n(b, c + z) - want) > 1e-9 * Math.max(1, Math.abs(want))) bad.push(`${p}% ${key} ${c}${z}: ${n(b, c + z)}, ${want}`);
        }
      });
    }
    // the example's list with the three feeds in place of (or besides) their plain ones
    const base = new Book(j), g = (s, a) => base.get(s, a), scale = S.limitScale ?? 1, ings = [];
    for (let r = 5; r < 5 + (S.maxIngs ?? 30); r++) { const saved = g(I, 'B' + r), index = saved > 1 ? S.listIndex?.(r, saved) ?? saved : saved; if (S.isFeed ? S.isFeed(index) : index > 1) ings.push({ index, cost: g(I, 'C' + r), min: (g(I, 'D' + r) ?? 0) * scale, max: (g(I, 'E' + r) ?? S.defMax / scale) * scale }); }
    const calc = Object.fromEntries(Object.entries(S.CALCS).map(([col, c]) => [col, Object.fromEntries(c.fields.map((f) => [f.id, f.def ?? g(c.sheet, f.cell) ?? 0]))]));
    const st = { species: id, set: S.DEFAULT_SET, calc, ...S.defaults(g), ingredients: ings }, plain = run(j, highs, st), room = (S.maxIngs ?? 30) - ings.length;
    if (st.prob.length !== feeds.length || plain.s.status !== 'Optimal' || Math.abs(run(j, highs, { ...st, prob: undefined }).s.cost - plain.s.cost) > 1e-9) bad.push('the example');
    const price = (x) => ings.find((y) => y.index === x)?.cost ?? 1;
    const costs = [50, 70, 95].map((p) => {
      const list = ings.filter((x) => !feeds.includes(x.index)); feeds.slice(0, room + ings.length - list.length).forEach((x, k) => list.push({ index: first + k, cost: price(x), min: 0, max: S.defMax }));
      const { s } = run(j, highs, { ...st, prob: feeds.map(() => p), ingredients: list }); how[s.status] = (how[s.status] ?? 0) + 1;
      if (s.status === 'Optimal' && s.check.length) bad.push(`check at ${p}%: ${s.check[0]}`);
      return s.status === 'Optimal' ? +s.cost.toPrecision(6) : s.status;
    });
    if (typeof costs[0] !== 'number') bad.push('does not solve at 50%');
    const link = JSON.parse(JSON.stringify({ s: st.set, ...S.encode({ ...st, prob: feeds.map(() => 88) }) })), back = S.decode(link), old = S.decode({ ...link, z: undefined });
    if (back?.prob?.join() !== feeds.map(() => 88).join() || !old || old.prob || S.decode({ ...link, z: [0] }) !== false) bad.push('links');
    report(`${id}: Z-score`, !bad.length, `example ${+plain.s.cost.toPrecision(6)}; with the Z-score feeds at 50, 70, 95%: ${costs.join(', ')}${bad.length ? '; ' + bad.slice(0, 8).join(', ') : ''}`);
  }
}
if (part(30)) { // the Z-score of an ingredient the user chooses (js/mine.js, z), every animal that has the Z-score
  const { COLS } = await import('../tools/zscore.mjs'), highs = await loadHighs(), I = 'Ingredientes', FRZ = { feeds: [56], rows: [343] }; // broilers: the workbook's own Z-score corn
  const fr = JSON.parse(read('../engine/frango.json')), { withProfit } = await import('../engine/lucro.js'), FRSD = { me: 'G', cp: 'H', ca: 'I', k: 'L', na: 'M', cl: 'N', dm: 'AQ', ee: 'AR', st: 'AV', cf: 'AW', ndf: 'AX', adf: 'AY', ash: 'BD', p: 'BE', mg: 'BH', s: 'BI', ge: 'CI', phy: 'CX' };
  for (const id of ['frango', 'lucro', ...Object.keys(Z_FEEDS)]) {
    const S = SPECIES[id], bad = [], book = JSON.parse(read('../' + S.book)), j = S.patch ? withProfit(book, JSON.parse(read('../' + S.patch))) : book;
    const base = new S.Engine(j, null).book, g = (s, a) => base.get(s, a), scale = S.limitScale ?? 1, ings = [], comp = MINE.compCols(j, S), cols = MINE.zCols(j.sheets), num = (b, a) => { const v = b.get(I, a); return typeof v === 'number' ? v : 0; };
    for (let r = 5; r < 5 + (S.maxIngs ?? 30); r++) { const saved = g(I, 'B' + r), index = saved > 1 ? S.listIndex?.(r, saved) ?? saved : saved; if (S.isFeed ? S.isFeed(index) : index > 1) ings.push({ index, cost: g(I, 'C' + r), min: (g(I, 'D' + r) ?? 0) * scale, max: (g(I, 'E' + r) ?? S.defMax / scale) * scale }); }
    const calc = Object.fromEntries(Object.entries(S.CALCS).map(([col, c]) => [col, Object.fromEntries(c.fields.map((f) => [f.id, f.def ?? g(c.sheet, f.cell) ?? 0]))]));
    const st = { species: id, set: S.DEFAULT_SET, calc, ...S.defaults(g), ingredients: ings }, plain = run(j, highs, st), at = MINE.newIndex(S, g, MINE.empty());
    const zOf = (from, p, sd, more = []) => ({ ings: [...more, { index: at, name: 'Z-score', v: {}, z: { from, p, sd } }], nuts: [] });
    const put = (custom) => { const p = new S.Engine(j, null); configure(p, { ...st, custom }); return p.book; };
    // the workbook's own corn, with its deviations typed by hand: the same row, column by column
    const corn = Z_FEEDS[id]?.[0] ?? FRZ.feeds[0], zRow = Z_FEEDS[id] ? S.rowOf(S.free[1] - Z_FEEDS[id].length + 1) : FRZ.rows[0], p0 = st.prob[0], sd = {};
    for (const [k, c, f] of COLS[id === 'gatos' ? 'caes' : id]?.split(' ').map((x) => x.split(':')) ?? Object.entries(FRSD).map(([k, c]) => [k, c, 1])) { const d = fr.sheets[I][FRSD[k] + 344]?.[1]; if (d && num(base, c + S.rowOf(corn))) sd[c] = +(d * f).toPrecision(12); }
    const b = put(zOf(corn, p0, sd)), z = S.rowOf(at); let same0 = 0;
    for (const c of cols) { const x = num(b, c + z), y = c === 'BD' ? Math.max(0, num(b, c + zRow)) : num(b, c + zRow); /* the broiler workbook gives corn no ash but takes the deviations off it: below zero */ if (Math.abs(x - y) > 1e-9 * Math.max(1, Math.abs(y))) bad.push(`corn ${c}: ${x}, ${y}`); else same0++; }
    // every feed of the library at 50% is itself; at 84.13% (one deviation) each nutrient given 10% has 10% less, the others are as they were
    let tried = 0;
    for (const from of S.lib(g).filter((_, k) => k % 9 === 0)) {
      const r = S.rowOf(from), some = comp.map((c) => c.col).filter((c, k) => k % 2 === 0 && !S.compOver?.includes(c) && num(base, c + r) > 0);
      const dev = Object.fromEntries(some.map((c) => [c, num(base, c + r) / 10])), h = put(zOf(from, 50, dev)), l = put(zOf(from, 84.1344746068543, dev)), m = put(MINE.empty()); tried++;
      for (const c of cols) if (Math.abs(num(h, c + z) - num(m, c + r)) > 1e-9 * Math.max(1, Math.abs(num(m, c + r)))) bad.push(`50% of ${from} ${c}: ${num(h, c + z)}, ${num(m, c + r)}`);
      for (const c of comp.map((x) => x.col)) if (!S.compOver?.includes(c) && typeof g(I, c + r) !== 'object' && String(j.sheets[I][c + r]?.[0])[0] !== '=') { const w = num(m, c + r) * (some.includes(c) ? 0.9 : 1); if (Math.abs(num(l, c + z) - w) > 1e-9 * Math.max(1, Math.abs(w))) bad.push(`84% of ${from} ${c}: ${num(l, c + z)}, ${w}`); }
    }
    // in the formula, in the place of the largest ingredient: at 50% the same answer; with a deviation the site's checks hold and the cost does not fall
    const E = plain.s.E, k = E.reduce((a, e, i) => (ings[i] && ings[i].index !== S.milk && e > E[a] ? i : a), 0), from = ings[k].index, r = S.rowOf(from), list = ings.map((x, i) => (i === k ? { ...x, index: at } : x));
    const dev = Object.fromEntries(comp.map((c) => c.col).filter((c) => !S.compOver?.includes(c) && num(base, c + r) > 0).map((c) => [c, num(base, c + r) * 0.02]));
    const same50 = run(j, highs, { ...st, ingredients: list, custom: zOf(from, 50, dev) }), at90 = run(j, highs, { ...st, ingredients: list, custom: zOf(from, 90, dev) });
    if (Math.abs(same50.s.cost - plain.s.cost) > 1e-6 * Math.abs(plain.s.cost)) bad.push(`50% in the formula: ${same50.s.cost}, ${plain.s.cost}`);
    if (at90.s.status === 'Optimal' && at90.s.check.length) bad.push('check at 90%: ' + at90.s.check[0]);
    // from an ingredient of the user's own, with a nutrient of their own: the values follow it; through a link, a merge and a move of rows
    const own = { index: MINE.newIndex(S, g, { ings: [{ index: at }] }), name: 'Meu', v: { [comp[1].col]: 40, [comp[2].col]: 8 } }, mm = zOf(own.index, 84.1344746068543, { [comp[1].col]: 4 }, [own]);
    if (S.nutSlots.length) mm.nuts.push({ fr: S.nutSlots[0], name: 'N', unit: 'u', min: null, max: null, v: { [own.index]: 3 } });
    const u = MINE.unpack(JSON.parse(JSON.stringify(MINE.pack(mm, new Set([at])))));
    if (!MINE.check(u, S, comp) || u.ings.length !== 2) bad.push('link');
    const taken = { ings: [{ index: own.index, name: 'Outro', v: {} }], nuts: [] }, one = MINE.merge(S, g, taken, u), two = MINE.merge(S, g, one.m, u), y = one.m.ings.find((x) => x.z), o = put(one.m);
    if (one.m.ings.length !== 3 || two.m.ings.length !== 3 || one.m.ings.find((x) => x.index === y.z.from)?.name !== 'Meu') bad.push('merge');
    if (Math.abs(num(o, comp[1].col + S.rowOf(y.index)) - 36) > 1e-9 || num(o, comp[2].col + S.rowOf(y.index)) !== 8) bad.push('own ingredient');
    if (S.nutSlots.length && num(o, MINE.nutCol(S.nutSlots[0]) + S.rowOf(y.index)) !== 3) bad.push('own nutrient');
    for (const no of [{ p: 0 }, { p: 100 }, { p: 'x' }, { from: at }, { from: 99999 }, { sd: { A: 1 } }, { sd: { [comp[1].col]: '=1' } }, { sd: null }]) { const m = zOf(from, 80, dev); Object.assign(m.ings[0].z, no); if (MINE.check(m, S, comp)) bad.push('check accepts ' + JSON.stringify(no)); }
    report(`${id}: Z-score of any ingredient`, !bad.length, `${same0} columns as the workbook's corn, ${tried} feeds, ${+plain.s.cost.toPrecision(6)} → at 90% ${at90.s.status === 'Optimal' ? +at90.s.cost.toPrecision(6) : at90.s.status}${bad.length ? '; ' + bad.length + ' ' + bad.slice(0, 8).join(', ') : ''}`);
  }
}
// The deviations of the published tables (tools/desvios.mjs), worked out here from the figures as printed: { column: deviation } of a library feed, and the
// nutrients the chosen requirements have a minimum for. `own` = the workbook's, which come first.
const devs = async (id) => {
  const T = await import('../tools/desvios.mjs'), { FEEDS } = await import('../js/desvios.js'), { feeds } = JSON.parse(read('fixtures/desvios.json')), kin = { lucro: 'frango', gatos: 'caes' }[id] ?? id, S = SPECIES[id];
  const cols = T.COLS[kin].split(' ').map((x) => x.split(':')), of = new Map(FEEDS[kin].split(' ').map((x) => x.split(':')).map(([i, k]) => [+i, k]));
  return { cols, of, sd: (get, index, own = {}) => { const f = feeds[of.get(index)], out = {}; if (f) for (const [c, n] of cols) { const mean = Number(get('Ingredientes', c + S.rowOf(index))) || 0, x = T.pick(f, n); if (x && mean > 0) { const d = (mean * Math.min(100, Math.round((1000 * x[1]) / x[0]) / 10)) / 100; if (d) out[c] = d; } } return { ...out, ...own }; },
    asked: (p) => (c) => [...p.marginCols()].some(([fr, x]) => { const a = 'C' + (fr - (S.nutOff ?? 2)); return x.col === c && (Number(p.book.get('Nutrientes', a)) > 0 || String(p.book.raw('Nutrientes', a)?.[0])[0] === '='); }) };
};
if (part(32)) { // broilers: the three ways of formulating (js/zscore.js), least cost and maximum profit
  const { compareModes } = await import('../js/run.js'), { bookSd, normsdist, okRisk } = await import('../js/zscore.js'), { normsinv } = await import('../engine/xl.js'), { withProfit } = await import('../engine/lucro.js'), highs = await loadHighs(), F = 'Formular', I = 'Ingredientes';
  { const bad = [[0, 0.5], [1, 0.841344746068543], [-1.959963984540054, 0.025], [1.6448536269514722, 0.95], [6, 1 - 9.865876450377018e-10]].filter(([x, y]) => Math.abs(normsdist(x) - y) > 1e-13); for (const p of [0.01, 0.3, 0.84, 0.99]) if (Math.abs(normsdist(normsinv(p)) - p) > 1e-9) bad.push(p); report('normal distribution', !bad.length, bad.join()); }
  for (const id of ['frango', 'lucro']) {
    const S = SPECIES[id], book = JSON.parse(read('../' + S.book)), j = S.patch ? withProfit(book, JSON.parse(read('../' + S.patch))) : book, base = new S.Engine(j, null).book, g = (s, a) => base.get(s, a), bad = [], how = {}, close = (a, b, t = 1e-7) => Math.abs(a - b) <= t * Math.max(1, Math.abs(b));
    const ings = []; for (let r = 5; r < 35; r++) { const index = g(I, 'B' + r); if (index > 1) ings.push({ index, cost: S.examplePrices?.[index] ?? g(I, 'C' + r), min: g(I, 'D' + r) ?? 0, max: g(I, 'E' + r) ?? 100 }); }
    const calc = Object.fromEntries(Object.entries(S.CALCS).map(([col, c]) => [col, Object.fromEntries(c.fields.map((f) => [f.id, f.def ?? g(c.sheet, f.cell) ?? 0]))]));
    const st = { species: id, set: S.DEFAULT_SET, calc, ...S.defaults(g), ingredients: ings }, go = (x) => run(j, highs, { ...st, ...x }), val = ({ s }) => (id === 'lucro' ? -s.profit?.value : s.cost); // lower is better in both
    const plainList = ings.filter((x) => x.index !== 299 && x.index !== 301), risk = (mode, p) => ({ risk: { mode, p } });
    const D = await devs(id), bookRow = (i) => { const r = { 56: 344, 81: 346, 62: 348 }[i], out = {}; if (r) for (const [a, [v]] of Object.entries(j.sheets[I])) if (a.endsWith(String(r)) && /^[A-Z]+\d{3}$/.test(a) && !/^[A-F]\d/.test(a) && typeof v === 'number' && v) out[a.slice(0, -3)] = v; return out; }, dev = (i) => D.sd(g, i, bookRow(i));
    // the deviations read are the workbook's rows 344, 346 and 348, and the published tables' for the rest
    for (const x of plainList) { const a = bookSd(base, S, x.index) ?? {}, b = dev(x.index); if (Object.keys(a).sort().join() !== Object.keys(b).sort().join() || Object.keys(b).some((c) => !close(a[c], b[c], 1e-5))) bad.push('deviations of ' + x.index); }
    for (const [i, r] of [[56, 344], [81, 346], [62, 348]]) { const sd = bookSd(base, S, i); if (sd.H !== j.sheets[I]['H' + r][0] || sd.BQ || sd.E || !(Object.keys(sd).length >= 12)) bad.push('deviations of ' + i); }
    { const mins = new Set(new S.Engine(j, null).pairs().filter(([a, , , b]) => a === 'I' && b === 'J').map((x) => x[1])); const cols = new S.Engine(j, null).marginCols(); for (let r = 8; r <= 173; r++) if (cols.has(r) !== (mins.has(r) && ![12, 73].includes(r))) bad.push('row ' + r); }
    // conventional: what the site gave before; at 50% the three are the same
    const old = run(j, highs, { ...st, risk: undefined }), now = go({}); if (JSON.stringify(old.s) !== JSON.stringify(now.s)) bad.push('conventional changed');
    for (const m of ['mean', 'ing', 'feed']) if (!close(val(go({ ingredients: plainList, ...risk(m, 50) })), val(go({ ingredients: plainList })), 1e-9)) bad.push('50% ' + m);
    // Z-score of the ingredients: the workbook's own Z-score feeds, put on the list by hand at the same probability, and the tables' deviations typed into the library
    for (const p of [75, 95]) { const twin = { 56: 299, 81: 301, 62: 303 }, list = plainList.map((x) => ({ ...x, index: twin[x.index] ?? x.index }));
      const hand = run(j, highs, { ...st, prob: [p, p, p], ingredients: list }, (P) => { const asked = D.asked(P); for (const x of plainList) for (const [c, d] of Object.entries(D.sd(g, x.index))) if (asked(c) && !(c in bookRow(x.index))) P.set(I, c + S.rowOf(twin[x.index] ?? x.index), Math.max(0, g(I, c + S.rowOf(x.index)) - normsinv(p / 100) * d)); }), auto = go(risk('ing', p)); if (!close(val(auto), val(hand), 1e-9)) bad.push(`ingredients ${p}%: ${val(auto)}, by hand ${val(hand)}`); }
    // the example holds corn and soybean meal twice, plain and with the Z-score: they count once
    for (const m of ['mean', 'ing', 'feed']) if (!close(val(go(risk(m, 84))), val(go({ ingredients: plainList, ...risk(m, 84) })), 1e-9)) bad.push('repeated feeds ' + m);
    // every table: conventional <= whole feed <= ingredients; the margin worked out here, apart from the engine; the probability is the one asked for
    const devOf = new Map(plainList.map((x) => [x.index, dev(x.index)])), sets = id === 'frango' ? S.GROUPS.flatMap((x) => x.cols) : ['L', 'W', 'AM']; let least = 1, most = 0, tight = 0;
    for (const set of sets) {
      const a = compareModes(j, highs, { ...st, set, risk: { mode: 'none', p: 84 } }), { p: P, s } = go({ set, ...risk('feed', 84) }); how[a.map((x) => x.status[0]).join('')] = (how[a.map((x) => x.status[0]).join('')] ?? 0) + 1;
      const v = a.map((x) => (x.status === 'Optimal' ? (id === 'lucro' ? -x.profit : x.cost) : Infinity)); if (v[0] > v[1] + 1e-6 || v[0] > v[2] + 1e-6) bad.push(`${set}: conventional ${v}`); if (v[2] > v[1] * (1 + 1e-9 * Math.sign(v[1])) + 1e-6) bad.push(`${set}: feed ${v[2]} above ingredients ${v[1]}`);
      if (s.status !== 'Optimal') continue;
      if (s.check.length) bad.push(`${set} check: ${s.check[0]}`);
      if (a[2].chance < 0.84 - 1e-7) bad.push(`${set}: ${a[2].chance}`); if (a[1].status === 'Optimal' && a[1].chance < 0.84 - 1e-7) bad.push(`${set} ingredients: ${a[1].chance}`);
      least = Math.min(least, a[2].chance); most = Math.max(most, a[2].chance); if (close(a[2].chance, 0.84, 1e-6)) tight++;
      const Z = normsinv(0.84), E = (i) => s.E[ings.findIndex((x) => x.index === i)];
      for (const [fr, col] of [[8, 'G'], [9, 'H'], [10, 'I'], [11, 'J'], [13, 'L'], [18, 'Q'], [20, 'S'], [21, 'T']]) { const m = Z * Math.hypot(...plainList.map((x) => E(x.index) * (devOf.get(x.index)[col] ?? 0))) / 100; if (P.num(F, 'I' + fr) <= 0 ? fr in s.margins : !close(s.margins[fr], m, 1e-5)) bad.push(`${set} margin ${fr}: ${s.margins[fr]}, ${m}`); /* a table without this minimum needs no margin */ if (P.num(F, 'I' + fr) > 0 && P.num(F, 'J' + fr) - m < P.num(F, 'I' + fr) - 1e-6 * Math.max(1, P.num(F, 'I' + fr))) bad.push(`${set} row ${fr} below`); }
    }
    // the optimum: no feasible formula near it is cheaper. Random mixes of the answer with other formulas that hold the margins never cost less
    if (id === 'frango') {
      const best = go(risk('feed', 90)), others = [75.5, 92, 95, 97].map((p) => go(risk('feed', p > 90 ? p : 90.5))).concat(go(risk('ing', 90)), go({ ...risk('feed', 90), ingredients: ings.map((x) => ({ ...x, cost: x.cost * (1 + (x.index % 7) / 10) })) }));
      for (const o of others) if (o.s.status === 'Optimal') { const c = o.s.E.reduce((t, e, i) => t + e * (ings[i]?.cost ?? 0), 0); if (c < best.s.cost - 1e-7 * best.s.cost) bad.push(`cheaper formula ${c}, ${best.s.cost}`); }
      // more probability never costs less
      const up = [50, 60, 75, 84, 90, 95, 99].map((p) => go(risk('feed', p)).s.cost); if (up.some((c, k) => k && c < up[k - 1] - 1e-7)) bad.push('cost falls with the probability ' + up);
      // skin colour, phytase, the Costs tab
      const skin = go({ skin: 'Medium1', ...risk('feed', 84) }); if (skin.s.status !== 'Optimal' || skin.s.check.length) bad.push('skin ' + skin.s.status + skin.s.check?.[0]);
      const x = { ...st, ...risk('feed', 84) }, b0 = costOf(run(j, highs, x), x), d = stricter(j, highs, x, 9, 'min'); if (!(d >= b0 - 1e-7)) bad.push('stricter');
      const k = ings.findIndex((y) => y.index === 91), r0 = run(j, highs, x); if (r0.s.E[k] < 1e-9) { const it = enteringPrice(j, highs, x, k, guessPrice(r0.s, k, x)); let q; do q = it.next(); while (!q.done); if (q.value != null) { const at = (c) => run(j, highs, { ...x, ingredients: ings.map((y, i) => (i === k ? { ...y, cost: c } : y)) }).s.E[k] > 1e-6; if (!at(q.value * 0.98) || at(q.value * 1.02)) bad.push('entering price ' + q.value); } }
      // no formula: the diagnosis counts the margin
      const no = { ...st, ...risk('feed', 99), ingredients: plainList.filter((y) => ![67].includes(y.index)) }, n = run(j, highs, no); if (n.s.status === 'Optimal') bad.push('meant to have no formula'); else { const dg = n.p.diagnose(n.s.model); if (!dg.rows?.includes(8) || dg.rows.includes(38) || !(n.p.num(F, 'J8') - dg.margins[8] < n.p.num(F, 'I8'))) bad.push('diagnosis ' + JSON.stringify(dg.rows)); /* the energy, less its margin, is not enough; the total is never what is short */ const few = run(j, highs, { ...st, ingredients: plainList.map((y) => ({ ...y, max: 5 })) }); if (few.p.diagnose(few.s.model).total !== 5 * plainList.length) bad.push('limits below 100%'); }
    }
    // the user's own deviations: the three workbook figures typed by hand give the same answer; one more nutrient (lysine) costs more or the same
    const at = MINE.newIndex(S, g, MINE.empty()), own = (sd) => ({ custom: { ings: [{ index: at, name: 'Z', v: {}, z: { from: 81, p: 60, sd } }], nuts: [] }, ingredients: plainList.map((x) => (x.index === 81 ? { ...x, index: at } : x)) }), sd = bookSd(base, S, 81);
    for (const m of ['mean', 'ing', 'feed']) { const a = go({ ...own(sd), ...risk(m, 84) }), b = go(risk(m, 84)), c = go({ ...own({ ...sd, Q: 3 * sd.Q }), ...risk(m, 84) }); if (!close(val(a), val(b), 1e-7)) bad.push(`own deviations ${m}: ${val(a)}, ${val(b)}`); if (m === 'mean' ? !close(val(c), val(b), 1e-7) : !(val(c) >= val(b) - 1e-7) || close(val(c), val(b), 1e-9)) bad.push(`lysine ${m}: ${val(c)}, ${val(b)}`); }
    // links and what was saved before
    const link = (x) => JSON.parse(JSON.stringify(S.encode(x))); if ('r' in link(st) || S.decode(link(st)).risk.mode !== 'none' || S.decode(link({ ...st, ...risk('feed', 84) })).risk.p !== 84 || S.upgrade({ ...st, risk: undefined }).risk.mode !== 'none') bad.push('links');
    for (const r of [['x', 75], ['feed', 20], ['feed', '75'], 5, ['mean', 75]]) if (S.decode({ ...link(st), r }) !== false) bad.push('link accepts ' + r); if (okRisk({ mode: 'feed', p: NaN })) bad.push('NaN');
    report(`${id}: conventional, Z-score of the ingredients and of the whole feed`, !bad.length, `${sets.length} tables ${JSON.stringify(how)}, at 84% the lowest probability is ${least.toFixed(6)} to ${most.toFixed(6)} (${tight} on the limit)${bad.length ? '; ' + bad.length + ' ' + bad.slice(0, 10).join(', ') : ''}`);
  }
}
if (part(33)) { // the three ways of formulating, every other animal with Z-score feeds
  const { compareModes } = await import('../js/run.js'), { bookSd } = await import('../js/zscore.js'), { normsinv } = await import('../engine/xl.js'), { COLS } = await import('../tools/zscore.mjs'), highs = await loadHighs(), F = 'Formular', I = 'Ingredientes';
  const fr = JSON.parse(read('../engine/frango.json')).sheets[I], FROM = { me: 'G', cp: 'H', ca: 'I', k: 'L', na: 'M', cl: 'N', dm: 'AQ', ee: 'AR', st: 'AV', cf: 'AW', ndf: 'AX', adf: 'AY', ash: 'BD', p: 'BE', mg: 'BH', s: 'BI', ge: 'CI', phy: 'CX' };
  const MEAN_DM = ['leite', 'leitelucro', 'corte', 'equinos'], LOW_FAT = ['caes', 'gatos', 'coelhos', 'avestruz'], Z = normsinv(0.84);
  for (const [id, feeds] of Object.entries(Z_FEEDS)) {
    const S = SPECIES[id], j = JSON.parse(read('../' + S.book)), base = new S.Engine(j, null).book, g = (s, a) => base.get(s, a), scale = S.limitScale ?? 1, bad = [], how = {}, close = (a, b, t = 1e-7) => Math.abs(a - b) <= t * Math.max(1, Math.abs(b)), n = (b, a) => Number(b.get(I, a)) || 0;
    let ings = []; for (let r = 5; r < 5 + (S.maxIngs ?? 30); r++) { const saved = g(I, 'B' + r), index = saved > 1 ? S.listIndex?.(r, saved) ?? saved : saved; if (S.isFeed ? S.isFeed(index) : index > 1) ings.push({ index, cost: S.examplePrices?.[index] ?? g(I, 'C' + r), min: (g(I, 'D' + r) ?? 0) * scale, max: (g(I, 'E' + r) ?? S.defMax / scale) * scale }); }
    const lacks = ings.length; for (const x of feeds.slice(0, 2)) if (!ings.some((y) => y.index === x) && ings.length < (S.maxIngs ?? 30)) ings.push({ index: x, cost: x === feeds[0] ? 1 : 2, min: 0, max: S.defMax });
    const calc = Object.fromEntries(Object.entries(S.CALCS).map(([col, c]) => [col, Object.fromEntries(c.fields.map((f) => [f.id, f.def ?? g(c.sheet, f.cell) ?? 0]))]));
    const st = { species: id, set: S.DEFAULT_SET, calc, ...S.defaults(g), ingredients: ings }, risk = (mode, p) => ({ risk: { mode, p } }), go = (x) => run(j, highs, { ...st, ...x }), val = (r, x = st) => (r.s.status !== 'Optimal' ? Infinity : r.s.profit ? -r.s.profit.value : costOf(r, { ...st, ...x }));
    if (st.risk.mode !== 'none' || S.zFeeds.map((x) => x[0]).join() !== feeds.join()) bad.push('defaults');
    // the deviations: those of the broiler workbook, in this library's units; no dry matter where it is the intake; the fat's sign
    const at = COLS[id === 'gatos' ? 'caes' : id].split(' ').map((x) => x.split(':')), want = feeds.map((x, k) => Object.fromEntries(at.flatMap(([key, c, f]) => { const d = fr[FROM[key] + (344 + 2 * k)]?.[1]; return d && n(base, c + S.rowOf(x)) && !(key === 'dm' && MEAN_DM.includes(id)) ? [[c, +((LOW_FAT.includes(id) ? Math.abs(d) : d) * f).toPrecision(12)]] : []; })));
    const D = await devs(id), dev = new Map([...new Set([...feeds, ...ings.map((x) => x.index)])].map((x) => [x, D.sd(g, x, want[feeds.indexOf(x)])])), withSd = ings.filter((x) => Object.keys(dev.get(x.index)).length).length; // and the published tables' for the rest
    for (const [x, b] of dev) { const sd = bookSd(base, S, x) ?? {}; if (Object.keys(sd).sort().join() !== Object.keys(b).sort().join() || Object.entries(sd).some(([c, d]) => !close(d, b[c], 1e-5))) bad.push(`deviations of ${x}`); }
    // conventional: the same with and without the option
    if (JSON.stringify(run(j, highs, { ...st, risk: undefined }).s) !== JSON.stringify(go({}).s)) bad.push('conventional changed');
    const plain = go({}); for (const m of ['mean', 'ing', 'feed']) if (!close(val(go(risk(m, 50))), val(plain), 1e-7)) bad.push(`50% ${m}: ${val(go(risk(m, 50)))}, ${val(plain)}`);
    // Z-score of the ingredients: what the formulation reads is the mean less z deviations, never below zero
    { const p = new S.Engine(j, null); configure(p, { ...st, ...risk('ing', 84) }); const asked = D.asked(p); ings.forEach(({ index: x }, i) => { const own = want[feeds.indexOf(x)] ?? {}; for (const c of new Set([...at, ...D.cols].flatMap(([a, b]) => (/^[A-Z]+$/.test(a) ? a : b)))) { if (['caes', 'gatos'].includes(id) && c === 'H') continue; const m = n(base, c + S.rowOf(x)), w = Math.max(0, m - Z * (c in own || S.zEnergy === 'calc' || asked(c) ? dev.get(x)[c] ?? 0 : 0)); if (!close(n(p.book, c + (5 + i)), w, 1e-5)) bad.push(`ingredients ${c} of ${x}: ${n(p.book, c + (5 + i))}, ${w}`); } }); }
    // the feed's margin, worked out here: protein, calcium and phosphorus; and the energy of dogs and cats, from the sheet's own formula one deviation below
    const engine = new S.Engine(j, null), cols = engine.marginCols(), rows = [...cols].flatMap(([r, { col, per }]) => { const a = at.find(([key, c]) => c === col && ['cp', 'ca', 'p', 'k', 'na'].includes(key)); return a ? [[r, ings.map((x) => (dev.get(x.index)[col] ?? 0) / per)]] : []; });
    if (['caes', 'gatos'].includes(id)) { const b = new S.Engine(j, null).book, H = (x) => n(b, 'H' + S.rowOf(x)); const low = new S.Engine(j, null); configure(low, { ...st, ...risk('ing', 84) }); rows.push([9, ings.map(({ index: x }) => { const d = dev.get(x), h = H(x), was = Object.keys(d).map((c) => [c, n(b, c + S.rowOf(x))]); for (const [c, v] of was) b.set(I, c + S.rowOf(x), Math.max(0, v - d[c])); return (h - H(x)) / 1000; })]); ings.forEach(({ index: x }, i) => { for (const [c, v] of Object.keys(dev.get(x)).map((c) => [c, n(base, c + S.rowOf(x))])) b.set(I, c + S.rowOf(x), v); const w = H(x) - Z * Math.abs(rows.at(-1)[1][i]) * 1000; if (!close(n(low.book, 'H' + (5 + i)), w, 1e-6)) bad.push(`ingredients energy of ${x}: ${n(low.book, 'H' + (5 + i))}, ${w}`); }); }
    if (rows.length < 3) bad.push('rows ' + rows.length);
    const all = S.GROUPS.flatMap((x) => x.cols), step = Math.ceil(all.length / 16), sets = all.filter((_, k) => k % step === 0); if (!sets.includes(S.DEFAULT_SET)) sets.push(S.DEFAULT_SET);
    let least = 1, leastIng = 1, tight = 0, used = 0, slowest = 0; const t0 = Date.now();
    for (const set of sets) {
      const x = { set, ...risk('feed', 84) }, a = compareModes(j, highs, { ...st, ...x }), t1 = Date.now(), { p: P, s } = go(x), key = a.map((y) => y.status[0]).join(''); slowest = Math.max(slowest, Date.now() - t1); how[key] = (how[key] ?? 0) + 1;
      const v = a.map((y) => (y.status === 'Optimal' ? (y.profit != null ? -y.profit : y.cost) : Infinity)); if (v[0] > v[2] + 1e-6 * Math.abs(v[2])) bad.push(`${set}: conventional ${v}`);
      // the ingredients' margins add up to more than the feed's; beef: the degradable protein asked for follows the protein given, so it rises again at the means
      if (a[1].chance != null) { leastIng = Math.min(leastIng, a[1].chance); if (a[1].chance < (id === 'corte' ? 0.5 : 0.84 - 1e-5)) bad.push(`${set}: ingredients ${a[1].chance} ${a[1].fr}`); }
      if (s.status !== 'Optimal') continue;
      const c0 = go({ set }).s.check; if (s.check.length > c0.length) bad.push(`${set} check: ${s.check[0]}`);
      if (a[2].chance != null) { least = Math.min(least, a[2].chance); if (a[2].chance < 0.84 - 1e-5) bad.push(`${set}: ${a[2].chance} ${a[2].fr}`); if (close(a[2].chance, 0.84, 1e-5)) tight++; }
      const E = ings.map((_, i) => s.E[i]); if (E.some((e) => e > 1e-6)) used++;
      for (const [r, sd] of rows) { const m = Z * Math.hypot(...sd.map((d, k) => d * E[k])), I0 = P.num(F, 'I' + r); if (!(r in s.margins)) { if (I0 > 0 && m > 1e-9) bad.push(`${set} no margin ${r}`); continue; } if (!close(s.margins[r], m, 1e-5)) bad.push(`${set} margin ${r}: ${s.margins[r]}, ${m}`); if (P.num(F, 'J' + r) - m < I0 - 1e-6 * Math.max(1, I0)) bad.push(`${set} row ${r} below`); }
      if (MEAN_DM.includes(id) && a[1].E) { const dm = a[1].E.reduce((t, e, i) => t + (e && ings[i] ? e : 0) * n(base, 'G' + S.rowOf(ings[i]?.index ?? 1)), 0), q = new S.Engine(j, null); configure(q, { ...st, set }); if (dm > q.num(F, 'K8') * 1.001 + 1e-6 && q.num(F, 'K8') > 0) bad.push(`${set}: dry matter ${dm}, most ${q.num(F, 'K8')}`); }
    }
    // the optimum: other formulas that hold the margins never cost less; more probability never costs less
    const best = go(risk('feed', 90)); if (best.s.status === 'Optimal' && !best.s.profit) for (const o of [go(risk('feed', 95)), go({ ...risk('feed', 90), ingredients: ings.map((x) => ({ ...x, cost: x.cost * (1 + (x.index % 7) / 10) })) })]) if (o.s.status === 'Optimal') { const c = (s) => s.E.reduce((t, e, i) => t + e * (ings[i]?.cost ?? 0), 0); if (c(o.s) < c(best.s) * (1 - 1e-6)) bad.push(`cheaper formula ${c(o.s)}, ${c(best.s)}`); }
    const up = [50, 75, 84, 95, 99].map((p) => val(go(risk('feed', p)))); if (up.some((c, k) => k && c < up[k - 1] - 1e-6 * Math.abs(c))) bad.push('cost falls with the probability ' + up);
    // the user's own deviations of a feed without any: the margin is theirs
    { const E = plain.s.E, k = E.reduce((a, e, i) => (ings[i] && !feeds.includes(ings[i].index) && ings[i].index !== S.milk && cpOf(i) > 0 && e > (E[a] ?? 0) ? i : a), -1), row = rows.find(([r]) => cols.get(r)?.col === at.find((x) => x[0] === 'cp')[1])?.[0];
      function cpOf(i) { return n(base, at.find((x) => x[0] === 'cp')[1] + S.rowOf(ings[i].index)); }
      if (k >= 0 && row) { const { col, per } = cols.get(row), d = cpOf(k) * 0.05, zi = MINE.newIndex(S, g, MINE.empty()), x = { ...risk('feed', 84), custom: { ings: [{ index: zi, name: 'Z', v: {}, z: { from: ings[k].index, p: 60, sd: { [col]: d } } }], nuts: [] }, ingredients: ings.map((y, i) => (i === k ? { ...y, index: zi } : y)) }, o = go(x);
        if (o.s.status === 'Optimal' && o.s.margins[row] != null) { const w = Z * Math.hypot((d / per) * o.s.E[k], ...ings.map((y, i) => (i === k ? 0 : ((dev.get(y.index)[col] ?? 0) / per) * o.s.E[i]))); if (!close(o.s.margins[row], w, 1e-5)) bad.push(`own deviation ${o.s.margins[row]}, ${w}`); } } }
    // no formula: the diagnosis counts the margin and names real shortages
    { const few = { ...risk('feed', 95), ingredients: ings.filter((x) => feeds.includes(x.index)) }, o = go(few); if (o.s.status === 'Optimal') bad.push('meant to have no formula'); else { const d = o.p.diagnose(o.s.model); if (!d.rows?.length && d.total == null && !d.bounds) bad.push('diagnosis ' + JSON.stringify(d).slice(0, 80)); if (d.rows?.length && !d.margins) bad.push('diagnosis without margins'); } }
    const link = (x) => JSON.parse(JSON.stringify({ s: st.set, ...S.encode(x) })); if ('r' in link(st) || S.decode(link(st)).risk.mode !== 'none' || S.decode(link({ ...st, ...risk('feed', 84) })).risk.p !== 84 || S.decode({ ...link(st), z: undefined }).risk.mode !== 'none' || S.upgrade({ ...st, risk: undefined }).risk.mode !== 'none') bad.push('links');
    for (const r of [['x', 75], ['feed', 20], ['mean', 75], 5]) if (S.decode({ ...link(st), r }) !== false) bad.push('link accepts ' + r);
    report(`${id}: conventional, Z-score of the ingredients and of the whole feed`, !bad.length, `${sets.length} tables ${JSON.stringify(how)}, ${withSd} of ${ings.length} ingredients with deviations, used in ${used}${lacks < ings.length ? ' (corn or soybean meal added)' : ''}, at 84% the lowest probability is ${least.toFixed(6)} (${tight} on the limit) and ${leastIng.toFixed(4)} with that of the ingredients, slowest ${slowest} ms, ${Date.now() - t0} ms${bad.length ? '; ' + bad.length + ' ' + bad.slice(0, 10).join(', ') : ''}`);
  }
}
if (part(36)) { // the three ways of formulating, the supplements (js/zscore.js, S.cvs)
  const { compareModes } = await import('../js/run.js'), { bookSd } = await import('../js/zscore.js'), { normsinv } = await import('../engine/xl.js'), highs = await loadHighs(), I = 'Ingredientes', F = 'Formular', Z = normsinv(0.84);
  const PUB = { 3: { I: 11.3 / 387 }, 5: { I: 11.3 / 387 }, 18: { K: 15.32 / 380, L: 60.8 / 585 }, 25: { I: 13.5 / 239, J: 7.2 / 170 }, 27: { I: 15.7 / 173, J: 13.3 / 222 }, 33: { I: 8.5 / 306, J: 4.2 / 182 }, 42: { I: 29.4 / 367, J: 22.7 / 173 } }; // INRAE-CIRAD-AFZ
  for (const [a, b, k] of [[26, 28, 27], [30, 35, 33], [41, 44, 42]]) for (let i = a; i <= b; i++) PUB[i] = PUB[k]; // the grades of a series
  for (const [id, first, last] of [['mineral', 10, 29], ['vitaminico', 10, 24], ['minvit', 10, 39]]) {
    const S = SPECIES[id], j = JSON.parse(read('../' + S.book)), base = new S.Engine(j, null).book, g = (s, a) => base.get(s, a), bad = [], close = (a, b, t = 1e-7) => Math.abs(a - b) <= t * Math.max(1, Math.abs(b));
    const ings = []; for (let r = 5; r < 5 + S.maxIngs; r++) { const index = g(I, 'B' + r); if (S.isFeed(index)) ings.push({ index, cost: S.examplePrices[index] ?? g(I, 'C' + r), min: (g(I, 'D' + r) ?? 0) * 100, max: (g(I, 'E' + r) ?? 1) * 100 }); }
    const calc = Object.fromEntries(Object.entries(S.CALCS).map(([col, c]) => [col, Object.fromEntries(c.fields.map((f) => [f.id, f.def ?? g(c.sheet, f.cell) ?? 0]))]));
    const st = { species: id, set: S.DEFAULT_SET, calc, ...S.defaults(g), ingredients: ings }, risk = (mode, p, cv = 5) => ({ risk: { mode, p, cv } }), go = (x) => run(j, highs, { ...st, ...x });
    if (st.risk.mode !== 'none' || st.risk.cv !== 5) bad.push('defaults');
    const mean = (i, fr) => Number(g(I, MINE.nutCol(fr) + S.rowOf(i))) || 0, cvOf = (i, fr, cv) => (id === 'vitaminico' ? null : PUB[i]?.[MINE.nutCol(fr)]) ?? cv / 100;
    // the deviations: the published ones, and the user's for the rest; none for the dry matter or the inert carrier
    for (const i of S.lib(g)) { const sd = bookSd(base, S, i, 7), want = Array.from({ length: last - first + 1 }, (_, k) => first + k).filter((fr) => mean(i, fr) > 0); if (Object.keys(sd).length !== want.length) bad.push(`deviations of ${i}`); if (PUB[i] || !S.cvs[i]) for (const fr of want) if (!close(sd[MINE.nutCol(fr)] / mean(i, fr), cvOf(i, fr, 7), 1e-4)) bad.push(`deviation of ${i}, row ${fr}`); }
    if (id !== 'vitaminico' && Object.keys(S.cvs).some((i) => !S.isFeed(+i) || Object.keys(S.cvs[i]).some((c) => !(Number(g(I, c + S.rowOf(+i))) > 0)))) bad.push('a published figure for a nutrient the source does not have');
    if (JSON.stringify(run(j, highs, { ...st, risk: undefined }).s) !== JSON.stringify(go({}).s)) bad.push('conventional changed');
    // every table: the mean, the margins worked out here, the probability, and the workbook's own check
    const list = [...ings]; if (id !== 'vitaminico') for (const [index, cost] of [[3, 0.3], [42, 1.5]]) if (!list.some((x) => x.index === index) && list.length < S.maxIngs) list.push({ index, cost, min: 1, max: 100 }); // two sources of the same element
    let n = 0, apart = 0, least = 1, slowest = 0;
    for (const set of S.GROUPS.flatMap((x) => x.cols)) for (const x of [{ ingredients: ings }, { ingredients: list }]) {
      const at = { ...st, ...x, set }, t0 = Date.now(), a = compareModes(j, highs, { ...at, ...risk('feed', 84) }), plain = go({ ...x, set }); slowest = Math.max(slowest, Date.now() - t0);
      if (plain.s.status !== 'Optimal') { if (a.some((y) => y.status === 'Optimal')) bad.push(`${set}: only with a margin`); continue; }
      n++; if (!close(a[0].cost, costOf(plain, at))) bad.push(`${set}: mean`);
      for (const m of ['ing', 'feed']) if (!close(costOf(go({ ...x, set, ...risk(m, 50) }), at), a[0].cost) || (id === 'vitaminico' && !close(costOf(go({ ...x, set, ...risk(m, 84, 0) }), at), a[0].cost))) bad.push(`${set}: ${m} without a margin`);
      if (a[2].status !== 'Optimal') { if (a[1].status === 'Optimal') bad.push(`${set}: only per ingredient`); continue; }
      if (a[1].status === 'Optimal' && a[2].cost > a[1].cost * (1 + 1e-7)) bad.push(`${set}: the whole costs more than the parts`); if (a[1].status === 'Optimal' && a[2].cost < a[1].cost * (1 - 1e-7)) apart++;
      if (a[2].cost < a[0].cost * (1 - 1e-9)) bad.push(`${set}: cheaper with a margin`);
      for (const k of [1, 2]) if (a[k].chance != null) { least = Math.min(least, a[k].chance); if (a[k].chance < 0.84 - 1e-5) bad.push(`${set}: ${a[k].mode} ${a[k].chance}`); }
      const { p, s } = go({ ...x, set, ...risk('feed', 84) }), low = go({ ...x, set, ...risk('ing', 84) }); if (s.check.length || low.s.check?.length) bad.push(`${set}: ${s.check[0] ?? low.s.check[0]}`);
      for (let fr = first; fr <= last; fr++) {
        const need = p.num(F, 'I' + fr); if (!(need > 0)) continue;
        const m = Z * Math.hypot(...x.ingredients.map((y, i) => s.E[i] * mean(y.index, fr) * cvOf(y.index, fr, 5))); if (!close(s.margins[fr], m, 1e-4)) bad.push(`${set} margin ${fr}: ${s.margins[fr]}, ${m}`);
        if (p.num(F, 'J' + fr) - m < need * (1 - 1e-5)) bad.push(`${set} row ${fr} below`);
        if (low.s.E) { const w = x.ingredients.reduce((t, y, i) => t + low.s.E[i] * mean(y.index, fr) * Math.max(0, 1 - Z * cvOf(y.index, fr, 5)), 0); if (!close(low.p.num(F, 'J' + fr), w, 1e-4)) bad.push(`${set} per ingredient ${fr}: ${low.p.num(F, 'J' + fr)}, ${w}`); }
      }
    }
    if (id !== 'vitaminico' && !apart) bad.push('two sources of one element should cost less for the whole');
    // more probability or more variation never costs less; the user's own deviations take the place of the others, in both ways and in the comparison
    for (const runs of [[50, 75, 84, 95, 99].map((p) => risk('feed', p)), [0, 3, 5, 10].map((cv) => risk('feed', 84, cv))]) { const c = runs.map((x) => costOf(go(x), st) ?? Infinity); if (c.some((v, k) => k && v < c[k - 1] * (1 - 1e-7))) bad.push('cost falls ' + c); }
    { const E = go({}).s.E, k = E.findIndex((e, i) => e > 1e-9 && ings[i] && !S.cvs[ings[i].index] && mean(ings[i].index, last) === 0 && [...Array(last - first)].some((_, q) => mean(ings[i].index, first + q) > 0)), fr = [...Array(last - first)].map((_, q) => first + q).find((q) => mean(ings[k].index, q) > 0), col = MINE.nutCol(fr), d = mean(ings[k].index, fr) * 0.2, zi = MINE.newIndex(S, g, MINE.empty());
      const own = { custom: { ings: [{ index: zi, name: 'Z', v: {}, z: { from: ings[k].index, p: 60, sd: { [col]: d } } }], nuts: [] }, ingredients: ings.map((y, i) => (i === k ? { ...y, index: zi } : y)) };
      const o = go({ ...own, ...risk('feed', 75) }), q = go({ ...own, ...risk('ing', 75) }), c = compareModes(j, highs, { ...st, ...own, ...risk('ing', 75) }), z = normsinv(0.75);
      if (o.s.status !== 'Optimal' || q.s.status !== 'Optimal') bad.push('own deviation: ' + o.s.status + q.s.status);
      else { if (!close(o.s.margins[fr], z * Math.hypot(...own.ingredients.map((y, i) => (i === k ? d : mean(y.index, fr) * cvOf(y.index, fr, 5)) * o.s.E[i])), 1e-4)) bad.push('own margin'); if (!close(Number(q.p.book.get(I, col + (5 + k))), mean(ings[k].index, fr) - z * d, 1e-9)) bad.push('own content'); if (c.some((y) => y.status !== 'Optimal') || c[1].chance < 0.75 - 1e-5 || !close(c[0].cost, costOf(go({}), st))) bad.push('own comparison'); } }
    // a source the user adds takes the coefficient too
    { const add = MINE.newIndex(S, g, MINE.empty()), col = MINE.nutCol([...Array(last - first)].map((_, q) => first + q).find((q) => go({}).p.num(F, 'I' + q) > 0)), x = { custom: { ings: [{ index: add, name: 'Fonte', v: { [col]: 1000 } }], nuts: [] }, ingredients: [...ings.slice(0, S.maxIngs - 1), { index: add, cost: 1, min: 0, max: 100 }], ...risk('ing', 84) }, { p } = go(x); if (!close(Number(p.book.get(I, col + S.rowOf(add))), 1000 * (1 - 0.05 * Z), 1e-9)) bad.push('added source'); p.unZ(); if (Number(p.book.get(I, col + S.rowOf(add))) !== 1000) bad.push('mean of the added source'); }
    const link = (x) => JSON.parse(JSON.stringify({ s: st.set, ...S.encode(x) })), back = S.decode(link({ ...st, ...risk('feed', 84, 8) })).risk;
    if ('r' in link(st) || back.p !== 84 || back.cv !== 8 || S.decode({ ...link(st), r: ['ing', 75] }).risk.cv !== 5 || S.upgrade({ ...st, risk: undefined }).risk.cv !== 5) bad.push('links');
    for (const r of [['x', 75], ['feed', 20], ['feed', 75, 90], ['feed', 75, 'a'], ['feed', 75, null], 5]) if (S.decode({ ...link(st), r }) !== false) bad.push('link accepts ' + r);
    report(`${id}: conventional, Z-score of the ingredients and of the whole supplement`, !bad.length, `${n} formulations, ${apart} cheaper for the whole, at 84% the lowest probability is ${least.toFixed(6)}, slowest ${slowest} ms${bad.length ? '; ' + bad.length + ' ' + bad.slice(0, 10).join(', ') : ''}`);
  }
}
if (part(35)) { // the published standard deviations: tests/fixtures/desvios.json -> js/desvios.js (tools/desvios.mjs)
  const T = await import('../tools/desvios.mjs'), { CV, NUTS } = await import('../js/desvios.js'), { feeds } = JSON.parse(read('fixtures/desvios.json')), bad = [], { js, maps } = T.build(false);
  if (js !== read('../js/desvios.js').toString()) bad.push('js/desvios.js is not what the tool writes');
  // figures read by eye in the book (pages 127 and 185 on) and on feedtables.com
  for (const [k, s, n, x] of [['milho', 'r', 'cp', [7.81, 0.86, 508]], ['milho', 'r', 'dm', [88.6, 1.85, 351]], ['milho', 'r', 'ee', [3.73, 0.29, 233]], ['milho', 'i', 'lys', [2.3, 0.2, 163]], ['milho', 'i', 'me', [3090, 120, 11]], ['milho', 'i', 'pt', [6.9, 0.8, 108]], ['sorgo', 'i', 'lys', [2.2, 0.4, 74]], ['sorgo', 'i', 'mc', [3.3, 0.6, 41]]]) if (JSON.stringify(feeds[k][s][n]) !== JSON.stringify(x)) bad.push(`${k} ${n} ${feeds[k][s][n]}`);
  const cv = (k, n) => CV[k][NUTS.indexOf(n)]; if (cv('milho', 'cp') !== 11 || cv('milho', 'lys') !== 8.7 || cv('quirera', 'trp') !== cv('quirera', 'cp') || Object.values(CV).flat().some((x) => !(x >= 0 && x <= 100))) bad.push('coefficients');
  // the broilers' library is the same book: the means read must be its own (another version of a feed, or its poor and rich grades, aside)
  const S = SPECIES.frango, I = JSON.parse(read('../' + S.book)).sheets.Ingredientes, at = { cp: 'H', ca: 'I', k: 'L', na: 'M', cl: 'N', dm: 'AQ', ee: 'AR', cf: 'AW', ndf: 'AX', adf: 'AY', p: 'BE', mg: 'BH', s: 'BI' }, off = []; let same = 0, near = 0;
  for (const [i, k] of Object.entries(maps.frango)) { const f = feeds[k].r; if (!f?.cp || Math.abs(I['H' + S.rowOf(+i)][0] - f.cp[0]) > 0.051) continue; for (const [n, c] of Object.entries(at)) if (f[n]) { const v = Number(I[c + S.rowOf(+i)]?.[0]); if (Math.abs(v - f[n][0]) <= 0.0051 + 0.001 * f[n][0]) same++; else { near++; off.push(`${i} ${k} ${n} ${v}/${f[n][0]}`); } } }
  if (same < 500 || near > same * 0.03) bad.push(`library means: ${near} differ, ${same} equal`);
  // every ingredient found is the feed it is said to be: its protein is near the table's (the tool leaves out the others), and no forage, oil or mineral is among them
  for (const [id, m] of Object.entries(maps)) { const names = new Map(T.libraryNames(id).map(([i, n]) => [i, T.plain(n)])); for (const i of Object.keys(m)) if (/silag|feno|\bhay\b|capim|pasture|oleo|\boil\b(?!.*(corn|meal|seed|grain))|gordura de|fosf|sulf|z.?score/.test(names.get(+i))) bad.push(`${id} ${names.get(+i)}`); }
  report('published standard deviations', !bad.length, `${Object.keys(CV).length} feeds, ${Object.entries(maps).map(([id, m]) => id + ' ' + Object.keys(m).length).join(', ')}; ${same} means equal to the broilers' library, ${near} not (${off.slice(0, 6).join('; ')})${bad.length ? '; ' + bad.slice(0, 10).join(', ') : ''}`);
}
if (part(21)) { // the BR-CORTE 2023 tables, written by tools/br-corte-2023.mjs
  const { Corte } = await import('../engine/corte.js'), cj = JSON.parse(read('../engine/corte.json')), rows = JSON.parse(read('./fixtures/br-corte-2023.json')), F = 'Formular', S = cj.sheets.BRCorte2023, bad = [];
  const colOf = (set) => Object.keys(S).find((a) => /^[A-Z]4$/.test(a) && S[a][0] === 'Nutrientes!' + set)[0], rowOf = (k) => Object.keys(S).find((a) => a[0] === 'A' && S[a][0] === k).slice(1);
  // The table for this animal when the diet meets it exactly: dry matter at its maximum, TDN and protein at their minimum
  const need = ({ set, kg, gain, week, milk, days }) => {
    const p = new Corte(cj, null), put = (s, a, v) => p.book.set(s, a, v); p.useRequirementColumn(set);
    put('Nutrientes', 'C2', kg); put('Nutrientes', 'E5', Math.round(gain * 1000));
    if (week) put('Nutrientes', 'E4', week); if (days) put('Nutrientes', 'AX184', days); if (milk) put('BRCorte2023', colOf(set) + rowOf('PL'), milk);
    put(F, 'J8', p.num('Nutrientes', 'D7')); put(F, 'J9', p.num(F, 'I9')); let cp = 900;
    for (let k = 0; k < 60; k++) { put(F, 'J10', cp); cp = p.num(F, 'I10'); }
    const from = { NDT: 9, PB: 10, Ca: 11, P: 12, PDR: 13, Mg: 16, Na: 17, K: 18, S: 19, Cu: 20, Zn: 21, Fe: 22, Mn: 23, Co: 25, Se: 26 }, alias = { EM: 'EMt', CMSl: 'CMSleite', CMSs: 'CMSsol' };
    return (k) => (from[k] ? p.num(F, 'I' + from[k]) : k === 'CMS' ? p.num(F, 'K8') : p.num('BRCorte2023', colOf(set) + rowOf(alias[k] ?? k)));
  };
  let n = 0; const same = (x, want, w) => { n++; const d = (want.split('.')[1] ?? '').length; if (!(Math.abs(x - +want) <= 0.5 * 10 ** -d + 0.008 * Math.abs(+want))) bad.push(`${w}: ${x.toFixed(d + 1)}, book ${want}`); };
  for (const r of rows) { const v = need(r); for (const k in r.want) same(v(k), r.want[k], `${r.set} ${r.kg} kg ${r.gain} ${k}`); }
  // chapter 11: maintenance and pregnancy of a 500 kg cow at 285 days, and the gain of open cows (tables 11.3 and 11.4, score 5)
  const c = need({ set: 'FE', kg: 500, gain: 0.2, days: 285 }); same(c('EMm'), '12.6', 'EMm'); same(c('EMgest'), '5.4', 'EMgest');
  for (const [g, el, pl] of [[0.2, '1.12', '20'], [0.5, '3.04', '43'], [0.8, '5.06', '64']]) { const o = need({ set: 'FG', kg: 500, gain: g }); same(o('ELg'), el, 'ELg'); same(o('PLg'), pl, 'PLg'); }
  const early = need({ set: 'FE', kg: 450, gain: 0.2, days: 135 }), late = need({ set: 'FE', kg: 450, gain: 0.2, days: 136 }), open = need({ set: 'FG', kg: 450, gain: 0.2 });
  if (Math.abs(early('Ca') - open('Ca')) > 1e-9 || Math.abs((late('Ca') - early('Ca')) / (0.2 * 11.7 * 0.45 / 0.568) - 1) > 1e-9 || early('CMS') !== open('CMS')) bad.push('minerals or intake from day 136');
  for (const set of ['EA', 'EK', 'FC', 'FG']) { const p = new Corte(cj, null); p.useRequirementColumn(set); for (const [r, v] of [[11, 44], [16, 4], [17, 65], [18, 20], [19, 4], [20, 40], [21, 500], [23, 1000], [24, 50], [26, 5]]) if (Math.abs(p.num(F, 'K' + r) / p.num(F, 'K8') / v - 1) > 1e-9) bad.push(`${set} maximum, row ${r}`); } // table 10.13, per kg of dry matter
  report('beef: BR-CORTE 2023 tables', rows.length === 65 && !bad.length, `${rows.length} animals of the book, ${n} figures${bad.length ? '; ' + bad.slice(0, 8).join(', ') : ''}`);
}
if (part(39)) { // the NASEM 2016 beef tables, written by tools/nasem-corte-2016.mjs, against the rows printed in MP391
  const { Corte } = await import('../engine/corte.js'), cj = JSON.parse(read('../engine/corte.json')), { rows } = JSON.parse(read('./fixtures/nasem-corte-2016.json')), F = 'Formular', S = cj.sheets.NASEM2016, bad = [];
  const colOf = (set) => Object.keys(S).find((a) => /^[A-Z]4$/.test(a) && S[a][0] === 'Nutrientes!' + set)[0], rowOf = (k) => Object.keys(S).find((a) => a[0] === 'A' && S[a][0] === k).slice(1), LB = 2.2, G = 454.54;
  let n = 0;
  for (const r of rows) {
    const p = new Corte(cj, null), put = (a, v) => p.book.set('Nutrientes', a, v), v = (k) => p.num('NASEM2016', colOf(r.set) + rowOf(k)), w = `table ${r.table} ${r.set} ${r.lb} lb`;
    p.useRequirementColumn(r.set); put('C2', r.lb / LB); put(r.set + '60', r.mature / LB); put(r.set + '61', 1); put('AX185', r.table === 4 ? 5 : 6); // MP391: condition 6 in tables 7 to 12
    if (r.gain) put('E5', (r.gain / LB) * 1000); if (r.month) { put('E4', (r.month * 30) / 7); put(r.set + '62', r.peak / LB); } if (r.days) { put('AX184', r.days); put('AX186', r.birth); }
    // MP391 takes the efficiency of the lightest animal of each block for the whole block; the site, the animal's own
    const eff = (lb) => Math.max(0.492, 0.834 - (0.00114 * lb * 478) / r.mature), CP = (v('PMt') - v('PMg') + v('PLg') / (r.low ? eff(r.low) : v('k'))) / 0.67 / G;
    if (Math.abs(v('k') - eff(r.lb)) > 1e-9 || Math.abs(p.num(F, 'I10') - v('PMt') / 0.67) > 1e-6) bad.push(`${w}: protein`);
    const got = { TDN: (p.num(F, 'I9') * LB), CP, Ca: p.num(F, 'I11') / G, P: p.num(F, 'I12') / G, DMI: p.num(F, 'K8') * LB, pct: v('NDTpct') };
    for (const k in r.want) { n++; const d = (r.want[k].split('.')[1] ?? '').length; if (!(Math.abs(got[k] - +r.want[k]) <= 0.5 * 10 ** -Math.max(d, { TDN: 2, CP: 2, Ca: 3, P: 3 }[k] ?? 1) + 0.006 * +r.want[k])) bad.push(`${w} ${k}: ${got[k].toFixed(3)}, printed ${r.want[k]}`); }
  }
  for (const set of ['FI', 'FS']) { const p = new Corte(cj, null); p.useRequirementColumn(set); p.book.set('Nutrientes', 'E5', 9000); if (!(p.num(F, 'I9') > 1.5 * p.num(F, 'K8'))) bad.push(`${set}: a gain out of reach has an answer`); }
  for (const set of ['FI', 'FU', 'FW', 'FY']) { const p = new Corte(cj, null); p.useRequirementColumn(set); const top = p.num(F, 'K8'); for (const [r, side, x] of [[16, 'I', { FI: 1, FU: 2 }[set] ?? 1.2], [20, 'I', 10], [20, 'K', 40], [21, 'I', 30], [21, 'K', 500], [23, 'I', set === 'FI' ? 20 : 40], [26, 'I', 0.1], [18, 'I', set === 'FU' ? 7 : 6], [24, 'I', 0.5], [25, 'I', 0.15], [22, 'I', 50]]) if (Math.abs(p.num(F, side + r) / top / x - 1) > 1e-9) bad.push(`${set} ${side}${r}: ${p.num(F, side + r) / top}`); }
  report('beef: NASEM 2016 tables', rows.length === 54 && !bad.length, `${rows.length} printed rows, ${n} figures${bad.length ? `; ${bad.length}: ` + bad.slice(0, 10).join(', ') : ''}`);
}
if (part(40)) { // the NASEM 2021 dairy tables, written by tools/nasem-leite-2021.mjs
  const { Leite } = await import('../engine/leite.js'), LE = SPECIES.leite, lj = JSON.parse(read('../engine/leite.json')), T = JSON.parse(read('./fixtures/nasem-leite-2021.json')), F = 'Formular', bad = []; let n = 0;
  const cols = LE.GROUPS.filter((g) => g.id.endsWith('21')).flatMap((g) => g.cols), near = (x, y, t, w) => { n++; if (!(Math.abs(x - y) <= t)) bad.push(`${w}: ${x} vs ${y}`); };
  const ROW = { CP: [10, 100], RDP: [11, 100], NDF: [12, 100], Ca: [14, 0.1], P: [15, 0.1], Mg: [16, 0.1], Na: [17, 0.1], K: [18, 0.1], S: [19, 0.1], A: [27, 1], D: [28, 1], E: [29, 1], Cl: [31, 0.1] }, TR = { Cu: 20, Zn: 21, Fe: 22, Mn: 23, I: 24, Co: 25, Se: 26 };
  // the book's equations: absorbed requirement of the class (its intake, weight, milk and pregnancy), in % of the dry matter; Na, Cl and K are absorbed almost whole
  const day = [240, 270, 0, 0, 0, 0, 0, 0, 0, 270];
  cols.forEach((set, i) => {
    const p = new Leite(lj, null); LE.configure(p, { set, maxIntake: LE.intakeOf(lj, set), ingredients: [] }); const v = (r) => p.num(F, 'I' + r), dm = T.intake[i], w = T.weight[i], m = T.milk[i], late = day[i] ? w / 715 : 0, g = i > 5 ? 0.85 : 0;
    near(p.num(F, 'K8'), dm, 1e-9, `${set} intake`); near(p.num(F, 'K13'), 50 * dm, 1e-6, `${set} fat`); near(p.num(F, 'K32'), 0.03 * dm, 1e-6, `${set} NPN`);
    for (const [k, [r, u]] of Object.entries(ROW)) near((v(r) / dm) * u, T[k][i], 1e-6 * T[k][i], `${set} ${k}`);
    for (const [k, r] of Object.entries(TR)) { n++; const x = v(r) / dm; if (!(x >= T.trace[k][0] - 1e-6 && x <= T.trace[k][1] + 1e-6)) bad.push(`${set} ${k}: ${x}`); }
    near(v(9) * 4.409 * 0.86 * (T.ME[i] ? 1 : 0.66), (T.ME[i] ?? T.NEL[i]) * dm, 1e-6 * dm, `${set} energy`);
    near((1.45 * dm + 1.4 * g + 1.4 * late + 0.4 * m) / dm / 10, T.Na[i], 0.02, `${set} Na, equation`); near((1.11 * dm + g + late + m) / dm / 10 / 0.92, T.Cl[i], 0.045, `${set} Cl, equation`);
    near(((m ? 0.2 : 0.07) * w + 2.5 * dm + 2.5 * g + 1.03 * late + 1.5 * m) / dm / 10, T.K[i], 0.08, `${set} K, equation`);
    if (LE.source(null, set) !== 'NASEM, 2021' || !LE.notInExcel(set)) bad.push(`${set}: source`);
  });
  report('dairy: NASEM 2021 tables', cols.length === 10 && !bad.length, `${cols.length} tables, ${n} figures${bad.length ? '; ' + bad.slice(0, 8).join(', ') : ''}`);
}
if (part(41)) { // the newer rabbit and ostrich tables, written by tools/coelhos-avestruz.mjs: each printed figure in its row, and the maximums held
  const fx = JSON.parse(read('./fixtures/coelhos-avestruz.json')), { tr } = await import('../js/i18n.js'), F = 'Formular', lo = (v) => (Array.isArray(v) ? v[0] : v);
  const { za14: Z, ia97: A } = fx.ostrich, LB = 2.2046226;
  // Formular row and the start of the workbook's name for it
  const ROW = {
    coelhos: { DE: [8, /^Energia Dig/], CP: [9, /^Prote/], Ca: [10, /^C[áa]lcio/], P: [11, /^F[óo]sforo Total/], K: [12, /^Pot/], Na: [13, /^S[óo]dio/], Cl: [14, /^Cloro/], Lys: [16, /^Lisina T/], MetCys: [18, /Cistina T/], Thr: [20, /^Treonina T/], fat: [30, /^Gordura/], starch: [32, /^Amido/], ADF: [35, /FDA/], Mn: [41, /^Mang/], Fe: [42, /^Ferro/], Cu: [43, /^Cobre/], Zn: [44, /^Zinco/], Se: [45, /^Sel/], Co: [46, /^Co/], I: [47, /^I/], choline: [53, /^Colina/], A: [54, /^Vitamina A/], D3: [55, /^Vitamina D/], E: [56, /^Vitamina E/], K3: [57, /K3/], B1: [58, /B1/], B2: [59, /B2/], niacin: [60, /Nicot/], pantothenic: [61, /Pantot/], B6: [62, /B6/], B12: [63, /B12/], folic: [64, /F[óo]lico/], biotin: [65, /Biotina/] },
    avestruz: { ME: [8, /^Energia Met/], CP: [9, /^Prote/], Ca: [10, /^C[áa]lcio/], aP: [11, /P Disp/], Na: [13, /^S[óo]dio/], Lys: [28, /^Lisina T/], Met: [29, /^Metionina T/], MetCys: [30, /Cistina T/], fat: [44, /^Gordura$/], CF: [49, /^Fibra Bruta/], NDF: [50, /FDN/], P: [57, /Total/], Mn: [61, /^Mang/], Cu: [63, /^Cobre/], Zn: [64, /^Zinco/], I: [67, /^I/], choline: [74, /COLINA/i], A: [75, /Vitamina A/], D3: [76, /D3/], E: [77, /Vitamina E/], B12: [84, /B12/] } };
  const iowa = (i) => ({ ME: lo(A.rows.ME[i]), Na: A.rows.Na[i], ...Object.fromEntries(['A', 'D3', 'E', 'choline', 'Cu', 'Zn', 'Mn', 'I'].map((q) => [q, A.perLb[q][i] * LB])), B12: (A.perLb.B12ug[i] * LB) / 1000 });
  const want = { // [minimums, maximums] of each table, in the order of the site's groups
    coelhos: fx.rabbits.tables.flatMap((t) => t.cols.map((c, i) => {
      const v = Object.fromEntries(Object.entries(t.rows).map(([q, x]) => [q, x[i]])), max = {}, min = { ...fx.rabbits.premix[t.premix[i]] };
      for (const q of ['DE', 'CP', 'ADF', 'Ca', 'P', 'K', 'Na', 'Cl', 'Lys', 'MetCys', 'Thr', 'fat']) if (v[q] != null) { min[q] = lo(v[q]); if (Array.isArray(v[q]) && q !== 'Lys' && q !== 'MetCys') max[q] = v[q][1]; }
      if (t.id === 'br19') min.MetCys = 0.46; if (t.id === 'pet10') { min.P = 0.4; max.P = 0.8; max.starch = 14; } if (v.starch) max.starch = v.starch[1];
      return [t.id, min, { starch: 17, Cu: 300, ...max }]; })),
    avestruz: [...Z.cols.map((c, i) => ['za14', { ...iowa(A.cols.indexOf(Z.restOf[i])), CP: Z.rows.CP[i] / 10, Lys: Z.rows.Lys[i] / 10, fat: Z.rows.fat[i] / 10, P: Z.rows.P[i] / 10, Ca: Z.rows.Ca[i][0] / 10 }, { fat: 10, Ca: Z.rows.Ca[i][1] / 10, CF: Z.rows.CFmax[i] / 10 }]),
      ...A.cols.map((c, i) => ['ia97', { ...iowa(i), ...Object.fromEntries(['CP', 'Lys', 'Met', 'MetCys', 'aP', 'Ca', 'CF', 'NDF'].map((q) => [q, lo(A.rows[q][i])])) }, { fat: 10, CF: A.rows.CF[i][1], ...(Array.isArray(A.rows.Ca[i]) ? { Ca: A.rows.Ca[i][1] } : {}) }])] };
  for (const id of ['coelhos', 'avestruz']) {
    const S = SPECIES[id], qj = JSON.parse(read(`../${S.book}`)), wb = new Book(qj), get = (s, a) => wb.get(s, a), bad = [], R = ROW[id], ings = []; let n = 0;
    for (const [q, [r, x]] of Object.entries(R)) if (!x.test(String(get(F, 'H' + r)).trim())) bad.push(`row of ${q}: ${get(F, 'H' + r)}`);
    for (let r = 5; r < 5 + S.maxIngs; r++) { const i = get('Ingredientes', 'B' + r); if (S.isFeed(i)) ings.push({ index: i, cost: get('Ingredientes', 'C' + r), min: get('Ingredientes', 'D' + r) ?? 0, max: get('Ingredientes', 'E' + r) ?? 100 }); }
    const base = { species: id, calc: {}, ingredients: ings, ...S.defaults(get) }, sets = S.GROUPS.slice(1).flatMap((g) => g.cols.map((c) => [g.id, c]));
    if (sets.length !== want[id].length) bad.push(`${sets.length} tables`);
    const one = new S.Engine(qj, highs); // one engine that goes from table to table, as in the site: no maximum of one may stay in the next
    want[id].forEach(([g, min, max], k) => {
      const [gid, set] = sets[k], { p, s } = run(qj, highs, { ...base, set }); if (gid !== g) bad.push(`${set} in ${gid}`);
      one.useRequirementColumn(set);
      for (let r = 8; r <= S.nutRows[1]; r++) {
        const q = Object.keys(R).find((x) => R[x][0] === r), x = p.num(F, 'I' + r), y = (q && min[q]) || 0; if (y) n++;
        if (Math.abs(x - y) > 1e-5 * Math.max(y, 1e-9)) bad.push(`${set} row ${r}: ${x}, printed ${y}`);
        const top = p.num(F, 'K' + r), t = q && max[q]; if (t) n++; if (t ? Math.abs(top - t) > 1e-9 : top && !S.noMax((a, b) => p.book.get(a, b), r)) bad.push(`${set} maximum ${r}: ${top}, printed ${t}`);
        if (t && S.noMax((a, b) => p.book.get(a, b), r)) bad.push(`${set} hides the maximum ${r}`);
        if (one.num(F, 'K' + r) !== top) bad.push(`${set} keeps another table's maximum ${r}`);
        if (s.status === 'Optimal' && (p.num(F, 'J' + r) < x * (1 - 1e-7) - 1e-9 || (t && p.num(F, 'J' + r) > t * (1 + 1e-7)))) bad.push(`${set} out of limits in ${r}: ${p.num(F, 'J' + r)}`);
      }
      if (s.status !== 'Optimal' || s.check.length) bad.push(`${set} ${s.status} ${s.check?.[0] ?? ''}`);
      if (!S.notInExcel(set) || ['pt', 'en', 'es'].some((l) => { const T = tr(l, id); return !T.g[g] || !T.sources[g] || !S.setNote(set, T, get, l).includes(T.notes[g]) || !/: [a-záéí]/.test(S.setNote(set, T, get, l)); })) bad.push(`texts of ${set}`);
    });
    const old = S.DEFAULT_SET; one.useRequirementColumn(old); const fresh1 = new S.Engine(qj, highs); fresh1.useRequirementColumn(old);
    for (let r = 8; r <= S.nutRows[1]; r++) if (one.num(F, 'K' + r) !== fresh1.num(F, 'K' + r)) bad.push(`back to ${old}: maximum ${r}`); if (one.pairs().length !== fresh1.pairs().length || S.notInExcel(old)) bad.push('back to the workbook');
    report(`${id}: newer tables`, !bad.length, `${sets.length} tables, ${n} figures${bad.length ? '; ' + bad.slice(0, 14).join(', ') : ''}`);
  }
}
if (part(22)) { // the tables of Rostagno et al., 2024, written by tools/rostagno-2024.mjs
  const S = SPECIES.suinos, { tables, minerals: M } = JSON.parse(read('./fixtures/rostagno-2024.json')), F = 'Formular', { tr } = await import('../js/i18n.js'), bad = [], cols = S.GROUPS.filter((g) => g.id.endsWith('24')).flatMap((g) => g.cols), b0 = new Book(json), get = (a) => b0.get('Nutrientes', a);
  const ROW = { CP: 10, Ca: 11, aP: 12, dP: 13, K: 15, Na: 16, Cl: 17, dCP: 18, Lys: 19, Met: 20, MetCys: 21, Thr: 22, Trp: 23, Arg: 24, Val: 26, Ile: 27, Leu: 28, His: 29, Phe: 30, PheTyr: 31, dNe: 43, LA: 47, tLys: 96, tMet: 97, tMetCys: 98, tThr: 99, tTrp: 100, tArg: 101, tVal: 103, tIle: 104, tLeu: 105, tHis: 106, tPhe: 107, tPheTyr: 108 }; // Formular
  let k = 0, n = 0, fixed = 0; const near = (x, y, t, w) => { n++; if (!(Math.abs(x - y) <= t)) bad.push(`${w}: ${x} vs ${y}`); };
  for (const t of tables) for (let i = 0; i < t.n; i++, k++) {
    const set = cols[k], daily = S.isDaily(set), w = `${t.table} ${set}`, sow = !!t.order, swap = SW2.swappedP(set);
    if (S.groupOf(set).id !== t.group) bad.push(`${w} is not ${t.group}`);
    const p = new PPFR(json, null); p.useRequirementColumn(set); const v = (r) => p.num(F, 'I' + r);
    for (const [q, r] of Object.entries(ROW)) if (t[q]) {
      const other = { ...(swap && { aP: 'dP', dP: 'aP' }), ...(t.table === '5.37' && { tMet: 'tMetCys', tMetCys: 'tMet' }) }, x = t[other[q] ?? q][i];
      if (v(r) !== x) { fixed++; if (!(t.table === '6.07' && ((q === 'PheTyr' && x === 19.28) || (q === 'CP' && x === 429)))) bad.push(`${w} ${q} ${v(r)}, book ${x}`); } else n++;
    }
    near(v(8), daily ? t.intake[i] : 100, 0, w); near(v(9), daily ? t.MEday[i] : t.ME[i] / 10, 1e-9, w);
    // the book's own sums: g/day = % x intake, calcium / available phosphorus, amino acids over lysine
    const kgd = t.intake?.[i], pc = (r) => (kgd && !daily ? v(r) * kgd * (sow ? 0.01 : 10) : null);
    if (t.LysDay?.[i]) { near(pc(19), t.LysDay[i], 0.012 * t.LysDay[i], w + ' Lys g/day'); near(pc(12), t.aPDay[i], 0.012 * t.aPDay[i], w + ' avail. P g/day'); near(pc(13), t.dPDay[i], 0.012 * t.dPDay[i], w + ' dig. P g/day'); }
    if (!sow) near(v(11) / v(12), 2.03, 0.012, w + ' Ca/P'); if (!(v(12) > v(13))) bad.push(`${w} digestible above available P`);
    const old = /86/.test(t.age?.[i]), kind = !sow ? 'g' : t.age ? (old ? 'g2' : 'g1') : 'l', R = { g: [33, 60, 68, 55, 100], g1: [34, 68, 77, 60, 110], g2: [35, 70, 80, 60, 112], l: [28, 56, 65, 60, 116] }[kind];
    [20, 21, 22, 27, 31].forEach((r, q) => near(v(r) / v(19), R[q] / 100, 0.004, `${w} ratio ${r}`));
    // trace minerals by age, inorganic and organic; iodine
    const ph = M.phases.indexOf(sow ? 'breeders' : t.age[i] === '14-21' ? '21-35' : t.age[i]);
    ['Cu', 'Fe', 'Mn', 'Se', 'Zn'].forEach((m, q) => { for (const [c, tb] of [[1, M.inorganic], [2, M.organic]]) { p.book.set('Nutrientes', 'DG' + (69 + q), c); near(p.num('Nutrientes', 'C' + (67 + q)), tb[m][ph], 0, `${w} ${m} ${c}`); } });
    near(p.num('Nutrientes', 'C72'), M.inorganic.I[ph], 0, w + ' I');
    Object.entries(M.vitamins).forEach(([m, x], q) => near(p.num('Nutrientes', 'C' + (77 + q)), x[ph], 0, `${w} vitamin ${m}`));
    // every row the workbook fills in the 2017 table of this kind is filled here too (40, total digestible nitrogen, is not in the book)
    for (let r = 6; r <= 166; r++) if (r !== 40 && get((sow ? (daily ? 'BA' : 'BE') : 'J') + r) != null && get(set + r) == null) bad.push(`${w} has no row ${r}`);
  }
  // g/day (6.07, 6.14) against % (6.08, 6.15) of the same sows
  for (const [d, q] of [['GC', 'GK'], ['GS', 'GY']]) for (let i = 0; i < (d === 'GC' ? 8 : 6); i++) { const a = colStr(colNum(d) + i), c = colStr(colNum(q) + i); for (const r of [8, 9, 10, 16, 17, 19, 22, 29]) near(get(a + r) / (get(c + r) * get(a + 6) / 100), 1, 0.012, `${a}/${c} row ${r}`); }
  for (const l of ['pt', 'en', 'es']) { const T = tr(l, 'suinos'), all = S.GROUPS.flatMap((g) => g.cols), seen = cols.map((c) => `${T.g[S.groupOf(c).id]} ${S.setLabel(c, get, T, 'pt-BR')}`); if (new Set(seen).size !== 88 || seen.some((x) => /undefined|NaN/.test(x)) || all.some((c) => !T.tagShort[S.familyOf(c)] || !S.famTag[S.familyOf(c)]) || !T.noteP24) bad.push('labels ' + l); }
  const how = {}; let viol = 0;
  for (const set of cols) for (const energy of ['suinos', 'porcas']) {
    const p = new PPFR(fresh(), highs); p.useRequirementColumn(set); p.useEnergy(energy); if (S.isDaily(set)) p.set('Nutrientes', 'DD2', Math.max(6000, p.num('Nutrientes', 'C6')));
    const s = p.solve(); how[s.status] = (how[s.status] ?? 0) + 1; if (s.check?.length) viol++; if (s.status !== 'Optimal') (how.sets ??= []).push(set + '/' + energy);
  }
  report('swine: Rostagno et al., 2024 tables', k === 88 && cols.length === 88 && !bad.length && !viol && fixed === 2, `${n} figures, ${fixed} misprints corrected besides phosphorus, ${JSON.stringify(how)}${bad.length ? '; ' + bad.slice(0, 12).join(', ') : ''}`);
}
if (part(38)) { // the NRC's 2026 poultry tables, written by tools/nrc-aves-2026.mjs
  const { hens, birds } = JSON.parse(read('./fixtures/nrc-aves-2026.json')), { tr } = await import('../js/i18n.js'), low = (v) => (typeof v === 'string' ? Number(v.split('-')[0]) : v);
  for (const [id, tables] of [['poedeiras', hens], ['exoticas', birds]]) {
    const S = SPECIES[id], qj = JSON.parse(read(`../${S.book}`)), wb = new Book(qj), get = (s, a) => wb.get(s, a), bad = [], how = {}; let n = 0;
    const groups = S.GROUPS.filter((g) => (id === 'poedeiras' ? g.id.startsWith('nrc_') : g.id.endsWith('26')));
    // Formular rows and the words of their names, so that no figure sits in a neighbour's row
    const ROW = id === 'poedeiras'
      ? { ME: [9, /^EM/], CP: [10, /^Prote/], Ca: [11, /Ca\)/], aP: [12, /P Disp/], K: [13, /\(K\)/], Na: [14, /\(Na\)/], Cl: [15, /\(Cl\)/], LA: [16, /Linol/], dLys: [18, /^Lisina D/], dMet: [19, /^Metionina D/], dMetCys: [20, /^Met \+ Cis D/], dThr: [21, /^Treonina D/], dTrp: [22, /^Triptofano D/], dArg: [23, /^Arginina D/], dVal: [25, /^Valina D/], dIle: [26, /^Isoleucina D/], dLeu: [27, /^Leucina D/], dHis: [28, /^Histidina D/], dPhe: [29, /^Fenilalanina D/], dPheTyr: [30, /^Fen \+ Tir D/],
        Mg: [59, /\(Mg\)/], Cu: [61, /\(Cu\)/], Fe: [62, /\(Fe\)/], Mn: [63, /\(Mn\)/], Se: [64, /\(Se\)/], Zn: [65, /\(Zn\)/], I: [66, /\(I\)/], A: [75, /Vitamina A/], D3: [76, /D3/], E: [77, /Vitamina E/], K3: [78, /K3/], B1: [79, /B1/], B2: [80, /B2/], B6: [81, /B6/], B12: [82, /B12/], pantothenic: [83, /Pantot/], niacin: [84, /Nicot/], folic: [85, /Fólico/], biotin: [86, /Biotina/], choline: [87, /Colina/] }
      : { ME: [8, /^Energia Met/], CP: [9, /^Prote/], Ca: [10, /^C[áa]lcio/], aP: [11, /P Disp/], K: [12, /^Pot/], Na: [13, /^S[óo]dio/], Cl: [14, /^Cloro/], LA: [15, /Linol/], Lys: [28, /^Lisina T/], Met: [29, /^Metionina T/], MetCys: [30, /Cistina T/], Trp: [31, /^Triptofano T/], Thr: [32, /^Treonina T/], Arg: [33, /^Arginina T/], GlySer: [34, /Serina T/], Val: [35, /^Valina T/], Ile: [36, /^Isoleucina T/], Leu: [37, /^Leucina T/], His: [38, /^Histidina T/], Phe: [39, /^Fenilalanina T/], PheTyr: [40, /Tirosina T/],
        Mg: [60, /^Magn/], Mn: [61, /^Mang/], Fe: [62, /^Ferro/], Cu: [63, /^Cobre/], Zn: [64, /^Zinco/], Se: [65, /^Sel/], I: [67, /^I/], choline: [74, /COLINA/i], A: [75, /Vitamina A/], D3: [76, /D3/], E: [77, /Vitamina E/], K3: [78, /K3/], B1: [79, /B1/], B2: [80, /B2/], niacin: [81, /Nicot/], pantothenic: [82, /Pantot/], B6: [83, /B6/], B12: [84, /B12/], folic: [85, /F[óo]lico/], biotin: [86, /Biotina/] };
    for (const [q, [r, x]] of Object.entries(ROW)) if (!x.test(String(get('Formular', 'H' + r)).trim())) bad.push(`row of ${q}: ${get('Formular', 'H' + r)}`);
    const ings = []; for (let r = 5; r <= (id === 'poedeiras' ? 34 : 29); r++) { const i = get('Ingredientes', 'B' + r); if (i > 1) ings.push({ index: i, cost: get('Ingredientes', 'C' + r), min: 0, max: id === 'poedeiras' ? 1000 : 100 }); }
    const base = { species: id, calc: {}, ingredients: ings, ...S.defaults(get), batch: 500 }, cost = {};
    let k = 0;
    for (const t of tables) for (const daily of t.basis === 'day' ? [true, false] : [false]) { const g = groups[k++]; t.cols.forEach((h, i) => {
      const set = g.cols[i], R = t.rows, day = t.basis === 'day', intake = day ? h.intake ?? (1000 * R.MEI[i]) / R.ME[i] : 100, seen = new Set();
      if (g.cols.length !== t.cols.length) bad.push(`${g.id}: ${g.cols.length} columns`);
      const { p, s } = run(qj, highs, { ...base, set, ...(id === 'poedeiras' ? { yolk: 0, maxIntake: daily ? S.intakeOf(qj, set) : 100, energy: /^(f|mr)/.test(t.id) ? 'aves' : 'galinhas' } : {}) });
      const want = (q, v) => { if (v == null) return; n++; seen.add(ROW[q][0]); const x = p.num('Nutrientes', 'C' + (ROW[q][0] - (id === 'poedeiras' ? 1 : 2))); if (Math.abs(x / v - 1) > 1e-5) bad.push(`${set} ${q}: ${x}, NRC ${v}`); };
      const MICRO = new Set(['Cu', 'Fe', 'Mn', 'Se', 'Zn', 'I', 'A', 'D3', 'E', 'K3', 'B1', 'B2', 'B6', 'B12', 'pantothenic', 'niacin', 'folic', 'biotin', 'choline']);
      for (const q of Object.keys(ROW)) {
        const v = low(t.perKg?.[q]?.[i] ?? R[q]?.[i]);
        if (id === 'exoticas') want(q, v);
        else if (q === 'ME') want(q, daily ? (R.ME[i] * intake) / 1000 : v / 10); else if (q === 'CP') want(q, daily ? (v * intake) / 100 : v);
        else if (q === 'LA' && t.perKg?.LApct) want(q, daily ? (t.perKg.LApct[i] * intake) / 100 : t.perKg.LApct[i]);
        else if (v == null) continue;
        else if (MICRO.has(q)) want(q, !day || t.perKg?.[q]?.[i] != null ? v : (v / intake) * 1000);
        else want(q, day ? (daily ? v / 1000 : v / 10 / intake) : q === 'Mg' ? v / 10000 : v);
      }
      for (let r = 8; r <= (id === 'poedeiras' ? 167 : 92); r++) if (!seen.has(r) && p.num('Nutrientes', 'C' + (r - (id === 'poedeiras' ? 1 : 2))) && !(id === 'poedeiras' && r === 8)) bad.push(`${set} asks for row ${r}, not an NRC figure`);
      how[s.status] = (how[s.status] ?? 0) + 1; if (s.status !== 'Optimal' || s.check.length) bad.push(`${set} ${s.status} ${s.check?.[0] ?? ''}`);
      cost[g.id + i] = [s.cost, intake, daily];
    }); }
    if (k !== groups.length) bad.push(`${k} tables, ${groups.length} groups`);
    // per day and per 100 g ask for the same feed: a day's cost is at most that of the day's intake of the other (1%: the workbook's phytase maximum is an
    // amount a day, so at a breeder's 154 g a kg of feed holds less phytase than at 100 g)
    for (const [a, [c, x, d]] of Object.entries(cost)) if (d) { const c100 = cost[a.replace('_d', '_p')][0]; if (c > ((c100 * x) / 100) * 1.01) bad.push(`${a}: ${c} a day against ${(c100 * x) / 100}`); }
    for (const l of ['pt', 'en', 'es']) { const T = tr(l, id), cols = groups.flatMap((g) => g.cols), lab = cols.map((c) => `${T.g[S.groupOf(c).id]} ${S.setLabel(c, (a) => get('Nutrientes', a), T, 'pt-BR')}`);
      if (new Set(lab).size !== cols.length || lab.some((x) => /undefined|NaN/.test(x)) || cols.some((c) => S.source((a) => get('Nutrientes', a), c, T) !== 'NRC, 2026' || !S.notInExcel(c) || !S.setNote(c, T, get, l).includes(T.noteNrc))) bad.push('labels ' + l);
      if (S.GROUPS.some((g) => !groups.includes(g) && g.cols.some((c) => S.notInExcel(c) || /2026/.test(S.source((a) => get('Nutrientes', a), c, T))))) bad.push('a table of the workbook taken for the NRC’s'); }
    report(`${id}: NRC, 2026 tables`, !bad.length, `${groups.flatMap((g) => g.cols).length} tables, ${n} figures, ${JSON.stringify(how)}${bad.length ? '; ' + bad.slice(0, 14).join(', ') : ''}`);
  }
}
if (part(37)) { // the NRC's 2012 swine tables, written by tools/nrc-suinos-2012.mjs
  const S = SPECIES.suinos, { tables } = JSON.parse(read('./fixtures/nrc-suinos-2012.json')), { tr } = await import('../js/i18n.js'), bad = [], cols = S.GROUPS.filter((g) => g.id.startsWith('nrc_')).flatMap((g) => g.cols), b0 = new Book(json), get = (a) => b0.get('Nutrientes', a);
  const ROW = { dP: 13, Ca: 11, K: 15, Na: 16, Cl: 17, LA: 47, Mg: 68, Cu: 69, Fe: 70, Mn: 71, Se: 72, Zn: 73, I: 74, A: 79, D3: 80, E: 81, K3: 82, B1: 83, B2: 84, B6: 85, B12_mcg: 86, pantothenic: 87, nicotinic: 88, folic: 89, biotin: 90, choline_g: 91,
    tLys: 96, tMet: 97, tMetCys: 98, tThr: 99, tTrp: 100, tArg: 101, tVal: 103, tIle: 104, tLeu: 105, tHis: 106, tPhe: 107, tPheTyr: 108 }, UNIT = { B12_mcg: 1e-3, choline_g: 1e3 }; // Formular
  const NAME = { tLys: /^Lisina/, tMetCys: /^Met \+ Cis/, tThr: /^Treonina/, tTrp: /^Triptofano/, tVal: /^Valina/, tIle: /^Isoleucina/, tPheTyr: /^Fen \+ Tir/, dP: /^P Dig/, LA: /Linol[eé]ico/, Mg: /^Magn/, pantothenic: /Pantot/, nicotinic: /Nicot/, folic: /Fólico/, biotin: /Biotina/, choline_g: /Colina/, B6: /B6/, B12_mcg: /B12/ };
  for (const [q, x] of Object.entries(NAME)) if (!x.test(String(b0.get('Formular', 'H' + ROW[q])).trim())) bad.push(`row of ${q}`);
  let k = 0, n = 0, held = 0; const how = {};
  for (const t of tables) for (let i = 0; i < t.n; i++, k++) {
    const set = cols[k], p = new PPFR(fresh(), highs); p.useRequirementColumn(set); p.useEnergy(t.day ? 'porcas' : 'suinos');
    for (const [q, r] of Object.entries(ROW)) for (const src of [1, 2]) { ['DG69', 'DG70', 'DG71', 'DG72', 'DG73'].forEach((a) => p.book.set('Nutrientes', a, src)); const x = t[q][i] * (UNIT[q] ?? 1); p.book.set('Formular', 'J8', 100); const v = p.num('Nutrientes', 'C' + (r - 2)); if (Math.abs(v - x) > 1e-9) bad.push(`${set} ${q} ${v}, NRC ${x}`); else n++; }
    p.book.unset('Formular', 'J8');
    if (p.num('Nutrientes', 'C7') !== t.ME[i] / 10 || p.num('Nutrientes', 'C59') !== t.NE[i] / 10) bad.push(`${set} energy`);
    for (const r of [8, 10, 12, 16, 17, 22, 29, 56]) if (p.num('Nutrientes', 'C' + r)) bad.push(`${set} asks for row ${r}, not an NRC figure`); // crude protein, available P, digestible amino acids, total P
    const s = p.solve(); how[s.status] = (how[s.status] ?? 0) + 1; if (s.status !== 'Optimal' || s.check?.length) { bad.push(`${set} ${s.status}`); continue; }
    for (const [q, r] of Object.entries(ROW)) if (p.num('Formular', 'J' + r) < p.num('Formular', 'I' + r) * (1 - 1e-6)) bad.push(`${set} ${q} short`); else held++;
    if (t.CP[i] > 0 && Math.abs(p.num('Formular', 'J10') - t.CP[i]) > 1.5) bad.push(`${set} protein ${p.num('Formular', 'J10')} far from the NRC's own ${t.CP[i]} for corn and soybean meal`);
  }
  // a table of Rostagno's chosen after one of the NRC's holds the Solver's own rows only
  const p = new PPFR(fresh(), highs); p.useRequirementColumn(cols[0]); const more = p.pairs().length; p.useRequirementColumn('FP'); if (more - p.pairs().length !== 16) bad.push('extra rows left behind');
  for (const l of ['pt', 'en', 'es']) { const T = tr(l, 'suinos'), seen = S.GROUPS.flatMap((g) => g.cols).map((c) => `${T.g[S.groupOf(c).id]} ${S.setLabel(c, get, T, 'pt-BR')}`); if (seen.some((x) => /undefined|NaN/.test(x)) || new Set(cols.map((c) => S.setLabel(c, get, T, 'pt-BR'))).size !== 13 || cols.some((c) => S.setNote(c, T) !== T.noteNrc || !T.noteNrc || S.source(get, c) !== 'NRC, 2012' || !S.notInExcel(c))) bad.push('labels ' + l); }
  report('swine: NRC, 2012 tables', k === 13 && cols.length === 13 && !bad.length, `${n} figures, ${held} minimums held, ${JSON.stringify(how)}${bad.length ? '; ' + bad.slice(0, 12).join(', ') : ''}`);
}
if (part(23)) { // the NRC's 2007 horse tables, written by tools/nrc-equinos-2007.mjs
  const { split } = await import('../engine/equinos.js'), { tr } = await import('../js/i18n.js'), S = SPECIES.equinos, N = JSON.parse(read('../engine/equinos.json')).sheets.Nutrientes, bad = [];
  const { tables, heavy500, checks500 } = JSON.parse(read('./fixtures/nrc-equinos-2007.json')), CAT = Object.keys(tables[500]); CAT.splice(9, 0, 'heavy');
  const KEY = ['DM', 'DE', 'CP', 'Lys', 'Ca', 'P', 'Na', 'Cl', 'K', 'Mg', 'S', 'Co', 'Cu', 'I', 'Fe', 'Mn', 'Zn', 'Se', 'A', 'D', 'E', 'B1', 'B2'];
  const need = (set) => { const { col, row } = split(set), mx = colStr(colNum(col) + 1), at = (c, r) => N[c + r]?.[0]; return { w: at(col, row - 3), g: at(col, row - 4), eats: at(mx, row), ...Object.fromEntries(KEY.map((k, i) => [k, at(col, row + i)])), max: KEY.map((_, i) => at(mx, row + i)) }; };
  const T = Object.fromEntries([200, 400, 500, 600, 900].map((kg) => [kg, Object.fromEntries(S.GROUPS.find((g) => g.id === `w${kg}n`).cols.map((set, i) => [CAT[i], need(set)]))]));
  let n = 0, fixed = 0;
  for (const [kg, t] of Object.entries(tables)) for (const [cat, row] of Object.entries(t)) {
    const v = T[kg][cat], b5 = T[500][cat];
    ['w', 'g', 'DE', 'CP', 'Lys', 'Ca', 'P'].forEach((k, i) => {
      if (v[k] === row[i]) n++; else fixed++;
      const unit = { g: 0.01, DE: 0.1 }[k] ?? 1, r = kg / 500; // the figures of each adult weight are proportional to it, within the rounding of both (heavy breeds eat less energy in lactation)
      if (Math.abs(v[k] - b5[k] * r) > 0.51 * unit * (1 + r) + 0.004 * v[k] && !(kg === '900' && /^lact/.test(cat) && k === 'DE') && !(kg === '200' && cat === 'pregnant11' && k === 'Lys')) // 16, 15.3 in proportion
        bad.push(`${kg} ${cat} ${k} ${v[k]} vs ${b5[k]} at 500 kg`);
    });
    if (kg >= 500 && Math.abs(v.A / 1000 - row[7]) > 0.85) bad.push(`${kg} ${cat} vitamin A ${v.A} vs ${row[7]}`); // the appendices for 200 and 400 kg do not follow the factors of the three others
  }
  if (heavy500.row.slice(2, 7).some((x, i) => Math.abs(T[500].heavy[KEY[i + 1]] - x) > 0.11)) bad.push('heavy work');
  for (const [src, t] of Object.entries(checks500)) for (const [cat, want] of Object.entries(t)) for (const [k, x] of Object.entries(want)) { n++; if (Math.abs(T[500][cat][k] / x - 1) > 0.075 && Math.abs(T[500][cat][k] - x) > (src === 'Oklahoma' && k === 'Zn' ? 50 : 0)) bad.push(`${src} ${cat} ${k}: ${T[500][cat][k]}, printed ${x}`); }
  // the three complete examples of the workbook, per kg of adult weight (1 and 2) and of present weight (3)
  const ex = [need('H7'), need('J7'), need('L7')], per = (v, k, w) => v[k] / w;
  for (const k of KEY.slice(1)) if (Math.abs(T[500].maintenance[k] / ex[0][k] - 1) > 0.05) bad.push(`example 1 ${k} ${T[500].maintenance[k]} vs ${ex[0][k]}`);
  for (const k of ['Cl', 'K', 'Mg', 'A', 'D', 'B1', 'B2']) if (Math.abs(T[600].pregnant9[k] / ex[1][k] - 1) > 0.01) bad.push(`example 2 ${k} ${T[600].pregnant9[k]} vs ${ex[1][k]}`);
  for (const k of ['Mg', 'Cu', 'A', 'E', 'B1', 'B2']) if (Math.abs(per(T[500].train18, k, 387) / per(ex[2], k, 312.1) - 1) > 0.01) bad.push(`example 3 ${k}`);
  // more work, more of everything; every minimum under its maximum
  for (const t of Object.values(T)) { for (const k of KEY.slice(1)) for (const [a, c] of [['light', 'moderate'], ['moderate', 'heavy'], ['heavy', 'veryHeavy'], ['maintenance', 'light'], ['grow18', 'train18'], ['grow24', 'train24']]) if (t[a][k] > t[c][k]) bad.push(`${k}: ${a} ${t[a][k]} above ${c} ${t[c][k]}`); for (const [c, v] of Object.entries(t)) if (KEY.some((k, i) => !(v[k] >= 0) || !(v[k] * 1.3 < v.max[i]))) bad.push(`${c} maximum`); }
  for (const l of ['pt', 'en', 'es']) { const L = tr(l, 'equinos'); if (L.cats07.length !== 18 || S.GROUPS.filter((g) => /n$/.test(g.id)).some((g) => !/\(2007\)/.test(L.g[g.id]) || g.cols.some((c) => !S.setNote(c, L).startsWith(L.note07) || !S.notInExcel(c) || S.source(null, c) !== 'NRC, 2007'))) bad.push('texts ' + l); if (Object.keys(L.approx07).some((k) => !S.GROUPS.some((g) => g.cols.some((c) => S.setNote(c, L).endsWith(L.approx07[k]))))) bad.push('notes ' + l); }
  report("horses: the NRC's 2007 tables", !bad.length && fixed === 7, `${n} figures, ${fixed} misprints corrected${bad.length ? '; ' + bad.slice(0, 40).join(', ') : ''}`);
}
// 31. The prices the examples open with (js/precos.js): each a number of an ingredient that is in the example, and every example still formulates with them.
if (part(31)) {
  const highs = await loadHighs(), bad = [], out = [];
  for (const [id, S] of Object.entries(SPECIES)) {
    if (id === 'frango' || id === 'lucro') continue; // part 14
    const j = JSON.parse(read('../' + S.book)), b = new S.Engine(j, null).book, c = (s, a) => b.get(s, a), k = S.limitScale ?? 1, ings = [];
    for (let r = 5; r < 5 + (S.maxIngs ?? 30); r++) {
      const v = c('Ingredientes', 'B' + r), index = v > 1 ? S.listIndex?.(r, v) ?? v : v;
      if (S.isFeed ? S.isFeed(index) : index > 1) ings.push({ index, cost: S.examplePrices[index] ?? c('Ingredientes', 'C' + r), min: (c('Ingredientes', 'D' + r) ?? 0) * k, max: (c('Ingredientes', 'E' + r) ?? S.defMax / k) * k });
    }
    for (const [i, x] of Object.entries(S.examplePrices)) if (!(x > 0) || !ings.some((y) => y.index === +i)) bad.push(`${id} ${i}: ${x}`);
    const calc = Object.fromEntries(Object.entries(S.CALCS ?? {}).map(([col, q]) => [col, Object.fromEntries(q.fields.map((f) => [f.id, f.def ?? c(f.sheet ?? q.sheet, f.cell) ?? 0]))]));
    const st = { v: 1, species: id, set: S.DEFAULT_SET, calc, ingredients: ings, ...S.defaults(c), batch: 1000 }, { s } = run(j, highs, st);
    const fill = { mineral: 105, vitaminico: 59, minvit: 105 }[id]; // the supplements are made up to 100% with the inert carrier, not with salt
    if (fill && !(s.E[ings.findIndex((x) => x.index === fill)] > 0.4)) bad.push(`${id}: not filled up with the inert carrier`);
    if (s.status !== 'Optimal' || s.check.length || (s.profit && !(s.profit.value > 0))) bad.push(`${id}: ${s.status} ${s.check?.length}`);
    out.push(id);
    if (S.oldPrices) { const old = { profit: { ...st.profit, price: 0.7 } }; if (!S.oldPrices(old) || S.oldPrices(st)) bad.push(`${id}: old price`); S.resetPrices(old); if (old.profit.price !== st.profit.price) bad.push(`${id}: reset`); }
  }
  // the same ingredient, by its name, costs the same on every page (premixes are different products under one name)
  const seen = {};
  for (const [id, S] of Object.entries(SPECIES)) {
    const b = new S.Engine(JSON.parse(read('../' + S.book)), null).book, c = (s, a) => b.get(s, a);
    for (let r = 5; r < 5 + (S.maxIngs ?? 30); r++) {
      const v = c('Ingredientes', 'B' + r), index = v > 1 ? S.listIndex?.(r, v) ?? v : v;
      if (!(S.isFeed ? S.isFeed(index) : index > 1)) continue;
      const name = S.ingName(c, index, 'pt').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
      if (/premix/.test(name)) continue;
      const cost = S.examplePrices[index] ?? c('Ingredientes', 'C' + r), first = (seen[name] ??= { id, cost });
      if (first.cost !== cost) bad.push(`${name}: ${first.cost} in ${first.id}, ${cost} in ${id}`);
    }
  }
  report('example prices of the other animals', !bad.length && out.length === 15, `${out.length} examples formulated${bad.length ? '; ' + bad.join(', ') : ''}`);
}
process.exitCode = failed ? 1 : 0;
