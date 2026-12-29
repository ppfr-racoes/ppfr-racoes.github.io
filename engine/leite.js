// PPFR Bovinos de Leite (v2.0, July 2012): the dairy workbook's own formulas (via xl.js) + its saved Solver model, solved with HiGHS.
// Amounts E8:E37 are kg as fed per cow per day; the Solver minimises K1, the cost per cow per day.
// Two things depend on the diet itself:
// - the maximum of most minerals is a share of the dry matter intake (Minerais!F18:F28 = level × Formular J8): linear in the amounts;
// - the rumen-degradable protein (PDR, row 11) of the NRC 2001 feeds follows the passage rate (sheet "Kp e PDR"), which changes
//   with the dry matter intake (J8) and the concentrate (J40) and fibre (NDF, J12) in it. This is the only nonlinear row (see solve).
import { PPFR } from './ppfr.js?v=20261229c';
import { colNum, colStr } from './xl.js?v=20261229c';

const F = 'Formular', ROWS = Array.from({ length: 30 }, (_, i) => 8 + i);
const DM = 'J8', CONC = 'J40', NDF = 'J12', PDR = 11, MEQ = 30;

export const nextCol = (col) => colStr(colNum(col) + 1);
// Pasting a cell k columns to the right or left moves its relative references with it, as in Excel (sheet!$F$18 stays put).
const moved = (f, k) => (typeof f !== 'string' || !f.startsWith('=') ? f
  : f.replace(/(^|[^$A-Za-z0-9!'])([A-Z]{1,3})(\$?\d+)(?![\w(])/g, (m, pre, c, r) => pre + colStr(colNum(c) + k) + r));

// What the table buttons (Macro1..) do: a table's two columns (minimum, maximum), rows 2..last, pasted into C:D.
export function useTable(p, col, last) {
  for (const [from, to] of [[col, 'C'], [nextCol(col), 'D']]) for (let r = 2; r <= last; r++) {
    const cell = p.json.sheets.Nutrientes[from + r];
    p.book.set('Nutrientes', to + r, cell ? moved(cell[0], colNum(to) - colNum(from)) : null);
  }
}

export class Leite extends PPFR {
  useRequirementColumn(col) { useTable(this, col, 40); }
  // Up to 30 ingredients: {index (library row 45 + index), cost per kg, min kg, max kg}; unused slots get index 1 (blank row 46).
  useIngredients(list) {
    ROWS.forEach((_, i) => {
      const x = list[i], r = 5 + i;
      this.book.set('Ingredientes', 'B' + r, x ? x.index : 1);
      this.book.set('Ingredientes', 'C' + r, x ? x.cost : 0);
      this.book.set('Ingredientes', 'D' + r, x ? x.min ?? 0 : 0);
      this.book.set('Ingredientes', 'E' + r, x ? x.max ?? 100 : 0);
    });
  }
  fullScale() { return 50; }

  coefs(r) {
    const m = /^=\(?SUMPRODUCT\(\$E\$8:\$E\$37,([A-Z]+)7:\1(?:36)\)(\)\/J8)?$/.exec(String(this.json.sheets[F]['J' + r]?.[0] ?? ''));
    if (!m || !!m[2] !== (r === MEQ)) throw new Error(`Unknown J${r} form`);
    return this.column(m[1], ROWS);
  }
  // The PDR each ingredient supplies per kg at a given intake of dry matter, concentrate and NDF (kg/day).
  pdrAt(...intakes) {
    const cells = [DM, CONC, NDF];
    cells.forEach((a, i) => this.book.set(F, a, intakes[i]));
    const c = this.coefs(PDR);
    cells.forEach((a) => this.book.unset(F, a));
    return c;
  }
  parts() {
    const z = this.coefs(8), y = this.coefs(40), n = this.coefs(12), cost = ROWS.map((r) => this.num(F, 'X' + (r - 1)));
    const lo = ROWS.map((r) => Math.max(0, this.num(F, 'D' + r))), hi = ROWS.map((r) => this.num(F, 'F' + r)), rows = [];
    const limits = this.affineInJ8((lc, lr) => lr === PDR && lc === 'I');
    for (const [lc, lr, rel, rc] of this.pairs()) {
      if (lc === 'D' || lc === 'E') continue; // the amounts' own limits, above
      if (rel !== '<=' || !((lc === 'I' && rc === 'J') || (lc === 'J' && rc === 'K'))) throw new Error(`Unexpected constraint ${lc}${lr}`);
      if (lr === PDR && lc === 'I') continue; // held in solve
      const { a, b } = limits[(lc === 'I' ? 'I' : 'K') + lr], c = lr === PDR ? null : this.coefs(lr);
      if (lr === PDR) { if (a < 100 || b) throw new Error('J11: a real maximum is not supported'); continue; } // the workbook's 100 kg means none
      if (lr === MEQ && b) throw new Error(`J${lr}: limit grows with J8`);
      // J <= a + b·J8, and J30 = c·E / J8, so its limits become c·E - a·J8
      const coef = lr === MEQ ? c.map((x, i) => x - a * z[i]) : c.map((x, i) => x - b * z[i]);
      rows.push({ r: lr, sense: lc === 'I' ? '>=' : '<=', coef, rhs: lr === MEQ ? 0 : a, ...this.least(lc === 'I' && lr !== MEQ && (a > 0 || b > 0)) });
    }
    return { cost, lo, hi, rows, z, y, n, need: this.num(F, 'I' + PDR) };
  }
  lp(P, extra = []) {
    const model = { cost: P.cost, lo: P.lo, hi: P.hi, cons: [...P.rows, ...extra] }, res = this.solveModel(model);
    const ok = res.Status === 'Optimal';
    return { model, res, ok, cost: ok ? res.ObjectiveValue : Infinity, E: ok ? ROWS.map((_, i) => res.Columns['x' + i]?.Primal ?? 0) : null };
  }
  // PDR supplied by the amounts E, and how it changes with each amount (the passage rate included).
  pdr(P, E) {
    const dot = (c) => c.reduce((s, x, i) => s + x * E[i], 0), by = [P.z, P.y, P.n], now = by.map(dot), c = this.pdrAt(...now), h = 1e-4 * now[0];
    const slope = now.map((_, k) => {
      const at = (d) => dot(this.pdrAt(...now.map((v, i) => (i === k ? v + d : v))));
      return (at(h) - at(-h)) / (2 * h);
    });
    return { v: dot(c), grad: c.map((x, i) => x + by.reduce((s, b, k) => s + slope[k] * b[i], 0)) };
  }
  // At fixed intakes of dry matter, concentrate and NDF the model is linear and exact.
  at(P, dm, conc, ndf) {
    const fix = [[8, P.z, dm], [40, P.y, conc], [12, P.n, ndf]].map(([r, coef, rhs]) => ({ r, sense: '=', coef, rhs }));
    return this.lp(P, [...fix, { r: PDR, sense: '>=', coef: this.pdrAt(dm, conc, ndf), rhs: P.need }]);
  }
  // Least cost over the three intakes: a grid, then finer grids around the best point.
  search(P, first = 9, rounds = 12) {
    const lim = [[1, this.num(F, 'K8')], [0, 1], [0, 1]]; // dry matter, and the shares of concentrate and NDF in it
    let best = { cost: Infinity }, box = lim;
    for (let k = 0; k < rounds; k++) {
      const n = k ? 4 : first, w = box.map(([a, b]) => (b - a) / n), on = (q, i) => box[q][0] + w[q] * i;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) for (let m = 0; m <= n; m++) {
        const p = [on(0, i), on(1, j), on(2, m)], x = this.at(P, p[0], p[0] * p[1], p[0] * p[2]);
        if (x.cost < best.cost) best = { ...x, p };
      }
      if (best.cost === Infinity) return null;
      box = best.p.map((v, q) => [Math.max(lim[q][0], v - w[q] * 1.2), Math.min(lim[q][1], v + w[q] * 1.2)]);
    }
    return best;
  }
  // First without the PDR minimum: if the cheapest diet already meets it, it is the answer (nothing cheaper exists), and if no
  // diet exists there is none with it either. Otherwise the row is replaced by its tangent at the last diet and solved again
  // until the diet stops moving; should that not settle, the three intakes are searched.
  solve() {
    const P = this.parts(), fin = (x, how) => {
      ROWS.forEach((r, i) => this.book.set(F, 'E' + r, x.E[i]));
      return { status: 'Optimal', E: x.E, cost: this.num(F, 'K1'), how, refined: false, duals: x.res.Rows, rc: ROWS.map((_, i) => x.res.Columns['x' + i]?.Dual ?? 0), model: x.model, check: this.check() };
    };
    let x = this.lp(P);
    if (!x.ok) return { status: x.res.Status, model: this.withPdr(P, x.model) };
    const tol = 1e-9 * Math.max(1, P.need);
    let g = this.pdr(P, x.E);
    if (g.v >= P.need - tol) return fin(x, 'free');
    for (let k = 0; k < 40; k++) {
      const at = g.grad.reduce((s, c, i) => s + c * x.E[i], 0), y = this.lp(P, [{ r: PDR, sense: '>=', coef: g.grad, rhs: P.need - g.v + at }]);
      if (!y.ok) break;
      const step = Math.max(...y.E.map((e, i) => Math.abs(e - x.E[i])));
      x = y; g = this.pdr(P, x.E);
      if (step < 1e-8 && Math.abs(g.v - P.need) <= tol) return fin(x, 'tangent');
    }
    const s = this.search(P);
    return s ? fin(s, 'search') : { status: 'Infeasible', model: this.withPdr(P, x.model) };
  }
  // For the diagnosis: the PDR row at a typical diet (the table's largest intake, half of it concentrate, a third NDF).
  withPdr(P, model) {
    const dm = this.num(F, 'K8');
    return { ...model, cons: [...P.rows, { r: PDR, sense: '>=', coef: this.pdrAt(dm, dm / 2, dm / 3), rhs: P.need }] };
  }
}
