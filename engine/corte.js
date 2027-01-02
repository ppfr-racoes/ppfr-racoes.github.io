// PPFR Bovinos de Corte (v2.1, 2021): the beef workbook's own formulas (via xl.js) + its saved Solver model, solved with HiGHS.
// Amounts E8:E32 are kg as fed per animal per day; the Solver minimises K1, the cost per animal per day.
// The requirements are the BR-Corte equations (Nutrientes rows 129..241) and some depend on the diet itself:
// - TDN, trace minerals: linear in the dry matter the diet gives (J8);
// - microbial protein, hence crude (row 10) and degradable (row 13) protein and the NNP maximum (row 30): linear in the crude
//   protein (J10) and the TDN (J9) given, but with a TDN² term;
// - the largest intake (row 8) and what follows it: a small term in NC = concentrate / dry matter (J45 / J8).
// Beside the workbook's tables there are those of BR-CORTE 2023 (written into corte.json by tools/br-corte-2023.mjs; pairs EA:EB on).
// With TDN and NC held the model is linear. A branch and bound over these two proves the cheapest diet (see solve).
import { PPFR } from './ppfr.js?v=20270102a';
import { useTable, nextCol } from './leite.js?v=20270102a';
export { nextCol };

const F = 'Formular', FEEDS = 25, ROWS = Array.from({ length: FEEDS }, (_, i) => 8 + i);
const DM = 'J8', TDN = 'J9', CP = 'J10', CONC = 'J45';
export const MILK = 2; // library index of the calf's own milk (row 41): only the nursing calf table allows it, up to the dam's yield (E41)
export const CALF23 = 'FC'; // the nursing calf table of BR-CORTE 2023
const dot = (c, E) => c.reduce((s, x, i) => s + x * E[i], 0);

export class Corte extends PPFR {
  useRequirementColumn(col) { // Macro1..Macro18
    useTable(this, col, 46);
    if (col === CALF23) this.book.set('Ingredientes', 'E41', '=BRCorte2023!$Q$5'); // the most milk the calf gets: the dam's yield, by the 2023 equation
  }
  // Up to 25 feeds: {index (library row 39 + index), cost per kg, min kg, max kg}; unused slots get index 1 (blank row 40).
  // The workbook keeps its last slot for the milk, with a limit of its own (E29) and without the concentrate formula (AR29 is
  // empty: milk is no concentrate); here both go with the milk to any slot.
  useIngredients(list) {
    const limit = this.json.sheets.Ingredientes.E29[0];
    for (let i = 0; i < FEEDS; i++) {
      const x = list[i], r = 5 + i, max = x ? x.max ?? 100 : 0;
      this.book.set('Ingredientes', 'B' + r, x ? x.index : 1);
      this.book.set('Ingredientes', 'AR' + r, x?.index === MILK ? 0 : `=(1-AB${r})*G${r}`);
      this.book.set('Ingredientes', 'C' + r, x ? x.cost : 0);
      this.book.set('Ingredientes', 'D' + r, x ? x.min ?? 0 : 0);
      this.book.set('Ingredientes', 'E' + r, x?.index === MILK ? `=IF((${limit.slice(1)})<${max},${limit.slice(1)},${max})` : max);
    }
  }
  fullScale() { return 30; }

