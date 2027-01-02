// One formulation from the app's state, and the "what if" re-solves behind the Costs tab. Shared by the app and the tests.
// Every figure here comes from solving again with the workbook's own formulas; nothing is estimated from the LP alone.
import { SPECIES } from './species.js?v=20270102b';
import { apply, respCols } from './mine.js?v=20270102b';
import { native } from './unidade.js?v=20270102b';
import { arrange, adjust, lower, sdsOf, normsdist } from './zscore.js?v=20270102b';
import { equation, contentOf, perShare } from '../engine/resposta.js?v=20270102b';
import { isPhytase, makerCurve } from '../engine/fitase.js?v=20270102b';
import { rules, caps, letterOf, ROWS as SAFE } from './limites-dados.js?v=20270102b';

const MIN_STEP = 0.01; // requirement change tried: 1%
export const nutOff = (S) => S.nutOff ?? 2; // Formular row less its Nutrientes row
export const speciesOf = (st) => SPECIES[st.species ?? 'suinos'];

// An ingredient set aside keeps its place in the list, and the formula has none of it.
export const live = (st) => (st.ingredients.some((x) => x.off) ? { ...st, ingredients: st.ingredients.map((x) => (x.off ? { ...x, cost: x.cost ?? 0, min: 0, max: 0 } : x)) } : st);
export const configure = (p, all) => {
  const asked = live(all), S = speciesOf(asked), { st, shares } = native(S, arrange(asked, S)); // the ingredients as the way of formulating wants them (js/zscore.js), their limits in the table's unit (js/unidade.js)
  p.shares = shares; S.configure(p, st); if (st.custom) apply(p, S, st.custom);
  const curves = curvesOf(p, S, asked, st);
  if (asked.risk?.mode === 'ing' && S.zFeeds) S.cvs ? lower(p, asked, S) : adjust(p, S, st);
  if (st.margin > 0) p.risk = { z: st.margin, sds: sdsOf(p.book, asked, S) };
  p.useCurves(curves(), st.ingredients.length);
  const on = all.safe, id = S.id; // the safety limits, when asked for (js/limites-dados.js)
  if ((on?.n || on?.i) && SAFE[id]) p.safe = { n: st.ingredients.length, dm: SAFE[id].dm, letter: letterOf, rules: on.n ? rules(S, id, all.set, all) : [], caps: on.i ? caps(S, id, all.set, all) : [] };
};
// The response curves of the ingredients in the formula (engine/resposta.js): st.resp = [{ index, u, act, min, max, eq: { library column: { t: equation, r: 1 when it
// gives what the feed receives } } }]. Read twice: the library's figures before the Z-score of the ingredients lowers them, and after, as the curves are lowered by as much.
const kgOf = (S) => (S.unit === 'kg' ? 1 : 0.001);
const inUse = (S, st, c) => { const own = (i) => st.custom?.ings.find((y) => y.index === i)?.z?.from === c.index, at = (f) => st.ingredients.findIndex((x) => !x.off && f(x.index)), i = at((v) => v === c.index); return i >= 0 ? i : at(own); }; // or the person's Z-score of it
function curvesOf(p, S, asked, st) {
  const all = [...(asked.resp ?? []), ...makerCurves(p, S, asked)].filter((c) => !c.off && inUse(S, asked, c) >= 0 && Object.keys(c.eq).length), at = (a) => Number(p.book.get('Ingredientes', a)) || 0, w = kgOf(S);
  const list = all.map((c) => { const i = inUse(S, asked, c); return { c, i, mean: S.rowOf(c.index), row: S.rowOf(st.ingredients[i].index) }; }).filter(({ row, mean, i }) => st.ingredients[i].index === asked.ingredients[i].index || row !== mean && st.ingredients[i].max > 0);
  // A phytase with a curve of its own leaves the workbook's count of FTU: its dose goes from the smallest to the largest of the curve, and the other phytases keep theirs.
  if (S.activity) for (const { c, mean, row } of list) for (const r of new Set([mean, row])) { p.book.set('Ingredientes', S.activity.col + r, 0); if (kindsOf(S, c).includes('fit')) p.set('Ingredientes', S.activity.p[0] + r, `=${S.activity.p[1]}${r}`); } // and the phosphorus a phytase frees is its own (two broiler products pointed to another row)
  for (const g of list) g.was = Object.keys(g.c.eq).map((col) => at(col + g.mean));
  return () => list.map(({ c, i, mean, row, was }) => {
    const k = perShare(c, w); if (c.u === 'day' && !S.isDaily(asked.set)) throw new Error('A dose per day needs a table per day');
    return { c, i, row, mean, strict: !!(c.maker || c.mk), kinds: kindsOf(S, c), must: asked.ingredients[inUse(S, asked, c)].min > 0, day: c.u === 'day', lo: c.min / k, hi: c.max / k, cells: Object.entries(c.eq).map(([col, { t, r }], j) => ({ cols: S.alsoIn?.[col] ? [col, S.alsoIn[col]] : [col], off: asked.risk?.mode === 'ing' || row !== mean ? at(col + row) - was[j] : 0, at: contentOf(c, { f: equation(t).f, r }, w) })) };
  });
}
// What each curve came to in a formula: the dose, and for each nutrient the content of the product there and what the feed (or the day) receives.
export const curvesNow = (p, S, E) => p.curves.groups.map((g) => { const q = p.doseOf(g, E), w = kgOf(S); return { i: g.i, kinds: g.kinds, curve: g.c, x: q * perShare(g.c, w), eq: Object.fromEntries(g.ext.map((j) => { const e = p.curves.ext[j], v = e.at(q); return [e.cols[0], { content: v, supply: v * q * (g.day ? w : 1) }]; })) }; });
// Phytase as the makers recommend (st.maker, set by the page): each one follows its maker's table (engine/fitase.js) unless the person gave it a curve of their own.
// The formula takes none or a dose within the table, and one phytase only: the tables hold for the product alone, and two half doses would count as two first doses.
// The same holds for each kind of the ready-made enzymes (js/enzimas.js: c.mk, whose first part is the kind). Both rules are kept by engine/ppfr.js, broken().
// A complex (mix) brings xylanase and protease, so it takes the place of both.
const WITHIN = { mix: ['xil', 'pro'] };
const kindsOf = (S, c) => { const k = c.mk?.split('-')[0]; return k ? WITHIN[k] ?? [k] : isPhytase(S, c.index) ? ['fit'] : []; };
const baseOf = (st, x) => st.custom?.ings.find((y) => y.index === x.index)?.z?.from ?? x.index;
function makerCurves(p, S, st) {
  if (!st.maker || !S.activity) return [];
  const own = new Set((st.resp ?? []).filter((c) => !c.off).map((c) => c.index)), cols = () => respCols(p.json, S).map((c) => c.col);
  return [...new Set(st.ingredients.filter((x) => !x.off).map((x) => baseOf(st, x)))].filter((i) => isPhytase(S, i) && !own.has(i)).map((i) => makerCurve(p.json, S, i, cols, Number(p.book.get('Ingredientes', S.activity.col + S.rowOf(i))) || 0)).filter((c) => c.act > 0);
}
// `warm`: a Book of the same workbook kept from one run to the next by the Costs tab, whose runs differ in one cell: it spares working out the rest again.
export function run(json, highs, st, tweak, warm) {
  const p = new (speciesOf(st).Engine)(json, highs);
  configure(p, st);
  tweak?.(p);
  if (warm) { warm.adopt(p.book.inputs); p.book = warm; }
  const s = p.solve();
  if (p.curves && s.E) s.resp = curvesNow(p, speciesOf(st), s.E);
  if (p.risk && s.E) s.margins = p.margins(s.E); // Z-score of the whole feed: the margin of each minimum
  return { p, s };
}
// The cost the Solver minimises: per day (Formular K1) on daily-basis sets, else per 100 kg of feed (Formular I1).
export const costOf = ({ p, s }, st) => (s.status !== 'Optimal' ? null : Number(p.book.get('Formular', speciesOf(st).isDaily(st.set) ? 'K1' : 'I1')));

