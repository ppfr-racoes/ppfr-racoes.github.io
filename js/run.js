// One formulation from the app's state, and the "what if" re-solves behind the Costs tab. Shared by the app and the tests.
// Every figure here comes from solving again with the workbook's own formulas; nothing is estimated from the LP alone.
import { SPECIES } from './species.js?v=20270101a';
import { apply } from './mine.js?v=20270101a';
import { native } from './unidade.js?v=20270101a';
import { arrange, adjust, lower, sdsOf, normsdist } from './zscore.js?v=20270101a';

const MIN_STEP = 0.01; // requirement change tried: 1%
export const nutOff = (S) => S.nutOff ?? 2; // Formular row less its Nutrientes row
export const speciesOf = (st) => SPECIES[st.species ?? 'suinos'];

// An ingredient set aside keeps its place in the list, and the formula has none of it.
export const live = (st) => (st.ingredients.some((x) => x.off) ? { ...st, ingredients: st.ingredients.map((x) => (x.off ? { ...x, cost: x.cost ?? 0, min: 0, max: 0 } : x)) } : st);
export const configure = (p, all) => {
  const asked = live(all), S = speciesOf(asked), { st, shares } = native(S, arrange(asked, S)); // the ingredients as the way of formulating wants them (js/zscore.js), their limits in the table's unit (js/unidade.js)
  p.shares = shares; S.configure(p, st); if (st.custom) apply(p, S, st.custom);
  if (asked.risk?.mode === 'ing' && S.zFeeds) S.cvs ? lower(p, asked, S) : adjust(p, S, st);
  if (st.margin > 0) p.risk = { z: st.margin, sds: sdsOf(p.book, asked, S) };
};
// `warm`: a Book of the same workbook kept from one run to the next by the Costs tab, whose runs differ in one cell: it spares working out the rest again.
export function run(json, highs, st, tweak, warm) {
  const p = new (speciesOf(st).Engine)(json, highs);
  configure(p, st);
  tweak?.(p);
  if (warm) { warm.adopt(p.book.inputs); p.book = warm; }
  const s = p.solve();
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
    p.unZ?.(); p.sds = sdsOf(p.book, st, S); p.risk = null; p._forms = null;
    for (const [fr, forms] of p.spreadForms()) {
      const sd = p.asks(fr) ? p.spread(forms, s.E).s : 0; if (!(sd > 1e-12)) continue;
      const J = Number(p.book.get(F, 'J' + fr)), I = Number(p.book.get(F, 'I' + fr)), chance = normsdist((J - I) / sd);
      if (!(chance >= out.chance)) Object.assign(out, { chance, fr });
    }
    return out;
  });
}
