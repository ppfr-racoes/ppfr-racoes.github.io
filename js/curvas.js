// The Curves tab and the Phases tab: the same formulation solved again for each value of what the person varies, or for each table of a group.
// Like the Costs tab (js/run.js), every point is a new formulation with the workbook's own formulas; nothing is estimated between them.
import { run, costOf, speciesOf, scaleLimit, configure, nutOff } from './run.js?v=20270101c';
import { moveUnit } from './unidade.js?v=20270101c';
import { NO_MAX } from './mine.js?v=20270101c';

// q: what varies. { kind: 'price', i } the price of the ingredient in place i; { kind: 'incl', i } its amount, held; { kind: 'need', fr, side } a requirement (side: min, max, or both
// when they are the same figure), as a multiple of the table's; { kind: 'field', at, id, scale, step } a figure of the form: at = 'calc' (animal data), 'profit', 'intake' or 'risk' (probability).
export function vary(st, q, x) { // [state, tweak] for js/run.js, run()
  const S = speciesOf(st);
  if (q.kind === 'price' || q.kind === 'incl') return [{ ...st, ingredients: st.ingredients.map((g, k) => (k !== q.i ? g : q.kind === 'price' ? { ...g, cost: x } : { ...g, off: false, min: x, max: x })) }];
  if (q.kind === 'need') return [st, (p) => { for (const side of q.side === 'both' ? ['min', 'max'] : [q.side]) scaleLimit(p, S, q.fr, side, x); }];
  if (q.at === 'calc') return [{ ...st, calc: { ...st.calc, [st.set]: { ...st.calc[st.set], [q.id]: q.exact ? x : Math.round(x * (q.scale || 1)) } } }];
  if (q.at === 'profit') return [{ ...st, profit: { ...st.profit, [q.id]: x } }];
  if (q.at === 'risk') return [{ ...st, risk: { ...st.risk, p: x } }];
  return [{ ...st, maxIntake: x }];
}
// One formulation, reduced to what the page shows: cost (as costOf) or profit, and each place's share of the formula, in %.
export function point(json, highs, st, x, tweak, warm, fr) { // fr: a nutrient whose content is wanted too
  const r = run(json, highs, st, tweak, warm); if (r.s.status !== 'Optimal') return { x, ok: false };
  const get = r.p.book.get.bind(r.p.book), total = speciesOf(st).total(get);
  return { x, ok: true, cost: costOf(r, st), per100: Number(get('Formular', 'I1')), profit: r.s.profit?.value, total, content: fr ? Number(get('Formular', 'J' + fr)) : undefined, pct: r.s.E.slice(0, st.ingredients.length).map((e) => (e / total) * 100) };
}
// The requirements that a curve can be drawn for: [{ fr, side, limit }], limit as Formular has it. `solved`: the program after formulating.
// Left out: those not taken from the table (a colour's pigments, the energy the profit is sought over), those that change with the formula itself
// (beef: the degradable protein follows the diet's energy), and the maximums the formula is far from, whose curve would be a flat line.
export function needs(json, st, solved) {
  const S = speciesOf(st), p = new S.Engine(json, null), out = new Map(); configure(p, st);
  const at = (q, sh, a) => Number(q.book.get(sh, a)) || 0, close = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1e-9, Math.abs(b));
  for (const [lc, fr, , rc] of solved.pairs()) {
    const side = lc === 'I' && rc === 'J' ? 'min' : lc === 'J' && rc === 'K' ? 'max' : null; if (!side || S.skipCost?.includes(fr) || S.skipCurve?.includes(fr) || (st.skin && (fr === 100 || fr === 101))) continue;
    const col = side === 'min' ? 'I' : 'K', limit = at(solved, 'Formular', col + fr), J = at(solved, 'Formular', 'J' + fr);
    if (!(limit > 0) || limit >= NO_MAX || (S.limitsFollowDiet && !close(at(p, 'Formular', col + fr), limit)) || at(p, 'Nutrientes', (side === 'min' ? 'C' : 'D') + (fr - nutOff(S))) <= 0) continue;
    const was = out.get(fr + 'min'); if (side === 'max' && was && close(was.limit, limit)) { was.side = 'both'; continue; }
    if (side === 'min' || J > limit * 0.6) out.set(fr + side, { fr, side, limit });
  }
  return [...out.values()].sort((a, b) => a.fr - b.fr);
}
const MOST = 140; // formulations in one curve, at most
// A generator: it yields after each formulation, so that the worker can stop it. Returns the points in order of x.
// Where the formula changes at once (an ingredient's share against its own price) or stops being possible, the place is searched by halves.
export function* sweep(json, highs, st, q, xs, warm) {
  const at = (x) => { const [s, tweak] = vary(st, q, x); return point(json, highs, s, x, tweak, warm, q.fr); }, out = []; let n = 0;
  for (const x of xs) { out.push(at(x)); n++; yield; }
  if (q.step || q.plain) return out; // a figure in whole steps (days, for one), or only the cost is wanted
  // where the profit is sought the shares change a little at every point: only the larger changes are looked for
  const least = out.some((p) => p.profit != null) ? 1 : 0.02, apart = (a, b) => a.ok !== b.ok || (q.kind === 'price' && a.ok && Math.abs(a.pct[q.i] - b.pct[q.i]) > least), close = (xs.at(-1) - xs[0]) / 3000;
  for (let k = 1; k < out.length && n < MOST; k++) if (out[k].x - out[k - 1].x > close && apart(out[k - 1], out[k])) { out.splice(k, 0, at((out[k - 1].x + out[k].x) / 2)); k--; n++; yield; }
  return out;
}

