// PPFR Equinos (v3.0, July 2012): the horse workbook's own formulas (via xl.js) + its saved Solver model, solved with HiGHS.
// Amounts E8:E46 are kg as fed per horse per day; the Solver minimises K1, the cost per horse per day. The requirements never
// depend on the diet, so the model is linear and one solve gives the optimum.
import { PPFR } from './ppfr.js?v=20261225k';
import { colNum, colStr } from './xl.js?v=20261225k';

const F = 'Formular', N = 'Nutrientes', FEEDS = 39, ROWS = Array.from({ length: FEEDS }, (_, i) => 8 + i);
export const BLANK = 2; // the unused slots' library index in the saved workbook (row 54, blank)
const nextCol = (col) => colStr(colNum(col) + 1);
export const split = (set) => { const m = /^([A-Z]+)(\d+)$/.exec(set); return { col: m[1], row: +m[2] }; };

export class Equinos extends PPFR {
  // A table is named by its first minimum (dry matter intake): H7, J7, L7 are the complete examples, which Macro1, Macro3 and Macro4
  // paste into C:D (rows 2..29 and 33..46). The others (row 58, adult weight 400 to 900 kg; row 93, 200 kg) have no button in the
  // workbook: the same paste, from their 23 rows, with the gain and the weight that stand above them.
  useRequirementColumn(set) {
    const { col, row } = split(set), max = nextCol(col), at = (a) => this.json.sheets[N][a]?.[0] ?? null, put = (a, v) => this.book.set(N, a, v);
    if (row === 7) {
      for (let r = 2; r <= 46; r++) if (r < 30 || r > 32) { put('C' + r, at(col + r)); put('D' + r, at(max + r)); }
      return;
    }
    put('C2', at(col + (row - 5))); put('C3', at(col + (row - 4))); put('C4', at(col + (row - 3)));
    for (let k = 0; k < 23; k++) { put('C' + (7 + k), at(col + (row + k))); put('D' + (7 + k), at(max + (row + k))); }
  }
  // The forage share (A200, % of the diet as fed). The workbook gives each feed V - ratio × C (Ingredientes AF, ratio = C200) and asks the
  // sum to be at least the ratio itself, in kg, instead of zero: 60/40 came out as 64/36 for the 15.6 kg of the saved diet. Here the minimum is zero.
  useForage(pct) { this.book.set(N, 'A200', pct); this.book.set(F, 'I33', 0); }
  // Up to 39 feeds: {index (library row 52 + index), cost per kg, min kg, max kg}.
  useIngredients(list) {
    ROWS.forEach((_, i) => {
      const x = list[i], r = 5 + i;
      this.book.set('Ingredientes', 'B' + r, x ? x.index : BLANK);
      this.book.set('Ingredientes', 'C' + r, x ? x.cost : 0);
      this.book.set('Ingredientes', 'D' + r, x ? x.min ?? 0 : 0);
      this.book.set('Ingredientes', 'E' + r, x ? x.max ?? 100 : 0);
    });
  }
  fullScale() { return 30; }

  coefs(r) {
    const m = /^=\(?SUMPRODUCT\(\$E\$8:\$E\$46,([A-Z]+)7:\1(?:45)\)\)?$/.exec(String(this.json.sheets[F]['J' + r]?.[0] ?? ''));
    if (!m) throw new Error(`Unknown J${r} form`);
    return ROWS.map((rr) => this.num(F, m[1] + (rr - 1)));
  }
  model() {
    const cons = [];
    for (const [lc, lr, rel, rc, rr] of this.pairs()) {
      if (rel !== '<=' || lr !== rr) throw new Error(`Unexpected constraint ${lc}${lr}`);
      if (lc === 'D' || lc === 'E') continue; // the limits of each feed, below
      if (!((lc === 'I' && rc === 'J') || (lc === 'J' && rc === 'K'))) throw new Error(`Unexpected constraint ${lc}${lr}`);
      cons.push({ r: lr, sense: lc === 'I' ? '>=' : '<=', coef: this.coefs(lr), rhs: this.num(F, (lc === 'I' ? 'I' : 'K') + lr) });
    }
    return { cost: ROWS.map((r) => this.num(F, 'X' + (r - 1))), lo: ROWS.map((r) => Math.max(0, this.num(F, 'D' + r))), hi: ROWS.map((r) => this.num(F, 'F' + r)), cons };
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
