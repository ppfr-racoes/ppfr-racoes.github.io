// "Formular em": percentage of the feed, or amounts (g or kg per animal per day, as each workbook has them; g per kg where the tables are of the feed).
// A table has a basis of its own: per day, or of the feed (% or 100 g). st.unit, 'pct' or 'amt', is there only when the person chose the other one.
// Where the workbook has the same table on both bases (sows, layers and quails) the choice is the other table, as its buttons do; elsewhere the
// limits are read, and the results written, in the unit chosen. The requirements asked of the formula are the table's own either way.
//   way: 'pct' % of the feed; 'day' g or kg per animal per day; 'gkg' g per kg of feed
export const own = (S, set) => (S.isDaily(set) ? 'amt' : 'pct');
export const unitNow = (S, st) => st.unit ?? own(S, st.set);
export const wayOf = (S, st, unit = unitNow(S, st)) => (unit === 'pct' ? 'pct' : S.isDaily(st.set) ? 'day' : 'gkg');
export const converted = (S, st) => unitNow(S, st) !== own(S, st.set);
const WHOLE = { pct: 100, gkg: 1000 }; // the whole feed
const noMax = (S, way) => WHOLE[way] ?? S.defMax;
const tidy = (v) => +v.toPrecision(12);

// The same table on the other basis: the group whose id ends in _p instead of _d (or the contrary), at the same place.
export function twinOf(S, set) {
  const g = S.groupOf(set), id = g.id.replace(/_([dp])(24)?$/, (_, k, y) => `_${k === 'd' ? 'p' : 'd'}${y ?? ''}`);
  const q = id !== g.id && S.GROUPS.find((x) => x.id === id);
  return q && q.cols.length === g.cols.length && S.isDaily(q.cols[0]) !== S.isDaily(set) ? q.cols[g.cols.indexOf(set)] : null;
}
// What a daily table's animal eats, in the unit of the amounts.
export function intakeOf(S, st, json, set) {
  const v = Number(S.intakeOf ? S.intakeOf(json, set) : json.sheets.Nutrientes[set + '6']?.[0]);
  return v > 0 ? v : st.maxIntake;
}
// An ingredient's limits from one way to another. total: the feed eaten in a day; it is needed when one of them is per day.
export function convert(S, x, from, to, total) {
  if (from === to) return x;
  const share = (v) => (from === 'day' ? (v / total) * 100 : (v / WHOLE[from]) * 100), back = (p) => tidy(to === 'day' ? (p / 100) * total : (p / 100) * WHOLE[to]);
  const free = x.max >= noMax(S, from) || share(x.max) >= 100 - 1e-9;
  return { ...x, min: x.min > 0 ? back(Math.min(100, share(x.min))) : x.min, max: free ? (WHOLE[from] && WHOLE[to] && x.max > noMax(S, to) ? x.max : noMax(S, to)) : back(share(x.max)) }; // (the workbook's figure for "none" stays)
}
export const hasLimits = (S, st) => st.ingredients.some((x) => x.min > 0 || x.max < noMax(S, wayOf(S, st)));
// As the page shows a limit: a percentage above 100 (the workbook writes 10000 g for "no maximum") is 100.
export const shownLimit = (way, v) => (WHOLE[way] && v > WHOLE[way] ? WHOLE[way] : v);
// A limit that came from a conversion has many digits: four are shown, and the whole figure stays in the state.
export const shortLimit = (v) => (typeof v === 'number' && +v.toPrecision(6) !== v ? +v.toPrecision(4) : v);
// A maximum above the whole feed, once written in %, says nothing: the workbook's figure for "none".
export const overWhole = (unit, { k, u }, max) => unit !== '%' && u[0] === '%' && max * k >= 100;
// A library maximum (written for the table's own basis) in the way chosen.
export const libLimit = (S, st, v) => (!converted(S, st) || v >= S.defMax ? (converted(S, st) ? noMax(S, wayOf(S, st)) : v) : S.isDaily(st.set) ? v : tidy(v * 10));