// The state with another requirement table, as the page's list leaves it when one is chosen: the data that go with the table, the calf's milk and the selenium source.
export function withSet(state, set, json, lib, exact) { // exact: every limit goes to the other table's unit (js/unidade.js)
  if (set === state.set) return state;
  const S = speciesOf(state), from = state.set, st = { ...state, set, calc: { ...state.calc }, ingredients: state.ingredients.slice() }, daily = S.isDaily(set);
  if (S.keepCalc === true || S.keepCalc?.(from, set)) st.calc[set] = { ...state.calc[from] };
  if (S.intakeOf && daily) st.maxIntake = S.intakeOf(json, set); // hens: each table's own intake (its button writes K7)
  else if (S.id === 'suinos' && daily && !S.CALCS[set]) st.maxIntake = Math.max(st.maxIntake, json.sheets.Nutrientes[set + '6'][0]);
  if (S.milkOf) st.profit = { ...st.profit, milk: S.milkOf(json, set) };
  moveUnit(S, state, st, json, exact);
  syncMilk(S, st, lib); syncExtra(S, st, from);
  return st;
}
const hasMilk = (S, st) => st.ingredients.some((x) => x.index === S.milk);
export const maxIngs = (S, st) => (S.maxIngs ?? 30) - (S.milk && st && !hasMilk(S, st) ? 1 : 0); // beef: the 25th place is the calf's milk
export function syncMilk(S, st, lib) { // beef: the nursing calves' table comes with the milk they suckle; the others do without it
  if (!S.milk || hasMilk(S, st) === S.milkSet.includes(st.set)) return false;
  if (hasMilk(S, st)) st.ingredients = st.ingredients.filter((x) => x.index !== S.milk);
  else st.ingredients.push({ index: S.milk, cost: 0, min: 0, max: S.libMax(lib, S.milk) });
  return true;
}
// Beef: the 2023 tables open with a selenium source, which the example's mineral mixes alone do not cover. It comes when one of these
// tables is chosen after another one, and goes, if left as it came, when they are left; removed by the user, it stays out.
export function syncExtra(S, st, before) {
  const x = S.extra; if (!x || x.with(st.set) === x.with(before)) return false;
  const at = st.ingredients.findIndex((y) => y.index === x.index), y = st.ingredients[at];
  if (x.with(st.set)) { if (y || st.ingredients.length >= maxIngs(S, st)) return false; st.ingredients.push({ index: x.index, cost: x.cost, min: 0, max: 100 }); }
  else { if (!y || y.cost !== x.cost || y.min !== 0 || y.max !== 100) return false; st.ingredients.splice(at, 1); }
  return true;
}
// Every table asked for, with the same ingredients, prices and limits. Each answer says which ingredient its shares belong to.
export function* phases(json, highs, st, sets, lib, warm) {
  const out = [];
  for (const set of sets) { const s = withSet(st, set, json, lib); out.push({ set, ...point(json, highs, s, undefined, null, warm), index: s.ingredients.map((x) => x.index) }); yield; }
  return out;
}

// Evenly spaced values from a to b, with `here` (the present value) among them.
export function steps(a, b, here, n = 25, step = 0) { // step: the figure goes in multiples of it
  const xs = Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1)).map((x) => +(step ? Math.round(x / step) * step : x).toPrecision(12)).filter((x) => x >= a && x <= b);
  if (here > a && here < b) { const k = xs.reduce((m, x, i) => (Math.abs(x - here) < Math.abs(xs[m] - here) ? i : m), 0); if (k > 0 && k < xs.length - 1 && Math.abs(xs[k] - here) < (b - a) / (4 * n)) xs[k] = here; else xs.push(here); }
  return [...new Set(xs)].sort((p, q) => p - q);
}
