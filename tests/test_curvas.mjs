// The Curves and Phases tabs (js/curvas.js) and the ingredients set aside, in every program. Run: node tests/test_curvas.mjs [program ...]
import { readFileSync } from 'fs'; import assert from 'node:assert/strict';
import loadHighs from '../vendor/highs.mjs'; import { SPECIES } from '../js/species.js'; import { run, costOf, nutOff, live, configure } from '../js/run.js'; import { withProfit } from '../engine/lucro.js';
import { Book } from '../engine/xl.js';
import { sweep, steps, phases, withSet, vary, point, needs } from '../js/curvas.js';
const read = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url))), highs = await loadHighs({ locateFile: (f) => new URL('../vendor/' + f, import.meta.url).pathname });
const all = (gen) => { let s; do s = gen.next(); while (!s.done); return s.value; }, near = (a, b, e = 1e-6) => Math.abs(a - b) <= e * Math.max(1, Math.abs(b));
export function example(S, json) { // the state the page opens with (js/app.js, defaults)
  const b = new S.Engine(json, null).book, cell = (s, a) => b.get(s, a), ings = [], scale = S.limitScale ?? 1;
  for (let r = 5; r < 5 + (S.maxIngs ?? 30) - (S.milk ? 1 : 0); r++) { const v = cell('Ingredientes', 'B' + r), index = v > 1 ? S.listIndex?.(r, v) ?? v : v; if (S.isFeed ? S.isFeed(index) : index > 1) ings.push({ index, cost: S.examplePrices?.[index] ?? cell('Ingredientes', 'C' + r), min: (cell('Ingredientes', 'D' + r) ?? 0) * scale, max: (cell('Ingredientes', 'E' + r) ?? S.defMax / scale) * scale }); }
  const calc = {}; for (const [col, c] of Object.entries(S.CALCS)) calc[col] = Object.fromEntries(c.fields.map((f) => [f.id, f.def ?? cell(c.sheet, f.cell) ?? 0]));
  return { v: 1, species: S.id, set: S.DEFAULT_SET, calc, ingredients: ings, ...S.defaults(cell), batch: 1000 };
}
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(SPECIES)) {
  const t0 = performance.now(), S = SPECIES[id], json = S.patch ? withProfit(read(S.book), read(S.patch)) : read(S.book), st = example(S, json), lib = new S.Engine(json, null).book.get.bind(new S.Engine(json, null).book), base = run(json, highs, st), P0 = point(json, highs, st);
  assert.equal(base.s.status, 'Optimal', id); const cost = costOf(base, st), val = (q) => q.profit ?? q.cost, better = (a, b) => (P0.profit != null ? a >= b - 1e-6 * Math.abs(b) : a <= b + 1e-6 * Math.abs(b)); // the smaller cost or the larger profit
  const warm = new Book(json), n = st.ingredients.length, big = P0.pct.reduce((m, v, i) => (v > P0.pct[m] && st.ingredients[i].cost > 0 ? i : m), st.ingredients.findIndex((x) => x.cost > 0));
  assert(near(P0.pct.reduce((a, b) => a + b, 0), 100, 1e-6), `${id} shares add up to ${P0.pct.reduce((a, b) => a + b, 0)}`);
  // set aside: none of it; the same answer as without the ingredient; the others keep their place
  { const off = { ...st, ingredients: st.ingredients.map((x, i) => (i === big ? { ...x, off: true, cost: null } : x)) }, a = run(json, highs, off), b = run(json, highs, { ...st, ingredients: st.ingredients.filter((_, i) => i !== big) });
    assert.equal(a.s.status, b.s.status, `${id} without ${big}`); if (a.s.status === 'Optimal') { assert(a.s.E[big] === 0 || Math.abs(a.s.E[big]) < 1e-12); assert(near(val(point(json, highs, off)), val(point(json, highs, { ...st, ingredients: st.ingredients.filter((_, i) => i !== big) })), 1e-5), `${id} set aside`); } assert.equal(live(st), st); }
  // price: at the present price, the present formula; dearer never gives a better answer, nor more of it
  const c0 = st.ingredients[big].cost, pr = all(sweep(json, highs, st, { kind: 'price', i: big }, steps(c0 / 2, c0 * 1.5, c0), warm)), now = pr.find((q) => q.x === c0);
  assert(near(val(now), val(P0)) && pr.every((q, k) => q.ok && (!k || (q.x > pr[k - 1].x && better(val(pr[k - 1]), val(q))))), `${id} price`);
  const amount = (q) => (q.pct[big] * q.total) / 100; if (P0.profit == null) assert(pr.every((q, k) => !k || amount(q) <= amount(pr[k - 1]) + 1e-4 * q.total), `${id} more of the ingredient when dearer`);
  // amount: held where asked, best where the formulation left it
  const E0 = (P0.pct[big] * P0.total) / 100, scale = S.limitScale ?? 1, inc = all(sweep(json, highs, st, { kind: 'incl', i: big }, steps(0, E0 * scale * 1.5, E0 * scale), warm)), at = inc.find((q) => q.x === E0 * scale);
  assert(at?.ok && near(val(at), val(P0), 1e-5), `${id} amount: ${val(at ?? {})} ${val(P0)}`); assert(inc.filter((q) => q.ok).every((q) => near((q.pct[big] * q.total * scale) / 100, q.x, 1e-5) && (q.x > st.ingredients[big].max || better(val(P0), val(q)))), `${id} amount held`);
  // requirements: the figure on the page follows the multiple, and a stricter one is never cheaper
  const list = needs(json, st, base.p), num = (p, a) => Number(p.book.get('Formular', a)) || 0; let odd = [];
  for (const { fr, side, limit } of list) { const col = side === 'max' ? 'K' : 'I', k = side === 'max' ? 1.02 : .97, [s2, tw] = vary(st, { kind: 'need', fr, side }, k), r = run(json, highs, s2, tw, warm); if (r.s.status !== 'Optimal') { odd.push(fr + side + ' none'); continue; }
    assert(near(num(base.p, col + fr), limit)); const f = num(r.p, col + fr) / limit; assert(near(f, k, id === 'lucro' ? .005 : id === 'poedeiras' ? 1e-3 : 1e-5), `${id} row ${fr} ${side}: ${f}`); if (side !== 'both' && !better(P0.profit != null ? r.s.profit.value : costOf(r, st), val(P0))) odd.push(`${fr}${side} dearer`); }
  // phases: the page's own table, and each one as if chosen in the list
  const groups = S.GROUPS.filter((g, i, a) => g.cols.includes(st.set) || i === 0 || i === a.length - 1), F = groups.map((g) => all(phases(json, highs, st, g.cols, lib, warm))); const mine = F.flat().find((q) => q.set === st.set); assert(near(val(mine), val(P0)), `${id} phases`); assert(F.flat().every((q) => !q.ok || q.pct.length === q.index.length));
  // the requirement's figure must follow the multiple in every table (the page writes it under the chart): no solving needed for that
  let checked = 0; for (const g of S.GROUPS) { const set = g.cols[0], s0 = withSet(st, set, json, lib), book = (tw) => { const p = new S.Engine(json, null); configure(p, s0); tw?.(p); return p; }, a = book(), pairs = [];
    for (const [lc, lr, , rc] of a.pairs()) if (lc === 'I' && rc === 'J') pairs.push([lr, 'min', 'I']); else if (lc === 'J' && rc === 'K') pairs.push([lr, 'max', 'K']);
    for (const [fr, side, col] of pairs) { const cell = (side === 'min' ? 'C' : 'D') + (fr - nutOff(S)); if (S.skipCost?.includes(fr) || S.skipCurve?.includes(fr) || !(num(a, col + fr) > 0) || !(Number(a.book.get('Nutrientes', cell)) > 0) || num(a, col + fr) >= 1e6) continue;
      const b = book(vary(s0, { kind: 'need', fr, side }, .9)[1]), f = num(b, col + fr) / num(a, col + fr); checked++; if (Math.abs(f - .9) > 1e-6) assert.fail(`${id} ${set} row ${fr} ${side}: ${f}`); } }
  console.log('ok', id.padEnd(10), `${((performance.now() - t0) / 1000).toFixed(1)} s`, `price ${pr.length} points, ${new Set(pr.map((q) => q.pct[big].toFixed(2))).size} shares;`, `amount possible in ${inc.filter((q) => q.ok).length}/${inc.length};`, `requirements ${list.length - odd.length}/${list.length} (${list.filter((q) => q.side === 'max').length} max, ${list.filter((q) => q.side === 'both').length} both)${odd.length ? ' odd: ' + odd.join(', ') : ''};`, `limits that follow ${checked};`, `phases ${F.flat().filter((q) => q.ok).length}/${F.flat().length}`);
}
