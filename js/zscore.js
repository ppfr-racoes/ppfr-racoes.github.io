// The three ways of formulating, in every animal and in the supplements. `risk` = { mode, p }, and cv in the supplements (S.cvs, below):
//   none: the mean composition of the table (the workbook's own way). Z-score feeds the user puts on the list keep their own probability.
//   ing:  the Z-score of each ingredient. Every feed with standard deviations enters with its mean less z deviations: the workbook's own
//         Z-score feeds (broilers: Ingredientes 343, 345 and 347; the others: tools/zscore.mjs) and those of the user (js/mine.js), all at the probability p.
//         The deviations of the published tables (js/desvios.js) are taken off in the formulation's own copy of the library (adjust).
//   feed: the Z-score of the whole feed. The feeds enter at their mean, and the margin is taken once, from the deviation of the mixture (engine/ppfr.js).
//   mean: only for the comparison: every feed at its mean, whatever is on the list.
import { normsinv, colStr } from '../engine/xl.js?v=20261229d';
import { NUTS, CV, COLS, FEEDS } from './desvios.js?v=20261229d';

export const RISK = { mode: 'none', p: 75 }, RISK_RANGE = [50, 99], RISK_P = [75, 84, 95];
export const RISK_CV = 5, CV_RANGE = [0, 30];
export const okRisk = (r) => !!r && ['none', 'ing', 'feed'].includes(r.mode) && typeof r.p === 'number' && r.p >= RISK_RANGE[0] && r.p <= RISK_RANGE[1]
  && (r.cv === undefined || (typeof r.cv === 'number' && r.cv >= CV_RANGE[0] && r.cv <= CV_RANGE[1]));
export const zOfP = (p) => (p === 50 ? 0 : normsinv(p / 100));

const ownZ = (st, index) => st.custom?.ings.find((x) => x.z && x.index === index);
const meanOf = (st, S, index) => S.zFeeds.find(([, z]) => z === index)?.[0] ?? ownZ(st, index)?.z.from ?? index;

const none = (S) => ({ index: S.blank ?? 1, cost: 0, min: 0, max: 0 }); // an empty place of the list
// The same ingredient twice (the example has corn plain and with the Z-score) would count as two: only one stays, the user's own
// deviations before the plain feed, and the plain feed before the workbook's Z-score.
function once(list, st, S) {
  const rank = (x) => (ownZ(st, x.index) ? 0 : S.zFeeds.some(([, z]) => z === x.index) ? 2 : 1), best = new Map();
  list.forEach((x, i) => { const k = meanOf(st, S, x.index); if (rank(x) !== 1 || twinOf(list, st, S, k, i)) { const b = best.get(k); if (b === undefined || rank(x) < rank(list[b])) best.set(k, i); } });
  return list.map((x, i) => { const b = best.get(meanOf(st, S, x.index)); return b === undefined || b === i ? x : none(S); });
}
const twinOf = (list, st, S, k, i) => list.some((y, j) => j !== i && y.index !== list[i].index && meanOf(st, S, y.index) === k);

export function arrange(st, S) {
  const { mode, p } = st.risk ?? RISK;
  if (mode === 'none' || !S.zFeeds) return st;
  const list = once(st.ingredients, st, S);
  if (mode !== 'ing') return { ...st, ingredients: list.map((x) => ({ ...x, index: meanOf(st, S, x.index) })), margin: mode === 'feed' ? zOfP(p) : 0 };
  const twin = new Map(S.zFeeds), c = st.custom;
  return {
    ...st, prob: S.zFeeds.map(() => p), ingredients: list.map((x) => ({ ...x, index: twin.get(x.index) ?? x.index })),
    ...(c && { custom: {
      ings: c.ings.map((x) => (x.z ? { ...x, z: { ...x.z, p, sd: fit(x.z.sd, S) } } : x)),
      nuts: c.nuts.map((n) => ({ ...n, v: { ...Object.fromEntries(S.zFeeds.filter(([a]) => n.v[a] != null).map(([a, z]) => [z, n.v[a]])), ...n.v } })), // the user's own nutrients: as in the original
    } }),
  };
}

