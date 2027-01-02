// "Formular em" (js/unidade.js): the limits in % of the feed or in amounts. Run: node tests/test_unidade.mjs
import { readFileSync } from 'node:fs';
import loadHighs from '../vendor/highs.mjs';
import { SPECIES } from '../js/species.js';
import { run, costOf, live } from '../js/run.js';
import { withSet } from '../js/curvas.js';
import { withProfit } from '../engine/lucro.js';
import { convert, native, twinOf, own, wayOf, measure, shownLimit, libLimit, intakeOf } from '../js/unidade.js';

const highs = await loadHighs({ locateFile: (f) => new URL('../vendor/highs.wasm', import.meta.url).pathname });
const read = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url)));
let bad = 0, n = 0;
const ok = (c, what) => { n++; if (!c) { bad++; console.log('FAIL', what); } };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));

const book = (S) => (S.patch ? withProfit(read(S.book), read(S.patch)) : read(S.book));
function example(S, json) {
  const pristine = new S.Engine(json, null).book, cell = (s, a) => pristine.get(s, a), scale = S.limitScale ?? 1, ingredients = [];
  for (let r = 5; r < 5 + (S.maxIngs ?? 30); r++) {
    const saved = cell('Ingredientes', 'B' + r), index = saved > 1 ? S.listIndex?.(r, saved) ?? saved : saved;
    if (S.isFeed ? S.isFeed(index) : index > 1) ingredients.push({ index, cost: S.examplePrices?.[index] ?? cell('Ingredientes', 'C' + r), min: (cell('Ingredientes', 'D' + r) ?? 0) * scale, max: (cell('Ingredientes', 'E' + r) ?? S.defMax / scale) * scale });
  }
  const calc = {}; for (const [col, c] of Object.entries(S.CALCS)) calc[col] = Object.fromEntries(c.fields.map((f) => [f.id, f.def ?? cell(c.sheet, f.cell) ?? 0]));
  return { v: 1, species: S.id, set: S.DEFAULT_SET, calc, ingredients, ...S.defaults(cell) };
}
const turn = (S, st, unit, total) => { const from = wayOf(S, st), to = wayOf(S, st, unit), out = { ...st, ingredients: st.ingredients.map((x) => convert(S, x, from, to, total)) }; if (unit === own(S, st.set)) delete out.unit; else out.unit = unit; return out; };
const sum = (E) => E.reduce((a, b) => a + b, 0);

