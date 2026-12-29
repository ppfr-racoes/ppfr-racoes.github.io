// Broilers: the three ways of formulating. `risk` = { mode, p }:
//   none: the mean composition of the table (the workbook's own way). Z-score feeds the user puts on the list keep their own probability.
//   ing:  the Z-score of each ingredient. Every feed with standard deviations enters with its mean less z deviations: the workbook's own
//         Z-score feeds (Ingredientes 343, 345 and 347) and those of the user (js/mine.js), all at the probability p.
//   feed: the Z-score of the whole feed. The feeds enter at their mean, and the margin is taken once, from the deviation of the mixture (engine/frango.js).
//   mean: only for the comparison: every feed at its mean, whatever is on the list.
import { normsinv } from '../engine/xl.js?v=20261229a';

export const RISK = { mode: 'none', p: 75 }, RISK_RANGE = [50, 99], RISK_P = [75, 84, 95];
export const okRisk = (r) => !!r && ['none', 'ing', 'feed'].includes(r.mode) && typeof r.p === 'number' && r.p >= RISK_RANGE[0] && r.p <= RISK_RANGE[1];
export const zOfP = (p) => (p === 50 ? 0 : normsinv(p / 100));

const ownZ = (st, index) => st.custom?.ings.find((x) => x.z && x.index === index);
const meanOf = (st, S, index) => S.zFeeds.find(([, z]) => z === index)?.[0] ?? ownZ(st, index)?.z.from ?? index;

const NONE = { index: 1, cost: 0, min: 0, max: 0 }; // an empty place of the list
// The same ingredient twice (the example has corn plain and with the Z-score) would count as two: only one stays, the user's own
// deviations before the plain feed, and the plain feed before the workbook's Z-score.
function once(list, st, S) {
  const rank = (x) => (ownZ(st, x.index) ? 0 : S.zFeeds.some(([, z]) => z === x.index) ? 2 : 1), best = new Map();
  list.forEach((x, i) => { const k = meanOf(st, S, x.index); if (rank(x) !== 1 || twinOf(list, st, S, k, i)) { const b = best.get(k); if (b === undefined || rank(x) < rank(list[b])) best.set(k, i); } });
  return list.map((x, i) => { const b = best.get(meanOf(st, S, x.index)); return b === undefined || b === i ? x : NONE; });
}
const twinOf = (list, st, S, k, i) => list.some((y, j) => j !== i && y.index !== list[i].index && meanOf(st, S, y.index) === k);

export function arrange(st, S) {
  const { mode, p } = st.risk ?? RISK;
  if (mode === 'none' || !S.zFeeds) return st;
  const list = once(st.ingredients, st, S);
  if (mode !== 'ing') return { ...st, ingredients: list.map((x) => ({ ...x, index: meanOf(st, S, x.index) })), margin: mode === 'feed' ? zOfP(p) : 0 };
  const twin = new Map(S.zFeeds), c = st.custom;
  return {
    ...st, prob: st.prob.map(() => p), ingredients: list.map((x) => ({ ...x, index: twin.get(x.index) ?? x.index })),
    ...(c && { custom: {
      ings: c.ings.map((x) => (x.z ? { ...x, z: { ...x.z, p } } : x)),
      nuts: c.nuts.map((n) => ({ ...n, v: { ...Object.fromEntries(S.zFeeds.filter(([a]) => n.v[a] != null).map(([a, z]) => [z, n.v[a]])), ...n.v } })), // the user's own nutrients: as in the original
    } }),
  };
}

// The workbook's standard deviations of a library feed, { column: deviation }, or null. They stand in the row under its Z-score feed.
export function bookSd(book, S, index) {
  const z = S.zFeeds?.find((x) => x[0] === index)?.[1]; if (!z) return null;
  const r = S.rowOf(z) + 1, out = {};
  for (const a of rowCells(book.sheets.Ingredientes, r)) { const v = book.raw('Ingredientes', a)?.[0]; if (typeof v === 'number' && v) out[a.replace(/\d+/, '')] = v; }
  return out;
}
const NOT_NUT = new Set(['A', 'B', 'C', 'D', 'E', 'F']), rows = new WeakMap(); // the index, the name, the price and the limits
function rowCells(sheet, r) {
  if (!rows.has(sheet)) rows.set(sheet, new Map());
  const m = rows.get(sheet);
  if (!m.has(r)) m.set(r, Object.keys(sheet).filter((a) => a.replace(/^[A-Z]+/, '') === String(r) && !NOT_NUT.has(a.replace(/\d+/, ''))));
  return m.get(r);
}
// The places of the list whose ingredient has standard deviations, for engine/frango.js.
export const sdsOf = (book, st, S) => st.ingredients.flatMap((x, i) => {
  const own = ownZ(st, x.index), key = meanOf(st, S, x.index), sd = own ? own.z.sd : bookSd(book, S, key);
  return sd && Object.keys(sd).length ? [{ i, key, sd }] : [];
});

export function normsdist(x) { // the standard normal distribution, by the continued fraction or the series: exact to about 1e-14
  const a = Math.abs(x), f = Math.exp((-a * a) / 2) / Math.sqrt(2 * Math.PI); let q;
  if (a > 38) q = 0;
  else if (a > 5) { let b = a + 0.65; for (let k = 40; k > 0; k--) b = a + k / b; q = f / b; } else { let t = a, s = a; for (let k = 3; Math.abs(t) > 1e-17 && k < 400; k += 2) { t *= (a * a) / k; s += t; } q = 0.5 - f * s; }
  return x > 0 ? 1 - q : q;
}