// The unit that goes with another table: the chosen one stays while the basis is the same; a table with a twin, or of the other basis, comes in its own.
// The example's own limits keep their figures, as in the workbook, whose tables leave them as they are; those the person gave are converted.
export function moveUnit(S, was, st, json, exact) {
  const daily = S.isDaily(was.set) ? was.set : S.isDaily(st.set) ? st.set : null;
  if (own(S, was.set) !== own(S, st.set) || twinOf(S, st.set)) delete st.unit;
  const from = wayOf(S, was), to = wayOf(S, st); if (from === to) return;
  const total = daily && intakeOf(S, was, json, daily), I = json.sheets.Ingredientes, at = (c, r) => I[c + r]?.[0];
  const asIs = (x) => { if (exact || (converted(S, was) && !(x.max > WHOLE[from]))) return false; for (let r = 5; r < 5 + (S.maxIngs ?? 30); r++) if (at('B', r) === x.index) return (at('D', r) ?? 0) === x.min && (at('E', r) ?? S.defMax) === x.max; return false; };
  st.ingredients = st.ingredients.map((x) => (asIs(x) ? x : convert(S, x, from, to, total)));
}

// For the engine: the limits in the table's own unit. Percentages on a daily table cannot be turned into amounts before the formula says how much
// the animal eats, so they go as shares of the whole, which are rows of the model itself (engine/ppfr.js): the answer is exact.
export function native(S, st) {
  if (!converted(S, st)) return { st };
  if (!S.isDaily(st.set)) return { st: { ...st, ingredients: st.ingredients.map((x) => convert(S, x, 'gkg', 'pct')).map((x) => (x.max >= 100 ? { ...x, max: S.defMax } : x)) } };
  const shares = st.ingredients.map((x, i) => ({ i, lo: (x.min ?? 0) / 100, hi: Math.min(1, (x.max ?? 100) / 100) }));
  return { shares, st: { ...st, ingredients: st.ingredients.map((x) => ({ ...x, min: 0, max: x.max > 0 ? S.defMax : 0 })) } };
}

// How a nutrient's figures are written: { k, u }, the factor and the unit. unit: the workbook's; formula: its "supplied" cell, which must be a plain sum
// over the amounts (ratios and figures per kg stay as they are). feed: the feed of a day, in g; for cattle and horses, its dry matter (S.herd), named dm.
const PER_KG = { kcal: 'kcal/kg', Mcal: 'Mcal/kg', mg: 'mg/kg', mcg: 'mcg/kg', UI: 'UI/kg', FTU: 'FTU/kg', mEq: 'mEq/kg', meq: 'meq/kg' };
export function measure(S, st, fr, unit, formula, feed, dm) {
  const same = { k: 1, u: unit }, way = wayOf(S, st);
  if (S.limitUnit || way === 'day' || (fr === 8 && S.unit !== '%') || !/^=\(?SUMPRODUCT\([^()]*\)\)?$/.test(formula)) return same; // the supplements' figures are per kg already; row 8 is what the animal eats
  if (S.isDaily(st.set)) {
    if (!(feed > 0)) return same;
    const ms = S.herd ? ' ' + dm : '';
    if (unit === 'g') return { k: 100 / feed, u: '%' + ms };
    if (unit === 'kg') return { k: 1e5 / feed, u: '%' + ms };
    return PER_KG[unit] ? { k: 1000 / feed, u: PER_KG[unit] + ms } : same;
  }
  if (S.unit === '%') return way === 'gkg' && unit === '%' ? { k: 10, u: 'g/kg' } : same;
  if (way === 'gkg') return unit === 'g' ? { k: 10, u: 'g/kg' } : PER_KG[unit] ? { k: 10, u: PER_KG[unit] } : same; // tables written for 100 g of feed
  return unit === 'g' ? { k: 1, u: '%' } : PER_KG[unit] ? { k: 1, u: unit + '/100 g' } : same;
}