// The deviations as the two options with a Z-score use them. The broiler workbook gives the fat a negative one, which raises it, for the sake of its
// maximum: where the fat has a minimum instead (S.fatLeast: dogs, cats, rabbits, ostriches) it is lowered like the others. And in the ruminants and the horses
// the dry matter is the intake, not a nutrient (S.atMean): with less of it the feed would fit more than the largest intake, at the same energy.
const fit = (sd, S) => (S.atMean || S.fatLeast ? Object.fromEntries(Object.entries(sd).flatMap(([c, d]) => (S.atMean?.includes(c) ? [] : [[c, S.fatLeast ? Math.abs(d) : d]]))) : sd);
// The same in the Z-score feeds of tools/zscore.mjs, for the Z-score of the ingredients; picked by hand, they stay as they are.
export function adjust(p, S, st) {
  const I = 'Ingredientes', cells = p.json.sheets[I];
  for (const [from, z] of S.atMean || S.fatLeast ? S.zFeeds : []) for (const a of rowCells(cells, S.rowOf(z))) {
    const c = a.replace(/\d+/, ''), f = String(cells[a][0]);
    if (S.atMean?.includes(c)) p.set(I, a, `=${c}${S.rowOf(from)}`); else if (S.fatLeast && f.includes("-'Z-score'!")) p.set(I, a, f.replace("-'Z-score'!", "+'Z-score'!"));
  }
  // The published tables: every other feed of the list, and what the workbook's Z-score feeds leave at the mean (the amino acids). Only what the chosen
  // requirements have a minimum for: taking a margin off the fibre, say, would loosen its maximum. (Dogs and cats: their energy is worked out from the rest.)
  const z = zOfP(st.risk.p), least = S.zEnergy === 'calc' ? null : leastCols(p, S), put = new Map();
  for (const { index } of st.ingredients) {
    if (ownZ(st, index)) continue;
    const from = S.zFeeds.find((x) => x[1] === index)?.[0], key = from ?? index, had = from ? rowSd(p.json, S, from) : {};
    for (const [c, d] of Object.entries(tableSd(p.book, S, key))) if (!(c in had) && (!least || least.has(c))) put.set(c + S.rowOf(index), Math.max(0, Number(p.book.get(I, c + S.rowOf(key))) - z * d));
  }
  // Dogs and cats: less protein or fibre gives more energy in the sheet's formula, so energy worked out from the lowered figures could come out above the
  // mean. It is the energy of the mean composition less z times the deviation that the whole feed's margin uses.
  if (S.zEnergy === 'calc') for (const { index } of st.ingredients) {
    if (ownZ(st, index)) continue;
    const key = meanOf(st, S, index), sd = bookSd(p.book, S, key); if (!sd) continue;
    for (const [c, d] of Object.entries(workedOut(p.book, S, S.rowOf(key), sd))) put.set(c + S.rowOf(index), Math.max(0, Number(p.book.get(I, c + S.rowOf(key))) - z * Math.abs(d)));
  }
  for (const [a, v] of put) p.set(I, a, v);
  p.unZ = () => { for (const a of put.keys()) p.book.unset(I, a); }; // back to the library's means
}
// The library columns the chosen requirements have a minimum for: Formular row fr reads Nutrientes C, nutOff rows above; a formula may follow the diet.
export const leastCols = (p, S) => new Map([...p.marginCols()].filter(([fr]) => { const a = 'C' + (fr - (S.nutOff ?? 2)); return Number(p.book.get('Nutrientes', a)) > 0 || String(p.book.raw('Nutrientes', a)?.[0])[0] === '='; }).map(([fr, c]) => [c.col, fr]));

// The deviations of the published tables for a library feed, { column: deviation }: the coefficient of variation of the feed (js/desvios.js, written by
// tools/desvios.mjs) times the library's own mean. Broilers' energy has one too; that of the other birds is the same column of theirs.
const parsed = new Map(), pairs = (t) => t.split(' ').map((x) => x.split(':')), KIN = { lucro: 'frango', gatos: 'caes' };
function tableOf(S) {
  const id = KIN[S.id] ?? S.id;
  if (!parsed.has(id)) parsed.set(id, FEEDS[id] ? { cols: pairs(COLS[id]).map(([c, n]) => [c, NUTS.indexOf(n)]), feeds: new Map(pairs(FEEDS[id]).map(([i, k]) => [+i, k])) } : null);
  return parsed.get(id);
}
export const tableCount = (S) => tableOf(S)?.feeds.size ?? 0; // how many ingredients of the library have deviations
export function tableSd(book, S, index) {
  const T = tableOf(S), cv = CV[T?.feeds.get(index)], out = {}; if (!cv) return out;
  for (const [c, n] of T.cols) { const mean = Number(book.get('Ingredientes', c + S.rowOf(index))); if (cv[n] && mean > 0) out[c] = +((mean * cv[n]) / 100).toPrecision(6); }
  return out;
}

// The supplements: their workbooks have no deviations and no Z-score feeds. S.cvs has the coefficients of variation, in %, that are published
// (js/names-suplementos.js), { index: { column: cv } }; every other source, and what the user adds, takes the one the user sets, risk.cv.
const cvSd = (book, S, index, cv = RISK_CV) => Object.fromEntries(S.sdRows.flatMap((fr) => {
  const c = colStr(fr - 1), mean = Number(book.get('Ingredientes', c + S.rowOf(index))) || 0, d = +((mean * (S.cvs[index]?.[c] ?? cv)) / 100).toPrecision(6);
  return d > 0 ? [[c, d]] : [];
}));
// Their Z-score of the ingredients: the sources of the list, lowered in the formulation's own copy of the library, in what the chosen levels ask for (as adjust does).
export function lower(p, st, S) {
  const I = 'Ingredientes', z = zOfP(st.risk.p), least = leastCols(p, S), cells = [...new Set(arrange(st, S).ingredients.map((x) => x.index))].filter((i) => !ownZ(st, i))
    .flatMap((i) => Object.entries(cvSd(p.book, S, i, st.risk.cv)).filter(([c]) => least.has(c)).map(([c, d]) => { const a = c + S.rowOf(i); return [a, Number(p.book.get(I, a)), d, p.book.inputs[`${I}!${a}`]]; }));
  for (const [a, mean, d] of cells) p.set(I, a, Math.max(0, mean - z * d));
  p.unZ = () => { for (const [a, , , was] of cells) if (was === undefined) p.book.unset(I, a); else p.set(I, a, was); };
}

