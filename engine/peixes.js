// PPFR Peixes (v2.0, March 2011), PPFR Coelhos (v2.0, April 2013), PPFR Avestruz and PPFR Aves (v2.0, August 2010), PPFR Suplemento Mineral (v2.0,
// June 2012) and Suplemento Vitamínico (v2.0, August 2012): each workbook's own formulas (via xl.js) + its saved Solver
// model, solved with HiGHS. Amounts are % of the feed (Solver: total = 100) and the Solver minimises K1, the cost of 100 kg.
// Every limit comes from Nutrientes alone, so the model is linear and one solve gives the optimum.
import { PPFR } from './ppfr.js?v=20261229g';

const F = 'Formular';

export class Peixes extends PPFR {
  get slots() { return 25; } // amounts E8:E32
  get reqRows() { return [2, 90]; } // Macro1..Macro20: a table's column, these rows, into column C
  get rows() { return Array.from({ length: this.slots }, (_, i) => 8 + i); }
  useRequirementColumn(col) {
    const N = this.json.sheets.Nutrientes, [a, b] = this.reqRows;
    for (let r = a; r <= b; r++) this.book.set('Nutrientes', 'C' + r, N[col + r]?.[0] ?? null);
    const own = this.json.own ?? {}, mine = own[col]; // tables added to the workbook's, with maximums and Solver rows of their own (tools/coelhos-avestruz.mjs)
    for (const r of new Set(Object.values(own).flatMap((t) => Object.keys(t.max)))) this.book.set('Nutrientes', 'D' + r, mine?.max[r] ?? N['D' + r][0]);
    this.extra = mine?.cons ?? [];
  }
  // {index (drop-down position in the library), cost per kg, min %, max %}; the unused slots get index 1, a blank row.
  useIngredients(list) {
    this.rows.forEach((_, i) => {
      const x = list[i], r = 5 + i;
      this.book.set('Ingredientes', 'B' + r, x ? x.index : 1);
      this.book.set('Ingredientes', 'C' + r, x ? x.cost : 0);
      this.book.set('Ingredientes', 'D' + r, x ? x.min ?? 0 : 0);
      this.book.set('Ingredientes', 'E' + r, x ? x.max ?? 100 : 0);
    });
  }
  fullScale() { return 100; }

  coefs(r) { // J = SUMPRODUCT of the amounts and one column of the ingredients in use
    const m = /^=SUMPRODUCT\(\$E\$8:\$E\$\d+,([A-Z]+)7:\1\d+\)$/.exec(String(this.json.sheets[F]['J' + r]?.[0] ?? ''));
    if (!m) throw new Error(`Unknown J${r} form`);
    return this.column(m[1], this.rows);
  }
  model() {
    const cons = [{ r: 0, sense: '=', coef: this.rows.map((r) => this.num(F, 'Y' + (r - 1))), rhs: this.json.solver.total[1], hard: true }]; // the total
    for (const [lc, lr, , rc, rr] of this.pairs()) {
      if (lc === 'D' || lc === 'E') continue; // the limits of each ingredient, below
      if (lr !== rr || !((lc === 'I' && rc === 'J') || (lc === 'J' && rc === 'K'))) throw new Error(`Unexpected constraint ${lc}${lr}`);
      const rhs = this.num(F, (lc === 'I' ? 'I' : 'K') + lr);
      cons.push({ r: lr, sense: lc === 'I' ? '>=' : '<=', coef: this.coefs(lr), rhs, ...this.least(lc === 'I' && rhs > 0) });
    }
    return { cost: this.rows.map((r) => this.num(F, 'X' + (r - 1))), lo: this.rows.map((r) => Math.max(0, this.num(F, 'D' + r))), hi: this.rows.map((r) => this.num(F, 'F' + r)), cons };
  }
  solve() {
    const model = this.model();
    if (model.lo.some((l, i) => l > model.hi[i])) return { status: 'Infeasible', model };
    const res = this.solveModel(model);
    if (res.Status !== 'Optimal') return { status: res.Status, model };
    const E = this.rows.map((_, i) => res.Columns['x' + i]?.Primal ?? 0);
    this.rows.forEach((r, i) => this.book.set(F, 'E' + r, E[i]));
    return { status: 'Optimal', E, cost: this.num(F, 'K1'), refined: false, duals: res.Rows, rc: this.rows.map((_, i) => res.Columns['x' + i]?.Dual ?? 0), model, check: this.check() };
  }
  diagnose(model) { // limits that cannot add up to 100%: say so, instead of blaming a nutrient
    const [lo, hi] = [model.lo, model.hi].map((v) => (v.reduce((a, b) => a + b, 0) / this.json.solver.total[1]) * 100), crossed = model.lo.some((l, i) => l > model.hi[i]);
    if (!crossed && (hi < 100 - 1e-9 || lo > 100 + 1e-9)) return { total: hi < 100 ? hi : lo };
    return super.diagnose(model);
  }
  check(rtol = 1e-7) {
    const bad = super.check(rtol), [a, total] = this.json.solver.total;
    if (Math.abs(this.num(F, a) - total) > rtol * total) bad.push(`${a}=${this.num(F, a)}, not ${total}`);
    return bad;
  }
}