for (const [id, S] of Object.entries(SPECIES)) {
  const json = book(S), st = example(S, json), daily = S.isDaily(st.set), a = run(json, highs, st);
  ok(a.s.status === 'Optimal', `${id}: example`); if (a.s.status !== 'Optimal') continue;
  const E = a.s.E.slice(0, st.ingredients.length), T = S.total(a.p.book.get.bind(a.p.book)), value = (r, q) => r.s.profit?.value ?? costOf(r, q);
  ok(near(sum(E), T), `${id}: the total is the sum of the amounts (${sum(E)} ${T})`);
  // the same formula, asked in the other unit; then back to the first
  const other = turn(S, st, daily ? 'pct' : 'amt', T), b = run(json, highs, other);
  ok(b.s.status === 'Optimal' && !b.s.check?.length, `${id}: other unit ${b.s.status} ${b.s.check}`);
  const better = (x, y) => (a.s.profit?.value != null ? x >= y - 1e-6 * Math.abs(y) : x <= y + 1e-6 * Math.abs(y));
  ok(better(value(b, other), value(a, st)), `${id}: the first formula is still allowed (${value(b, other)} ${value(a, st)})`);
  if (!daily) ok(E.every((e, i) => near(b.s.E[i], e, 1e-9)), `${id}: g/kg and % give the same formula`);
  const back = turn(S, other, own(S, st.set), T);
  ok(back.ingredients.every((x, i) => near(x.min, st.ingredients[i].min) && (near(shownLimit(wayOf(S, st), x.max), shownLimit(wayOf(S, st), st.ingredients[i].max)) || (x.max === S.defMax && st.ingredients[i].max >= T))), `${id}: there and back`);
  // a real maximum and minimum in %, on the ingredient of which there is most and on one left out
  const top = E.indexOf(Math.max(...E)), pct = (E[top] / T) * 100, cap = +(pct * 0.9).toPrecision(3), way = wayOf(S, other), q = structuredClone(other), W = way === 'gkg' ? 10 : 1;
  q.ingredients[top].max = cap * W; const c = run(json, highs, q);
  if (c.s.status === 'Optimal') {
    const Ec = c.s.E.slice(0, E.length), got = (Ec[top] / sum(Ec)) * 100;
    ok(got <= cap * (1 + 1e-7), `${id}: maximum ${cap}% kept (${got})`);
    ok(!better(value(c, q), value(a, st)) || near(value(c, q), value(a, st), 1e-4) || daily, `${id}: the maximum costs something`);
    if (daily) { // the same maximum as an amount, for the intake of the answer: no cheaper formula with that intake or less than this one
      const d = structuredClone(st); d.ingredients = d.ingredients.map((x, i) => (i === top ? { ...x, max: Ec[top] } : convert(S, q.ingredients[i], 'pct', 'day', sum(Ec)))); const e = run(json, highs, d);
      const v = e.s.status === 'Optimal' ? value(e, d) : NaN, Ee = e.s.E?.slice(0, E.length);
      // whatever that gives, when it also keeps the percentage it cannot be better than the answer
      if (Ee && Ee[top] / sum(Ee) <= (cap / 100) * (1 + 1e-9)) ok(a.s.profit ? v <= value(c, q) + 1e-6 * Math.abs(v) : v >= value(c, q) - 1e-6 * Math.abs(v), `${id}: nothing better in amounts (${v} ${value(c, q)})`);
    }
  } else console.log(`  ${id}: no formula with the largest ingredient at ${cap}% at most (${c.s.status})`);
  const out = E.findIndex((e, i) => e < 1e-9 && st.ingredients[i].max > 0);
  if (out >= 0) { const m = structuredClone(other); m.ingredients[out].min = 0.2 * W; const f = run(json, highs, m); if (f.s.status === 'Optimal') { const Ef = f.s.E.slice(0, E.length); ok((Ef[out] / sum(Ef)) * 100 >= 0.2 * (1 - 1e-6), `${id}: minimum kept`); } }
  // percentages that cannot be: said as such
  if (daily) {
    const low = structuredClone(other); low.ingredients.forEach((x) => { x.min = 0; x.max = 1; }); const g = run(json, highs, low), dg = g.p.diagnose(g.s.model);
    ok(g.s.status !== 'Optimal' && near(dg.total, low.ingredients.length), `${id}: maximums that add up to less than 100%`);
    const high = structuredClone(other); high.ingredients[0].min = 60; high.ingredients[1].min = 50; high.ingredients.forEach((x) => { x.max = 100; }); const h = run(json, highs, high), dh = h.p.diagnose(h.s.model);
    ok(h.s.status !== 'Optimal' && dh.total >= 110, `${id}: minimums that add up to more than 100%`);
    const cross = structuredClone(other); cross.ingredients[0].min = 20; cross.ingredients[0].max = 10; const k = run(json, highs, cross), dk = k.p.diagnose(k.s.model);
    ok(dk.bounds?.[0] === 0, `${id}: minimum above the maximum`);
  }
}
// The tables that the workbooks have on both bases
for (const id of ['suinos', 'poedeiras']) {
  const S = SPECIES[id], json = book(S), st = example(S, json), lib = new S.Engine(json, null).book, get = lib.get.bind(lib); let pairs = 0;
  for (const g of S.GROUPS) for (const set of g.cols) { const q = twinOf(S, set); if (!q) continue; pairs++; ok(twinOf(S, q) === set && S.isDaily(q) !== S.isDaily(set), `${id}: ${set} and ${q}`); }
  console.log(`  ${id}: ${pairs / 2} tables on both bases`);
  const set = id === 'suinos' ? 'BA' : S.GROUPS.find((g) => g.id === 'la_d').cols[0], d = withSet(st, set, json, get), p = withSet(d, twinOf(S, set), json, get, true), d2 = withSet(p, set, json, get, true), X = intakeOf(S, d, json, set);
  ok(!p.unit && wayOf(S, p) === 'pct' && p.ingredients.every((x, i) => d.ingredients[i].max >= S.defMax ? x.max === 100 : near(x.max, Math.min(100, (d.ingredients[i].max / X) * 100))), `${id}: limits in % of the table's intake`);
  ok(d2.ingredients.every((x, i) => near(x.max, d.ingredients[i].max) && near(x.min, d.ingredients[i].min)), `${id}: and back`);
  ok(withSet(d, twinOf(S, set), json, get).ingredients.every((x, i) => x.max === d.ingredients[i].max), `${id}: from the list, the example's limits stay as the workbook has them`);
  const ra = run(json, highs, d), rb = run(json, highs, p), I = (r) => Number(r.p.book.get('Formular', 'I1'));
  const ate = S.total(ra.p.book.get.bind(ra.p.book)), A = (I(ra) * ate) / 1e5, B = (I(rb) * X) / 1e5; // per animal per day: on the daily table the formula may be more concentrated and the animal eat less
  console.log(`  ${id}: per day ${A.toFixed(4)} (${ate.toFixed(1)} g), in % ${B.toFixed(4)} (${X} g)`); ok(ra.s.status === 'Optimal' && rb.s.status === 'Optimal' && Math.abs(A - B) < 0.1 * B, `${id}: both tables close, at a similar cost per day (the workbook credits the phytase differently on each basis)`);
  const mineD = structuredClone(d); mineD.ingredients[1].max = X / 20; ok(near(withSet(mineD, twinOf(S, set), json, get).ingredients[1].max, 5), `${id}: a limit of the person's is converted in the list too`);
}
// How the figures are written
{
  const S = SPECIES.leite, f = '=SUMPRODUCT($E$8:$E$37,AA7:AA36)', pct = { set: S.DEFAULT_SET, unit: 'pct' }, m = (u, fr = 10) => measure(S, pct, fr, u, f, 20000, 'MS');
  ok(m('kg').u === '% MS' && near(3.2 * m('kg').k, 16) && near(150 * m('g').k, 0.75) && near(1000 * m('mg').k, 50) && m('mg').u === 'mg/kg MS', 'dairy: 3.2 kg of protein in 20 kg of dry matter are 16%');
  ok(m('kg', 8).k === 1 && m('mEq/kg').k === 1 && measure(S, { set: S.DEFAULT_SET }, 10, 'kg', f, 20000, 'MS').u === 'kg', 'dairy: the intake, the figures per kg and the table per day as they are');
  const P = SPECIES.peixes, F = SPECIES.frango; ok(measure(P, { set: P.DEFAULT_SET, unit: 'amt' }, 20, '%', f).k === 10 && measure(F, { set: F.DEFAULT_SET }, 20, '%', f).k === 1, '% and g/kg');
  ok(libLimit(F, { set: F.DEFAULT_SET, unit: 'amt' }, 0.11) === 1.1 && libLimit(F, { set: F.DEFAULT_SET }, 100) === 100, 'library maximums');
}
console.log(`${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0);