  coefs(r) {
    const m = /^=SUMPRODUCT\(\$E\$8:\$E\$32,([A-Z]+)7:\1(?:31)\)$/.exec(String(this.json.sheets[F]['J' + r]?.[0] ?? ''));
    if (!m) throw new Error(`Unknown J${r} form`);
    return this.column(m[1], ROWS);
  }
  // The limits' values when the diet gives this much dry matter, TDN, crude protein and concentrate.
  limitsAt(cells, { S, T, P, n }) {
    const put = { [DM]: S, [TDN]: T, [CP]: P, [CONC]: n * S };
    for (const a in put) this.book.set(F, a, put[a]);
    const v = cells.map((a) => this.num(F, a));
    for (const a in put) this.book.unset(F, a);
    return v;
  }
  // Every limit as  a + s·S + p·P + t·T + q·T² + d·D, D being what NC adds to the largest intake K8: read off the workbook's
  // formulas at a few diets, and checked at two others.
  parts() {
    const pairs = this.pairs().filter(([lc]) => lc !== 'D' && lc !== 'E'), cells = pairs.map(([lc, lr, rel, rc]) => {
      if (rel !== '<=' || !((lc === 'I' && rc === 'J') || (lc === 'J' && rc === 'K'))) throw new Error(`Unexpected constraint ${lc}${lr}`);
      return (lc === 'I' ? 'I' : 'K') + lr;
    });
    const at = (o) => this.limitsAt([...cells, 'K8'], { S: 8, T: 4, P: 800, n: 0, ...o }), k = cells.length;
    const v0 = at({}), vS = at({ S: 4 }), vP = at({ P: 400 }), t1 = at({ T: 2 }), t2 = at({ T: 6 }), v1 = at({ n: 1 }), D1 = v1[k] - v0[k];
    const lim = cells.map((c, i) => {
      const q = (t1[i] + t2[i] - 2 * v0[i]) / 8, t = (t2[i] - t1[i]) / 4 - 8 * q, s = (v0[i] - vS[i]) / 4, p = (v0[i] - vP[i]) / 400, d = D1 ? (v1[i] - v0[i]) / D1 : 0;
      return { s, p, t, q, d, a: v0[i] - 8 * s - 800 * p - 4 * t - 16 * q };
    });
    const extra = (n) => (D1 ? this.limitsAt(['K8'], { S: 8, T: 4, P: 800, n })[0] - v0[k] : 0);
    for (const o of [{ S: 6.3, T: 3.1, P: 930, n: 0.37 }, { S: 11, T: 7.7, P: 1500, n: 0.81 }]) {
      const v = this.limitsAt(cells, o), D = extra(o.n);
      lim.forEach((c, i) => { const w = c.a + c.s * o.S + c.p * o.P + c.t * o.T + c.q * o.T ** 2 + c.d * D; if (Math.abs(w - v[i]) > 1e-8 * Math.max(1, Math.abs(v[i]))) throw new Error(`${cells[i]}: unknown dependence on the diet`); });
    }
    const z = this.coefs(8), y = this.coefs(9), w = this.coefs(10), c = this.coefs(45);
    // J - limit, as coefficients of the amounts, of T² and of D, against the constant a
    const rows = pairs.map(([lc, lr], i) => { const J = this.coefs(lr), L = lim[i]; return { r: lr, sense: lc === 'I' ? '>=' : '<=', coef: J.map((x, j) => x - L.s * z[j] - L.p * w[j] - L.t * y[j]), q: -L.q, d: -L.d, a: L.a, ...this.least(lc === 'I' && v0[i] > 1e-9) }; });
    const more = (v, x) => [...v, ...Array(this.nx).fill(x)]; // the curves' columns
    return { cost: more(ROWS.map((r) => this.num(F, 'X' + (r - 1))), 0), lo: more(ROWS.map((r) => Math.max(0, this.num(F, 'D' + r))), 0), hi: more(ROWS.map((r) => this.num(F, 'F' + r)), 0), rows, z, y, c, extra, need: this.num(F, 'I9') };
  }
  lp(model) {
    const res = this.solveModel(model), ok = res.Status === 'Optimal';
    const X = ok ? model.cost.map((_, i) => res.Columns['x' + i]?.Primal ?? 0) : null;
    return { model, res, ok, X, cost: ok ? res.ObjectiveValue : Infinity };
  }
  // T² replaced by its tangent at T0 and D by its value at n0: exact there; elsewhere it asks for a little more protein, never less.
  tangent(P, T0, n0) {
    const D = P.extra(n0);
    return { cost: P.cost, lo: P.lo, hi: P.hi, cons: P.rows.map((r) => ({ r: r.r, sense: r.sense, coef: r.q ? r.coef.map((x, i) => x + r.q * 2 * T0 * P.y[i]) : r.coef, rhs: r.a + r.q * T0 ** 2 - r.d * D, ...this.least(r.min) })) };
  }
  // T and NC between these limits, T² between its chord and three tangents: no diet inside the box costs less than this LP.
  relaxed(P, [a, b, n1, n2]) {
    const T = P.y, line = (t) => ({ r: 0, sense: '>=', coef: [...T.map((x) => -2 * t * x), 1, 0], rhs: -t * t }), D = [P.extra(n1), P.extra(n2)];
    return { cost: [...P.cost, 0, 0], lo: [...P.lo, 0, Math.min(...D)], hi: [...P.hi, Infinity, Math.max(...D)], cons: [
      ...P.rows.map((r) => ({ r: r.r, sense: r.sense, coef: [...r.coef, r.q, r.d], rhs: r.a, ...this.least(r.min) })),
      { r: 0, sense: '>=', coef: [...T, 0, 0], rhs: a }, { r: 0, sense: '<=', coef: [...T, 0, 0], rhs: b },
      line(a), line(b), line((a + b) / 2), { r: 0, sense: '<=', coef: [...T.map((x) => -(a + b) * x), 1, 0], rhs: -a * b },
      { r: 0, sense: '>=', coef: [...P.c.map((x, i) => x - n1 * P.z[i]), 0, 0], rhs: 0 }, { r: 0, sense: '<=', coef: [...P.c.map((x, i) => x - n2 * P.z[i]), 0, 0], rhs: 0 },
    ] };
  }
  where(P, X) { const S = dot(P.z, X); return { T: dot(P.y, X), n: S > 0 ? Math.min(1, Math.max(0, dot(P.c, X) / S)) : 0 }; } // the diet's own TDN and NC
  feasible(P, X) {
    const { T, n } = this.where(P, X), D = P.extra(n);
    return P.rows.every((r) => { const forms = r.min && this.spreadForms().get(r.r), L = dot(r.coef, X) + r.q * T * T + r.d * D - (forms ? this.risk.z * this.spread(forms, X).s : 0), tol = 1e-8 * Math.max(1, Math.abs(r.a)); return r.sense === '>=' ? L >= r.a - tol : L <= r.a + tol; });
  }
  // From a starting point, solve and move the tangent to the answer until it stops moving: a diet that is exactly right, and locally the cheapest.
  settle(P, w) {
    let best = null;
    for (let k = 0; k < 25; k++) {
      const x = this.lp(this.tangent(P, w.T, w.n));
      if (!x.ok) break;
      const v = this.where(P, x.X), move = Math.abs(v.T - w.T) + Math.abs(v.n - w.n);
      if ((!best || x.cost < best.cost) && this.feasible(P, x.X)) best = x;
      if (move < 1e-10) break;
      w = v;
    }
    return best;
  }
  curveTop(y, z) { return Math.max(0, ...(this.curves?.ext ?? []).map((e, k) => (z[e.i] > 0 ? (Math.abs(y[FEEDS + k]) * Math.abs(e.at(0))) / z[e.i] : 0))); } // and what a curve may add to it
  solve() {
    const P = this.parts(), none = () => ({ status: 'Infeasible', model: this.tangent(P, P.need, 0.3) });
    const S = this.num(F, 'K8') + 1, top = Math.max(...P.y.map((t, i) => (P.z[i] > 0 ? t / P.z[i] : 0))) * S + this.curveTop(P.y, P.z) * S; // the most TDN any diet can hold
    const N = FEEDS + this.nx; let best = null, nodes = 0, proved = true;
    const open = [], gap = () => (best ? best.cost - 1e-7 * Math.max(0.01, Math.abs(best.cost)) : Infinity);
    const look = (box) => {
      nodes++;
      const x = this.lp(this.relaxed(P, box));
      if (!x.ok || x.cost >= gap()) return;
      const X = x.X.slice(0, N), w = this.where(P, X);
      if (this.feasible(P, X)) { const y = this.settle(P, w); best = y && y.cost <= x.cost + 1e-9 * Math.max(1, x.cost) ? y : { ...x, X, model: this.tangent(P, w.T, w.n) }; return; }
      if (nodes < 4 || nodes % 8 === 0 || !best) { const y = this.settle(P, w); if (y && (!best || y.cost < best.cost)) best = y; }
      open.push({ box, bound: x.cost, w, eT: Math.abs(x.X[N] - w.T ** 2), eD: Math.abs(x.X[N + 1] - P.extra(w.n)) });
    };
    look([0, top, 0, 1]);
    while (open.length) {
      open.sort((a, b) => b.bound - a.bound);
      const { box: [a, b, n1, n2], bound, w, eT, eD } = open.pop();
      if (bound >= gap()) break;
      if (nodes > 1500) { proved = false; break; }
      const cut = (v, l, h) => Math.min(h - 0.1 * (h - l), Math.max(l + 0.1 * (h - l), v)); // at the diet found, where the next bounds are exact
      if ((eT * 0.02 >= eD && b - a > 1e-7) || n2 - n1 < 1e-7) { const m = cut(w.T, a, b); look([a, m, n1, n2]); look([m, b, n1, n2]); } else { const m = cut(w.n, n1, n2); look([a, b, n1, m]); look([a, b, m, n2]); }
    }
    if (!best) return none();
    const E = best.X.slice(0, FEEDS); this.put(E);
    return { status: 'Optimal', E, cost: this.num(F, 'K1'), how: proved ? 'proved' : 'best found', nodes, refined: false, duals: best.res.Rows, rc: ROWS.map((_, i) => best.res.Columns['x' + i]?.Dual ?? 0), model: best.model, check: this.check() };
  }
}