export class Coelhos extends Peixes {
  // The saved limits stop at row 31: the workbook has 40 rows for ingredients, and its Solver holds the limits of the first 24 only.
  get slots() { return 24; }
  get reqRows() { return [3, 105]; } // Macro1..Macro4
  constructor(...a) { super(...a); this.book.set(F, 'I1', '=K1'); } // the cost of 100 kg stands in J1 here; the site reads I1
}

export class Avestruz extends Peixes {
  // 40 rows for ingredients, but the cost, the drop-downs and the limits cover the first 30 only.
  get slots() { return 30; }
  get reqRows() { return [3, 102]; } // Macro1..Macro4
  constructor(...a) { super(...a); this.book.set(F, 'I1', '=K1'); } // as in Coelhos
}

export class Exoticas extends Peixes { // PPFR Aves: 25 rows, like the fish
  get reqRows() { return [2, 90]; } // Macro1..Macro33
}

export class Suplemento extends Peixes { // mineral and vitamin supplements: amounts in kg per kg of product (total = 1)
  constructor(...a) { super(...a); this.book.set(F, 'I1', '=1000*K1/J8'); } // the site reads I1: here, the cost of a tonne of product
  // An example's column (Nutrientes, levels per kg of product) or, "a" + column, a table of "Aves e Suínos" (levels per kg of feed): the
  // sheet turns it into levels per kg of product at the inclusion given (C6, hundredths of a percent), and its macro pastes those into column C.
  useRequirement(set, incl) {
    if (set[0] !== 'a') { this.useRequirementColumn(set); return; }
    const S = 'Aves e Suínos', A = this.json.sheets[S], { now, rows: [a, b], out } = this.json.feed;
    for (let r = a; r <= b; r++) this.book.set(S, now + r, A[set.slice(1) + r]?.[0] ?? null);
    this.book.set(S, 'C6', incl);
    const v = Array.from({ length: 32 }, (_, i) => this.num('Nutrientes', out + (8 + i)));
    v.forEach((x, i) => this.book.set('Nutrientes', 'C' + (8 + i), x));
  }
  get reqRows() { return [8, 39]; }
  useIngredients(list) { super.useIngredients(list.map((x) => ({ ...x, min: (x.min ?? 0) / 100, max: (x.max ?? 100) / 100 }))); } // the site's limits are in %
  fullScale() { return 1; }
}

export class SuplementoCompleto extends Suplemento { // minerals and vitamins in one product: engine/minvit.json, from tools/suplemento-completo.mjs
  get slots() { return 40; }
}
