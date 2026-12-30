// PPFR Bovinos de Leite, Lucro Máximo (v1.1, July 2012): the workbook's own formulas (via xl.js) + its saved Solver model, solved with HiGHS.
// Formular E8:E32 are the 25 feeds (kg as fed per cow per day), E33 the milk sold (kg/day) and E34:E46 thirteen steps of milk production,
// each needing more TDN per kg than the one before. Milk earns its price and uses protein, Ca and P; the steps use TDN; the feeds supply
// them. The Solver maximises K1 = milk income less feed cost. Everything is linear, so one LP gives the exact answer.
import { PPFR } from './ppfr.js?v=20261229f';
import { useTable, nextCol } from './leite.js?v=20261229f';

const F = 'Formular', ROWS = Array.from({ length: 39 }, (_, i) => 8 + i);
export const FEEDS = 25, BLANK = 30; // BLANK: a library row without a feed (row 58 + 30)
const MILK = FEEDS, STEPS = 34; // the milk's place among the amounts; row 34 (Produção): milk sold = the steps' sum
export { nextCol };
const takes = (coef) => coef.some((c) => c < 0); // a balance: what the milk takes is subtracted, so even a minimum of zero asks for something

export class LeiteLucro extends PPFR {
  // Macro1..Macro19: a table's two columns (minimum, maximum), rows 2..38, pasted into C2:D38 (C3, the most milk, is E33's limit).
  useRequirementColumn(col) { useTable(this, col, 38); }
  // Up to 25 feeds: {index (library row 58 + index), cost per kg, min kg, max kg}.
  useIngredients(list) {
    for (let i = 0; i < FEEDS; i++) {
      const x = list[i], r = 5 + i;
      this.book.set('Ingredientes', 'B' + r, x ? x.index : BLANK);
      this.book.set('Ingredientes', 'C' + r, x ? x.cost : 0);
      this.book.set('Ingredientes', 'D' + r, x ? x.min ?? 0 : 0);
      this.book.set('Ingredientes', 'E' + r, x ? x.max ?? 100 : 0);
    }
  }
  // Milk price per kg (A44 holds cents) and the most milk the cow can give, kg/day (Nutrientes C3).
  useMilk({ price, milk }) { this.book.set('Ingredientes', 'A44', price * 100); this.book.set('Nutrientes', 'C3', milk); }
  coefs(cell) {
    const m = /^=\(?SUMPRODUCT\(\$E\$8:\$E\$46,([A-Z]+)7:\1(?:45)\)(\)\/Nutrientes!D7)?$/.exec(String(this.json.sheets[F][cell]?.[0] ?? ''));
    if (!m) throw new Error(`Unknown ${cell} form`);
    const k = m[2] ? 1 / this.num('Nutrientes', 'D7') : 1;
    return ROWS.map((r) => this.num(F, m[1] + (r - 1)) * k);
  }
  model() {
    const cons = [];
    for (const [lc, lr, rel, rc] of this.pairs()) {
      if (lc === 'D' || lc === 'E') continue; // the amounts' own limits, below
      if (rel !== '<=' || !((lc === 'I' && rc === 'J') || (lc === 'J' && rc === 'K'))) throw new Error(`Unexpected constraint ${lc}${lr}`);
      const coef = this.coefs('J' + lr), rhs = this.num(F, (lc === 'I' ? lc : rc) + lr);
      cons.push({ r: lr, sense: lc === 'I' ? '>=' : '<=', coef, rhs, hard: lr === STEPS, ...this.least(lc === 'I' && (rhs > 0 || takes(coef))) });
    }
    return { cost: this.coefs('K1').map((c) => -c), lo: ROWS.map((r) => Math.max(0, this.num(F, 'D' + r))), hi: ROWS.map((r) => this.num(F, 'F' + r)), cons };
  }
  asks(r) { return super.asks(r) || takes(this.coefs('J' + r)); }
  fullScale() { return 50; }
  solve() {
    const model = this.model(), at = (m) => this.solveModel(m), res = at(model);
    if (res.Status !== 'Optimal') return { status: res.Status, model };
    const X = ROWS.map((_, i) => res.Columns['x' + i]?.Primal ?? 0);
    // The profit at each amount of milk, from none to the most allowed: the same model with the milk held.
    const curve = [], top = model.hi[MILK], n = 40, fix = (v, q) => v.map((x, i) => (i === MILK ? q : x)), price = -model.cost[MILK];
    for (let k = 0; k <= n && top > 0; k++) {
      const q = (top * k) / n, y = at({ ...model, lo: fix(model.lo, q), hi: fix(model.hi, q) });
      if (y.Status === 'Optimal') curve.push({ E: q, profit: -y.ObjectiveValue, cost: price * q + y.ObjectiveValue });
    }
    ROWS.forEach((r, i) => this.book.set(F, 'E' + r, X[i]));
    const value = this.num(F, 'K1'), milk = X[MILK];
    return { status: 'Optimal', E: X.slice(0, FEEDS), cost: this.num(F, 'L4'), model, duals: res.Rows, rc: ROWS.map((_, i) => res.Columns['x' + i]?.Dual ?? 0), check: this.check(),
      profit: { value, milk, income: price * milk, feedCost: this.num(F, 'L4'), curve } };
  }
}