// The workbook's standard deviations of a library feed, { column: deviation }, or null. The other animals' stand in the formulas of its Z-score
// feed, =MAX(0,I103+'Z-score'!$C$2*9.4) (C = -z); the broilers', in the row under it. Fat has a negative one: the workbook adds it.
// What the workbook gives no deviation for has that of the published tables.
export function bookSd(book, S, index, cv) {
  if (S.cvs) return cvSd(book, S, index, cv);
  if (!S.zFeeds) return null;
  const out = { ...tableSd(book, S, index), ...fit(rowSd(book, S, index), S) };
  return Object.keys(out).length ? out : null;
}
function rowSd({ sheets }, S, index) { // the workbook's alone
  const z = S.zFeeds.find((x) => x[0] === index)?.[1], out = {}; if (!z) return out;
  const r = S.rowOf(z) + 1, I = sheets.Ingredientes;
  for (const a of rowCells(I, r - 1)) { const m = /([+-])'Z-score'!\$C\$\d+\*([\d.e-]+)\)$/.exec(String(I[a][0])); if (m) out[a.replace(/\d+/, '')] = m[1] === '-' ? -m[2] : +m[2]; }
  if (Object.keys(out).length) return out;
  for (const a of rowCells(I, r)) { const v = I[a][0]; if (typeof v === 'number' && v) out[a.replace(/\d+/, '')] = v; }
  return out;
}
const NOT_NUT = new Set(['A', 'B', 'C', 'D', 'E', 'F']), rows = new WeakMap(); // the index, the name, the price and the limits
function rowCells(sheet, r) {
  if (!rows.has(sheet)) rows.set(sheet, new Map());
  const m = rows.get(sheet);
  if (!m.has(r)) m.set(r, Object.keys(sheet).filter((a) => a.replace(/^[A-Z]+/, '') === String(r) && !NOT_NUT.has(a.replace(/\d+/, ''))));
  return m.get(r);
}
// The places of the list whose ingredient has standard deviations, for engine/ppfr.js.
export const sdsOf = (book, st, S) => st.ingredients.flatMap((x, i) => {
  const own = ownZ(st, x.index), key = meanOf(st, S, x.index), sd = own ? fit(own.z.sd, S) : bookSd(book, S, key, st.risk?.cv);
  if (!sd || !Object.keys(sd).length) return [];
  const twins = Object.fromEntries(Object.entries(S.alsoIn ?? {}).flatMap(([c, d]) => (sd[c] ? [[d, sd[c]]] : []))); // a figure written in two columns
  return [{ i, key, sd: { ...sd, ...twins, ...workedOut(book, S, S.rowOf(key), sd) } }];
});
// Dogs and cats: the energy is worked out from the composition. Its deviation is what the sheet's formula gives with every nutrient one deviation below
// the mean, as with the Z-score of the ingredients.
function workedOut(book, S, r, sd) {
  if (S.zEnergy !== 'calc') return null;
  const I = 'Ingredientes', cells = S.compOver.filter((c) => String(book.raw(I, c + r)?.[0])[0] === '='), read = () => cells.map((c) => Number(book.get(I, c + r)) || 0);
  const at0 = read(), put = Object.keys(sd).map((c) => [c + r, Number(book.get(I, c + r)) || 0, sd[c]]).filter(([, v]) => v), had = put.map(([a]) => [a, `${I}!${a}` in book.inputs, book.inputs[`${I}!${a}`]]);
  for (const [a, v, d] of put) book.set(I, a, Math.max(0, v - d));
  const at1 = read();
  for (const [a, was, v] of had) if (was) book.set(I, a, v); else book.unset(I, a);
  return Object.fromEntries(cells.flatMap((c, k) => (Math.abs(at0[k] - at1[k]) > 1e-12 ? [[c, at0[k] - at1[k]]] : [])));
}

export function normsdist(x) { // the standard normal distribution, by the continued fraction or the series: exact to about 1e-14
  const a = Math.abs(x), f = Math.exp((-a * a) / 2) / Math.sqrt(2 * Math.PI); let q;
  if (a > 38) q = 0;
  else if (a > 5) { let b = a + 0.65; for (let k = 40; k > 0; k--) b = a + k / b; q = f / b; } else { let t = a, s = a; for (let k = 3; Math.abs(t) > 1e-17 && k < 400; k += 2) { t *= (a * a) / k; s += t; } q = 0.5 - f * s; }
  return x > 0 ? 1 - q : q;
}
