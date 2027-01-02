// Response curves (engine/resposta.js, engine/ppfr.js "Response curves"): equations read as typed, and the best dose found with the true curve.
// Run: node tests/test_rendimentos.mjs (or only some: node tests/test_rendimentos.mjs equacoes casos suinos leite)
import { readFileSync } from 'node:fs';
import loadHighs from '../vendor/highs.mjs';
import { SPECIES } from '../js/species.js';
import { run, costOf, compareModes } from '../js/run.js';
import { nutCols, respCols } from '../js/mine.js';
import { bookCurve } from '../js/rendimentos.js';
import { X as WORDS } from '../js/rendimentos-textos.js';
import { convert } from '../js/unidade.js';
import { withProfit } from '../engine/lucro.js';
import { equation, contentOf, perShare, faultOf, fit, okCurves } from '../engine/resposta.js';

const highs = await loadHighs({ locateFile: (f) => new URL('../vendor/highs.wasm', import.meta.url).pathname });
const read = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url))), only = process.argv.slice(2);
let bad = 0, n = 0;
const ok = (c, what) => { n++; if (!c) { bad++; console.log('FAIL', what); } }, near = (a, b, tol = 1e-7) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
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

// ---------- the equations ----------
if (!only.length || only.includes('equacoes')) {
  const v = (t, x) => equation(t).f(x), is = (t, x, y) => { let w; try { w = v(t, x); } catch (e) { w = e.message; } ok(near(w, y, 1e-12), `${t} at ${x}: ${w}, not ${y}`); let u; try { u = v(equation(t).text, x); } catch (e) { u = e.message; } ok(near(u, y, 1e-12), `${t} rewritten as ${equation(t).text}: ${u}`); };
  is('y = 0,0003359403x2 - 1,5577462687x + 2671,1044776119', 500, 0.0003359403 * 25e4 - 1.5577462687 * 500 + 2671.1044776119);
  is('0.000432*x^2 - 1.1*x + 1092', 1000, 424); is('y = 9E-05x2 + 2x', 100, 200.9); is('y = 9E-05x² − 0,2x', 100, -19.1); is('1.2e-3x3', 10, 1.2);
  is('0,18*(1-exp(-0,0022*x))', 500, 0.18 * (1 - Math.exp(-1.1))); is('0,18(1-e^(-0,0022x))', 500, 0.18 * (1 - Math.exp(-1.1))); is('0,2x/(300+x)', 600, 120 / 900);
  is('-x^2', 3, -9); is('2^-1*x', 4, 2); is('x^2^0', 7, 7); is('10-4-3+x', 1, 4); is('12/3/2x', 5, 10); is('3 - -x', 2, 5); is('min(x; 500)*2', 700, 1000); is('max(0; 100 - x)', 40, 60); is('ln(x)+log(x)+raiz(x)', 100, Math.log(100) + 12); is('f(x) = 2x + 1', 3, 7); is('x(1-x)', 0.25, 0.1875); is('5', 9, 5); is('2(3)x', 1, 6);
  for (const t of ['', 'y =', '2+', 'x12', 'a*x', '(x', 'x)', 'exp x', 'min(x)', 'ln(1;2)', 'x y', '2 $ x', 'alert(1)', 'constructor(1)', 'toString(1)', '1,2,3x']) { let e = null; try { equation(t); } catch (x) { e = x; } ok(e, `${t}: refused`); }
  const q = fit([[500, 650], [750, 510], [1000, 424]], 'quad'); ok(near(q.r2, 1, 1e-10) && near(v(q.text, 1000), 424) && near(v(q.text, 600), 0.000432 * 36e4 - 660 + 1092, 1e-6), `the workbook's own equation from its table: ${q.text}`);
  const e = fit([0, 125, 250, 500, 1000, 2000].map((x) => [x, 0.19 * (1 - Math.exp(-0.0024 * x))]), 'exp'); ok(near(v(e.text, 700), 0.19 * (1 - Math.exp(-1.68)), 1e-6) && e.r2 > 1 - 1e-9, `exponential from a table: ${e.text}`);
  ok(near(v(fit([[1, 5], [3, 9]], 'quad').text, 2), 7) && fit([[1, 5], [1, 9]], 'quad') === null, 'two points make a line; one dose makes nothing');
  const C = { u: 'act', act: 2500, min: 500, max: 1000 }, E = (t, r) => ({ f: equation(t).f, r }), c = contentOf(C, E('0.000432x2-1.1x+1092')), k = perShare(C);
  ok(c(0) === 650 && c(100 / k) === 650 && near(c(750 / k), 510) && near(c(2000 / k), 212), 'outside the range: the content of the smallest dose, and nothing more than at the largest');
  ok(near(contentOf(C, E('0.18*(1-exp(-0.0022*x))', 1))(800 / k) * (800 / k), 0.18 * (1 - Math.exp(-1.76))), 'an equation of what the feed receives');
  ok(faultOf(C, E('1092-1.1x+0.000432x2')) === null && faultOf(C, E('x')) === 'rises' && faultOf(C, E('1100-x')) === 'falls' && faultOf(C, E('700-x')) === 'negative' && faultOf(C, E('ln(600-x)')) === 'value' && faultOf({ ...C, min: 0 }, E('1')) === 'range' && faultOf(C, E('0.18*(1-exp(-0.0022*x))', 1)) === null, 'what is wrong with a curve');
}