// The cost (see costOf) when one binding requirement is made 1% stricter: a minimum raised, a maximum lowered.
// Formular I_r / K_r read Nutrientes C / D of row r - 2 (some times J8), so scaling that cell scales the limit.
export function scaleLimit(p, S, fr, side, k) { // a requirement (or a maximum) made k times the table's
  const a = (side === 'min' ? 'C' : 'D') + (fr - nutOff(S)), f = p.book.raw('Nutrientes', a)?.[0];
  if (S.limitsFollowDiet && typeof f === 'string' && f.startsWith('=')) { p.set('Nutrientes', a, `=(${f.slice(1)})*${k}`); return; } // dairy: some maximums grow with the intake
  const v = Number(p.book.get('Nutrientes', a)) || 0;
  p.set('Nutrientes', a, v * k);
}
export const stricter = (json, highs, st, fr, side, warm) => costOf(run(json, highs, st, (p) => scaleLimit(p, speciesOf(st), fr, side, side === 'min' ? 1 + MIN_STEP : 1 - MIN_STEP), warm), st);

// The price per kg below which an ingredient that the formula left out starts to enter, found by re-solving.
// A generator: it yields after each solve so the page stays responsive. The LP's reduced cost gives a first guess,
// a bracket is grown around it, then halved until the price is known within 0.5% (or half a cent).
// Returns null when the ingredient does not enter even at price 0.
export function* enteringPrice(json, highs, st, i, guess, warm) {
  const price = st.ingredients[i].cost, tol = (x) => Math.max(0.005, 0.005 * x);
  function* enters(c) {
    const { s } = run(json, highs, { ...st, ingredients: st.ingredients.map((x, k) => (k === i ? { ...x, cost: c } : x)) }, null, warm);
    yield;
    return s.status === 'Optimal' && s.E[i] > 1e-6 * Math.max(1, s.E.reduce((a, b) => a + b, 0));
  }
  let lo = null, hi = price; // it enters at lo; at hi (to begin with, the current price) it does not
  if (guess > 0 && guess < price) {
    let d = tol(guess) / 2;
    if (yield* enters(guess - d)) {
      lo = guess - d;
      for (let x = guess + d; x < price; d *= 4, x = guess + d) { if (!(yield* enters(x))) { hi = x; break; } lo = x; }
    } else {
      hi = guess - d;
      for (d *= 4; guess - d > 0; d *= 4) { const x = guess - d; if (yield* enters(x)) { lo = x; break; } hi = x; }
    }
  }
  if (lo === null) { if (!(yield* enters(0))) return null; lo = 0; }
  while (hi - lo > tol(hi)) { const m = (lo + hi) / 2; if (yield* enters(m)) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
// First guess from the solved LP: objective coefficient less the reduced cost, back to price per kg
// (swine: the LP prices grams, price / 1000; broilers: % of the diet at the price per kg).
export const guessPrice = (s, i, st = {}) => (s.model.cost[i] - s.rc[i]) * speciesOf(st).priceScale;

// The three ways of formulating side by side (the Z-score tab): the cost the Solver minimises (costOf), or the profit, the formula, and the lowest probability of meeting a requirement
// among the nutrients whose variation is known. Each formula is judged the same way: its mean, by the workbook, against the deviation of the whole feed.
export function compareModes(json, highs, st) {
  const S = speciesOf(st), F = 'Formular';
  return ['mean', 'ing', 'feed'].map((mode) => {
    const asked = { ...st, risk: { ...st.risk, mode } }, r = run(json, highs, asked), { p, s } = r;
    if (s.status !== 'Optimal') return { mode, status: s.status };
    const out = { mode, status: s.status, cost: costOf(r, st), profit: s.profit?.value, E: s.E };
    arrange({ ...st, risk: { ...st.risk, mode: 'mean' } }, S).ingredients.forEach((x, i) => p.book.set('Ingredientes', 'B' + (5 + i), x.index)); // back to the mean composition
    p.unZ?.(); if (p.curves) { for (const e of p.curves.ext) Object.assign(e, { row: e.mean, off: 0 }); p.put(s.E); }
    p.sds = sdsOf(p.book, st, S); p.risk = null; p._forms = null;
    for (const [fr, forms] of p.spreadForms()) {
      const sd = p.asks(fr) ? p.spread(forms, s.E).s : 0; if (!(sd > 1e-12)) continue;
      const J = Number(p.book.get(F, 'J' + fr)), I = Number(p.book.get(F, 'I' + fr)), chance = normsdist((J - I) / sd);
      if (!(chance >= out.chance)) Object.assign(out, { chance, fr });
    }
    return out;
  });
}
