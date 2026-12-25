// PPFR Dogcat (v3.0, May 2022, NRC 2006 and FEDIAF 2018): the dog and cat workbook's own formulas (via xl.js) + its saved
// Solver model, solved with HiGHS. Amounts E8:E37 are g per animal per day; the Solver minimises K1, the cost per animal per day.
// The requirements depend on the animal only, never on the diet, so the model is linear and one solve gives the optimum.
// In pet.json the sheets carry the names of the other workbooks: BALANCEAR DIETA = Formular, Alimentos = Ingredientes.
import { PPFR } from './ppfr.js?v=20261225e';

const F = 'Formular', ROWS = Array.from({ length: 30 }, (_, i) => 8 + i);
export const BLANK = 261; // the unused slots' library index in the saved workbook (row 314, blank)

export class Pet extends PPFR {
  // Macro1..Macro55: rows 4:5 into AG4:AG5 (dog or cat, growing or adult), the title, rows 7:72 and the safe upper limits 475:536 into column C.
  // The formulas are copied as they are: every reference in them is fixed ($) but one, Z31 (linoleic acid, cats in late gestation), which the
  // macro moves on to a cell with the text "mg", so that the requirement is lost. Here it keeps reading its own table.
  useRequirementColumn(col) {
    const N = this.json.sheets.Nutrientes, copy = (from, to) => this.book.set('Nutrientes', to, N[from]?.[0] ?? null);
    copy(col + 4, 'AG4'); copy(col + 5, 'AG5'); copy(col + 3, 'C3');
    for (let r = 7; r <= 72; r++) copy(col + r, 'C' + r);
    for (let r = 475; r <= 536; r++) copy(col + r, 'C' + r);
    // FEDIAF puppies past 50% of the adult weight have no maximum for linoleic acid: AK497 gives "" there, which the sheet's own test
    // (IF(C497>0, C497, 10000)) then takes for a maximum of zero, and no diet is possible. A blank is read here as no maximum.
    const f = N[col + 497]?.[0];
    if (typeof f === 'string' && f.endsWith(',"")')) this.book.set('Nutrientes', 'C497', f.replace(/,""\)$/, ',0)'));
  }
  // Up to 30 foods: {index (library row 53 + index), cost per kg, min g, max g}.
  useIngredients(list) {
    ROWS.forEach((_, i) => {
      const x = list[i], r = 5 + i;
      this.book.set('Ingredientes', 'B' + r, x ? x.index : BLANK);
      this.book.set('Ingredientes', 'C' + r, x ? x.cost : 0);
      this.book.set('Ingredientes', 'D' + r, x ? x.min ?? 0 : 0);
      this.book.set('Ingredientes', 'E' + r, x ? x.max ?? 10000 : 0);
    });
  }
  fullScale() { return this.num(F, 'K8') || 100; }

  coefCol(r) { // the sums run to row 44; the Solver's amounts stop at row 37 and the rest is empty
    const m = /^=SUMPRODUCT\(\$E\$8:\$E\$44,([A-Z]+)7:\1(?:43)\)$/.exec(String(this.json.sheets[F]['J' + r]?.[0] ?? ''));
    return m ? { kind: 'sum', c: ROWS.map((rr) => this.num(F, m[1] + (rr - 1))) } : super.coefCol(r);
  }
  model() {
    const cost = ROWS.map((r) => this.num(F, 'X' + (r - 1))), lo = ROWS.map((r) => Math.max(0, this.num(F, 'D' + r))), hi = ROWS.map((r) => this.num(F, 'F' + r)), cons = [];
    for (const [lc, lr, rel, rc, rr] of this.pairs()) {
      if (rel !== '<=' || lr !== rr) throw new Error(`Unexpected constraint ${lc}${lr}`);
      if (lc === 'D' || lc === 'E') continue; // the limits of each food, above
      if (lc === 'I' && rc === 'K') { // a minimum above its maximum: no diet
        const gap = this.num(F, 'K' + lr) - this.num(F, 'I' + lr);
        if (gap < 0) cons.push({ r: lr, sense: '<=', coef: ROWS.map(() => 0), rhs: gap });
        continue;
      }
      const J = this.coefCol(lr), limit = this.num(F, (lc === 'I' ? lc : rc) + lr), sense = lc === 'I' ? '>=' : '<=';
      if (J.kind === 'sum') { cons.push({ r: lr, sense, coef: J.c, rhs: limit }); continue; }
      const n = this.coefCol(J.num), d = this.coefCol(J.den); // Ca/P, against a fixed limit
      cons.push({ r: lr, sense, coef: n.c.map((c, i) => c - limit * d.c[i]), rhs: 0 });
    }
    return { cost, lo, hi, cons };
  }
  solve() {
    const model = this.model();
    if (model.lo.some((l, i) => l > model.hi[i])) return { status: 'Infeasible', model };
    const res = this.highs.solve(this.lpText(model), { output_flag: false });
    if (res.Status !== 'Optimal') return { status: res.Status, model };
    const E = ROWS.map((_, i) => res.Columns['x' + i]?.Primal ?? 0);
    ROWS.forEach((r, i) => this.book.set(F, 'E' + r, E[i]));
    return { status: 'Optimal', E, cost: this.num(F, 'K1'), refined: false, duals: res.Rows, rc: ROWS.map((_, i) => res.Columns['x' + i]?.Dual ?? 0), model, check: this.check() };
  }
}
// The same workbook with a cat's table chosen: the foods' metabolisable energy (Ingredientes H) follows AG4.
export class Gato extends Pet { constructor(...a) { super(...a); this.book.set('Nutrientes', 'AG4', 'g'); } }