// ---------- the workbook's own equations, and the words ----------
const phytases = (id, json) => { const S = SPECIES[id], b = new S.Engine(json, null).book, cols = respCols(json, S).map((c) => c.col); return S.lib((s, a) => b.get(s, a)).flatMap((i) => { const c = bookCurve(json, S, i, cols, Number(b.get('Ingredientes', S.activity.col + S.rowOf(i)))); return c ? [{ c, b, S, cols }] : []; }); };
if (!only.length || only.includes('equacoes')) {
  for (const [id, n, sheet, a] of [['suinos', 3, 'Especif. Ração', 'N80'], ['frango', 4, 'Formular', 'J102'], ['poedeiras', 4, 'Especif. Ração', 'N97']]) {
    const list = phytases(id, book(SPECIES[id])); ok(list.length === n, `${id}: ${list.length} phytases with equations`);
    for (const { c, b, S, cols } of list) {
      const x = b.get(sheet, a), off = Object.entries(c.eq).filter(([col, e]) => !near(equation(e.t).f(x), b.get('Ingredientes', col + S.rowOf(c.index)), 1e-6)).map(([col]) => col);
      ok(off.join() === (id === 'suinos' ? 'H' : ''), `${id} ${c.index}: the equations give the library at the workbook's dose, but the energy of swine, a figure pasted in (${off})`);
      const kept = okCurves([c], () => true, cols); ok(kept.length === 1 && Object.keys(kept[0].eq).length === Object.keys(c.eq).length, `${id} ${c.index}: accepted as it is`);
    }
  }
  const good = { index: 5, u: 'act', un: 'FTU', act: 2500, min: 500, max: 1000, eq: { K: { t: '1200-1.1x' } } }, check = (x, cols = ['K']) => okCurves([{ ...good, ...x }], (i) => i === 5, cols).length;
  ok(check({}) === 1 && [{ index: 6 }, { u: 'kg' }, { act: 0 }, { min: 0 }, { max: 400 }, { max: 1e9 }, { eq: {} }, { eq: { K: { t: 'x-900' } } }, { eq: { K: { t: 'alert(1)' } } }, { eq: { K: null } }, { eq: null }].every((x) => check(x) === 0) && check({}, ['L']) === 0 && !okCurves('x', () => true, []).length && !okCurves([null, 3], () => true, []).length, 'what a link brings is checked');
  const shape = (o) => JSON.stringify(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join() : shape(v)])), code = readFileSync(new URL('../js/rendimentos.js', import.meta.url), 'utf8'), used = [...new Set([...code.matchAll(/(?:\bT|\bx\(\))\.(\w+)/g)].map((m) => m[1]))];
  ok(shape(WORDS.en) === shape(WORDS.pt) && shape(WORDS.es) === shape(WORDS.pt), 'the words in three languages'); ok(!used.some((k) => !(k in WORDS.pt)) && !Object.keys(WORDS.pt).some((k) => !used.includes(k)), `no word missing or left over: ${used.filter((k) => !(k in WORDS.pt))} ${Object.keys(WORDS.pt).filter((k) => !used.includes(k))}`);
}
// ---------- the difficult cases ----------
if (!only.length || only.includes('casos')) {
  const S = SPECIES.suinos, json = book(S), st = example(S, json), c = phytases('suinos', json).find((x) => x.c.index === 286).c, go = (o) => run(json, highs, { ...st, ...o }), good = (r, what) => ok(r.s.status === 'Optimal' && !r.s.check?.length, `${what}: ${r.s.status} ${r.s.check}`);
  const day = go({ resp: [c] }); good(day, 'phytase, table per day'); ok(day.s.resp[0].x > 500 && day.s.cost < go({}).s.cost, `phytase, table per day: the dose is not held by the workbook's daily count (${day.s.resp[0].x})`);
  // per kg of feed, at the workbook's largest dose: the same formula as the workbook's, but for the energy
  const { H, ...rest } = c.eq, be = { set: 'BE', ingredients: st.ingredients.map((x) => ({ ...x, max: 10000 })) }, plain = go(be), same = go({ ...be, resp: [{ ...c, eq: rest }] }); good(same, 'phytase, table in %'); ok(near(plain.s.cost, same.s.cost, 1e-6) || same.s.cost < plain.s.cost, `phytase, table in %: as good as the workbook (${plain.s.cost} ${same.s.cost})`);
  ok(go({ resp: [{ ...c, off: true }] }).s.cost === go({}).s.cost, 'a curve out of use changes nothing');
  const soy = st.ingredients.find((x) => /Soja, Farelo/.test(json.sheets.Ingredientes['B' + S.rowOf(x.index)]?.[0] ?? '')), two = [c, { index: soy.index, u: 'pct', min: 5, max: 60, eq: { CQ: { t: '2.9-0.012*x' }, H: { t: '3200-3*x' } } }]; good(go({ resp: two }), 'two curves');
  for (const mode of ['ing', 'feed']) { const a = go({ risk: { mode, p: 75 } }), b = go({ resp: two, risk: { mode, p: 75 } }); good(a, `Z-score ${mode}`); good(b, `Z-score ${mode} with two curves`); }
  ok(compareModes(json, highs, { ...st, resp: two, risk: { mode: 'none', p: 75 } }).every((m) => m.status === 'Optimal' && m.cost > 0), 'the three ways compared, with two curves');
  good(go({ unit: 'pct', resp: two, ingredients: st.ingredients.map((x) => convert(S, x, 'day', 'pct', 6000)) }), '% limits on a table per day');
  const free = S.free[0], z = { ings: [{ index: free, name: 'Z', v: {}, z: { from: 286, p: 80, sd: { K: 20 } } }], nuts: [] }, own = go({ custom: z, resp: [c], ingredients: st.ingredients.map((x) => (x.index === 286 ? { ...x, index: free } : x)) }); good(own, "a phytase with the person's own Z-score"); ok(own.s.resp?.length === 1 && own.s.cost >= day.s.cost, `its curve is used, lowered (${own.s.cost} ${day.s.cost})`);
  const no = go({ resp: two, ingredients: st.ingredients.map((x) => ({ ...x, max: Math.min(x.max, 300) })) }), d = no.p.diagnose(no.s.model); ok(no.s.status !== 'Optimal' && (d.rows?.length || d.total), 'no formula possible: the reason is found');
  let err = null; try { go({ ...be, resp: [{ ...c, u: 'day', min: 1, max: 3 }] }); } catch (e) { err = e; } ok(err, 'a dose per day on a table in %: refused');
}

// ---------- in the formulations ----------
const kgOf = (S) => (S.unit === 'kg' ? 1 : 0.001), SKIP = new Set(['mineral', 'vitaminico', 'minvit']);
// Checked against a search by hand: for each dose tried, the product's content at that dose is a plain figure of the library (as the person's own ingredient would be) and the amount
// is held at that dose, so this uses nothing of the curves' code.
function byHand(json, S, st, c, q) {
  const r = S.rowOf(c.index), i = st.ingredients.findIndex((x) => x.index === c.index);
  return run(json, highs, { ...st, resp: undefined }, (p) => {
    for (const [col, { t, r: rec }] of Object.entries(c.eq)) for (const a of S.alsoIn?.[col] ? [col, S.alsoIn[col]] : [col]) p.set('Ingredientes', a + r, contentOf(c, { f: equation(t).f, r: rec }, kgOf(S))(q));
    if (c.u === 'day') { const o = p.solveModel.bind(p); p.solveModel = (m) => o({ ...m, cons: [...m.cons, { r: 0, sense: '=', hard: true, coef: m.cost.map((_, j) => (j === i ? 1 : 0)), rhs: q }] }); } else p.shares = [...(p.shares ?? []).filter((s) => s.i !== i), { i, lo: q, hi: q }].concat(st.ingredients.flatMap((_, j) => (j === i || p.shares?.some((s) => s.i === j) ? [] : [{ i: j, lo: 0, hi: 1 }]))).sort((a, b) => a.i - b.i);
  }).s;
}
// What J of each nutrient gains when every unit of the feed receives one unit of content.
function gives(json, S, st, index, tight, T) {
  const p = run(json, highs, { ...st, ingredients: st.ingredients.map((x) => (x.index === index ? { ...x, min: 0, max: S.defMax } : x)), resp: [{ index, u: 'pct', min: 1, max: 2, eq: Object.fromEntries(tight.map((c) => [c.col, { t: '0' }])) }] }).p, J = json.sheets.Formular;
  return tight.map(({ fr }, j) => { const f = J['J' + fr][0], c = /,\$?([A-Z]+)\$?7:/.exec(f)[1], s = p.slopes(c)[j]; return s * (/J\$?8\/1000|J\$8\/1000/.test(f) ? 1000 : /\*\$J\$8\)\/100/.test(f) ? (T * T) / 100 : T); });
}
for (const [id, S] of Object.entries(SPECIES)) {
  if (SKIP.has(id) || (only.length && !only.includes(id))) continue;
  const json = book(S), st = example(S, json), t0 = performance.now(), a = run(json, highs, st), t1 = performance.now(); if (a.s.status !== 'Optimal') { ok(false, `${id}: example`); continue; }
  const value = (s, r) => s.profit?.value ?? -costOf({ p: r.p, s }, st), E = a.s.E.slice(0, st.ingredients.length), T = E.reduce((x, y) => x + y, 0), top = E.indexOf(Math.max(...E)), get = a.p.book.get.bind(a.p.book);
  // the nutrients that the example is short of, and how much of them the feed holds
  const cols = nutCols(json, S), tight = cols.filter(({ fr }) => { const J = Number(get('Formular', 'J' + fr)), I = Number(get('Formular', 'I' + fr)); return I > 0 && near(J, I, 1e-6); }).slice(0, 3);
  ok(tight.length, `${id}: something is at its minimum`); if (!tight.length) continue;
  // 1) a content that does not change with the dose is the plain library
  const ing = st.ingredients[top], row = S.rowOf(ing.index), flat = { index: ing.index, u: 'pct', min: 1, max: 99, eq: Object.fromEntries(tight.map(({ col }) => [col, { t: String(Number(get('Ingredientes', col + row)) || 0) }])) };
  const b = run(json, highs, { ...st, resp: [flat] }); ok(b.s.status === 'Optimal' && near(value(b.s, b), value(a.s, a), 1e-7) && !b.s.check?.length, `${id}: a flat curve is the library (${value(b.s, b)} ${value(a.s, a)}) ${b.s.check}`);
  // 2) an additive that releases these nutrients with diminishing returns, in the place of something the formula does not use (or the last one)
  const spare = E.findIndex((e, i) => i !== top && e < 1e-9 && st.ingredients[i].index !== S.milk), at = spare >= 0 ? spare : st.ingredients.length - 1, x = st.ingredients[at], need = (fr) => Number(get('Formular', 'I' + fr)), dm = S.total(get);
  const daily = S.isDaily(st.set);
  for (const u of daily ? ['gt', 'day'] : ['gt']) {
    const max = u === 'gt' ? 2000 : T * 0.002 * 1000 * kgOf(S), k = perShare({ u }, kgOf(S)), ks = gives(json, S, st, x.index, tight, T); // at the largest dose about 10% of each requirement
    const c = { index: x.index, u, min: max / 100, max, eq: Object.fromEntries(tight.map(({ col, fr }, j) => { const per = (need(fr) * 0.1) / ks[j] / (1 - Math.exp(-4)); return [col, { t: `${per * (u === 'day' ? T * kgOf(S) : 1)}*(1-exp(-${4 / max}*x))`, r: 1 }]; })) };
    const price = [0.2, 1].map((f) => { const s0 = { ...st, ingredients: st.ingredients.map((y, i) => (i === at ? { ...y, min: 0, max: S.defMax, cost: 0 } : y)) }; return { s0, f }; });
    const free = run(json, highs, { ...price[0].s0, resp: [c] }); ok(free.s.status === 'Optimal' && !free.s.check?.length, `${id} ${u}: free additive ${free.s.status} ${free.s.check}`); if (free.s.status !== 'Optimal') continue;
    const gain = Math.max(0, value(free.s, free) - value(a.s, a)), amount = free.s.E[at];
    ok(gain > 0, `${id} ${u}: the additive is worth something (${gain}, ${amount})`);
    // dear enough for the best dose to be in the middle of the curve
    let cost = 1, r; for (let i = 0; i < 60; i++) { r = run(json, highs, { ...price[0].s0, ingredients: price[0].s0.ingredients.map((y, j) => (j === at ? { ...y, cost } : y)), resp: [c] }); const q = r.s.resp?.[0].x / max; if (q > 0.75) cost *= 1.8; else if (q < 0.1) cost /= 1.35; else break; }
    const s2 = { ...price[0].s0, ingredients: price[0].s0.ingredients.map((y, j) => (j === at ? { ...y, cost } : y)) }, t2 = performance.now(); r = run(json, highs, { ...s2, resp: [c] }); const t3 = performance.now(), q = r.s.resp[0].x / k, best = value(r.s, r);
    ok(r.s.status === 'Optimal' && !r.s.check?.length, `${id} ${u}: ${r.s.status} ${r.s.check}`);
    const hand = (z) => { const h = byHand(json, S, s2, c, z); return h.status === 'Optimal' ? h.profit?.value ?? -h.cost : -Infinity; }, mine = r.s.profit?.value ?? -r.s.cost, same = hand(q);
    ok(near(same, mine, 1e-6), `${id} ${u}: the formula at that dose, by hand (${same} ${mine})`);
    let over = -Infinity, where; for (const f of [0, 0.25, 0.5, 0.8, 0.9, 0.97, 1.03, 1.1, 1.25, 1.6, 2.5]) { const v = hand(f ? q * f : 1e-12); if (v > over) { over = v; where = f; } }
    ok(over <= mine + 1e-6 * Math.max(1, Math.abs(mine)), `${id} ${u}: no better dose by hand (${over} at ${where} x, ${mine})`);
    console.log(`  ${id} ${u}: dose ${r.s.resp[0].x.toPrecision(5)} of ${max.toPrecision(4)}, gain ${(best - value(a.s, a)).toPrecision(4)}; plain ${(t1 - t0).toFixed(0)} ms, with the curve ${(t3 - t2).toFixed(0)} ms`);
  }
}
console.log(`${n - bad} of ${n} checks passed`); process.exit(bad ? 1 : 0);
