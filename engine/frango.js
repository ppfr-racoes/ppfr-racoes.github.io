// PPFR Frango de corte: the broiler workbook's own formulas (via xl.js) + the Solver model saved in it, solved with HiGHS.
// Amounts E8:E37 are % of the diet (Solver: Y38 = 100). Every Formular J row is a SUMPRODUCT of the amounts or a ratio
// of two of them, and the limits (I, K) come from Nutrientes alone. The one nonlinearity is the phytase dose (see solve).
import { parseAddr, colStr, colNum } from './xl.js?v=20261229a';
import { PPFR } from './ppfr.js?v=20261229a';

const F = 'Formular', ROWS = Array.from({ length: 30 }, (_, i) => 8 + i);
const CALC_SHEETS = { FM: '1-56 dias id. Fêmeas Des. Médio', FS: '1-56 dias id. Fêmeas Des. Super', MM: '1-56 dias id. Machos Des. Médio', MS: '1-56 dias id. Machos Des. Super' };

export class Frango extends PPFR {
  // Macro1..Macro64: copy a Nutrientes column, rows 3..171, into column C (its formulas use absolute references only).
  useRequirementColumn(col) {
    const m = Object.values(this.json.macros).find((x) => x[0]?.[0] === col && x[0][4] === 'C');
    if (!m) throw new Error('No macro copies column ' + col);
    for (const [c, r1, , r2] of m) for (let r = +r1; r <= +r2; r++) {
      const cell = this.json.sheets.Nutrientes[c + r];
      this.book.set('Nutrientes', 'C' + r, cell ? cell[0] : null);
    }
  }
  // The age buttons of the four 1-56 day calculators (dia1FM..dia56MS): copy that day's column, rows 4..8, into C4:C8.
  // dia51MM in the workbook omits the Range("C4").Select before pasting; the intended copy is done here.
  useCalcDay(kind, day) {
    const sheet = CALC_SHEETS[kind], col = colStr(colNum('F') + day - 1);
    for (let r = 4; r <= 8; r++) { const cell = this.json.sheets[sheet][col + r]; this.book.set(sheet, 'C' + r, cell ? cell[0] : null); }
  }
  useEnergy() {} // the broiler workbook has a single energy set
  // Up to 30 ingredients: {index (library row 44 + index), cost per kg, min %, max %}; unused slots get index 1 (blank row 45).
  useIngredients(list) {
    ROWS.forEach((_, i) => {
      const x = list[i], r = 5 + i;
      this.book.set('Ingredientes', 'B' + r, x ? x.index : 1);
      this.book.set('Ingredientes', 'C' + r, x ? x.cost : 0);
      this.book.set('Ingredientes', 'D' + r, x ? x.min ?? 0 : 0);
      this.book.set('Ingredientes', 'E' + r, x ? x.max ?? 100 : 0);
    });
  }
  fullScale() { return 100; }

  // A Formular cell as a function of the amounts: a constant, a linear form, or a ratio of two linear forms.
  term(a) {
    if (/^-?\d+(\.\d+)?$/.test(a)) return { k: 'const', v: +a };
    const f = String(this.json.sheets[F][a]?.[0] ?? '');
    const m = /^=SUMPRODUCT\(\$E\$8:\$E\$37,\$?([A-Z]+)\$?7:\$?[A-Z]+\$?36\)$/.exec(f);
    if (m) return { k: 'lin', c: this.column(m[1], ROWS) };
    const q = /^=J(\d+)\/J(\d+)$/.exec(f);
    if (q) return { k: 'ratio', n: this.term('J' + q[1]).c, d: this.term('J' + q[2]).c };
    if (/^[IK]\d+$/.test(a)) return { k: 'const', v: this.num(F, a) };
    throw new Error(`Unknown form ${a}: ${f}`);
  }
  pairs() { // the saved Solver constraints as cell pairs; '=' rows keep their constant right side
    const out = [];
    for (const [l, rel, rr] of this.json.solver.cons) {
      const [l1, l2] = l.split(':'), p = parseAddr(l1), q = parseAddr(l2 || l1);
      const s = /^-?\d/.test(rr) ? null : parseAddr(rr.split(':')[0]);
      for (let k = 0; k <= q.r - p.r; k++) out.push([colStr(p.c), p.r + k, rel, s ? colStr(s.c) : rr, s ? s.r + k : null]);
    }
    return out;
  }
  parts() {
    const cost = ROWS.map((r) => this.num(F, 'X' + (r - 1)));
    const lo = ROWS.map(() => 0), hi = ROWS.map(() => Infinity), rows = [], zero = ROWS.map(() => 0);
    for (const [lc, lr, rel, rc, rr] of this.pairs()) {
      if (lc === 'D' && rc === 'E') { lo[lr - 8] = Math.max(lo[lr - 8], this.num(F, 'D' + lr)); continue; }
      if (lc === 'E' && rc === 'F') { hi[lr - 8] = Math.min(hi[lr - 8], this.num(F, 'F' + lr)); continue; }
      const L = this.term(lc + lr), R = this.term(rr == null ? rc : rc + rr);
      // L rel R, written as coef·E sense rhs. A ratio n/d against a constant k becomes n - k·d (amounts and d >= 0).
      let coef, rhs = 0;
      const lin = (t) => (t.k === 'lin' ? t.c : t.k === 'const' ? zero : null);
      if (L.k === 'ratio' && R.k === 'const') coef = L.n.map((c, i) => c - R.v * L.d[i]);
      else if (R.k === 'ratio' && L.k === 'const') coef = R.n.map((c, i) => L.v * R.d[i] - c);
      else if (lin(L) && lin(R)) { coef = lin(L).map((c, i) => c - lin(R)[i]); rhs = (R.k === 'const' ? R.v : 0) - (L.k === 'const' ? L.v : 0); }
      else throw new Error(`Unexpected constraint ${lc}${lr} ${rel} ${rc}${rr ?? ''}`);
      rows.push({ r: lr, side: lc === 'J' ? 'max' : 'min', sense: rel, coef, rhs });
    }
    return { cost, lo, hi, rows };
  }
  buildLP() {
    const P = this.parts();
    const model = { cost: P.cost, lo: P.lo, hi: P.hi, cons: P.rows.map(({ r, sense, coef, rhs }) => ({ r, sense, coef, rhs })) };
    if (this.risk) this.addMargins(P.rows, model);
    return model;
  }

  // ---------- Z-score of the whole feed ----------
  // risk = { z, sds }: each minimum must be met by the feed's mean less z standard deviations of the feed itself, the deviation being the square
  // root of the sum of (amount x the ingredient's standard deviation) squared, the ingredients varying independently of one another. sds has one
  // entry for each place of the list whose ingredient has deviations: { i, key, sd: { library column: deviation } }; places with the same key hold
  // the same ingredient, which varies as one. Maximums, ratios and the electrolyte balance stay at the mean, and so does what has no deviation.
  // The margin z·s(E) is convex, so each minimum is the limit of straight cuts: at a formula E0 the margin is never less than its tangent there, for
  // any formula. The LP is solved, the minimums whose margin is not met get the tangent at that formula, and so on until all are met: the answer is
  // the optimum of the true problem, not an approximation. A cut holds whatever the phytase dose or the energy, so it is kept for the next LPs.
  spreadForms() { // by Formular row: one array of 30 deviations (per 1% of the diet) for each ingredient
    if (this._forms) return this._forms;
    const out = new Map(), rows = new Set();
    for (const [lc, lr, , rc, rr] of this.pairs()) if (lc === 'I' && rc === 'J' && lr === rr) rows.add(lr);
    for (const r of rows) {
      const q = /^=SUMPRODUCT\(\$E\$8:\$E\$37,\$?([A-Z]+)\$?7:/.exec(String(this.json.sheets[F]['J' + r]?.[0] ?? '')), col = q && /^=Ingredientes!([A-Z]+)5\/100$/.exec(String(this.json.sheets[F][q[1] + 7]?.[0] ?? ''))?.[1];
      if (!col) continue;
      const by = new Map();
      for (const { i, key, sd } of this.risk?.sds ?? this.sds ?? []) if (sd[col]) { if (!by.has(key)) by.set(key, new Array(30).fill(0)); by.get(key)[i] = Math.abs(sd[col]) / 100; }
      if (by.size) out.set(r, [...by.values()]);
    }
    return (this._forms = out);
  }
  spread(forms, E) { // the feed's standard deviation of one nutrient, and its slope for each amount
    const a = forms.map((v) => v.reduce((s, d, i) => s + d * E[i], 0)), s = Math.hypot(...a);
    return { s, slope: () => ROWS.map((_, i) => (s ? forms.reduce((t, v, g) => t + (a[g] / s) * v[i], 0) : 0)) };
  }
  addMargins(rows, model) {
    this.cuts ??= [];
    this.minRows = rows.flatMap(({ r, side, rhs, coef }, k) => (side === 'min' && this.spreadForms().has(r) ? [{ r, k, rhs, coef, forms: this.spreadForms().get(r) }] : []));
    for (const m of this.minRows) model.cons[m.k].sense = '<='; // maximum profit: the diet's energy is an equality; with the margin, it is the least the feed has
    for (const c of this.cuts) this.addCut(model, c);
  }
  addCut(model, { r, slope }) {
    const m = this.minRows.find((x) => x.r === r); // the minimum, -J <= -I, with the margin's tangent: -J + z·slope·E <= -I
    if (m) model.cons.push({ r, sense: '<=', coef: m.coef.map((c, i) => c + this.risk.z * slope[i]), rhs: m.rhs, cut: m.k });
  }
  tighten(model, E, tol = 1e-9) { // the cuts the formula E still needs; false when it needs none
    let any = false;
    for (const { r, coef, rhs, forms } of this.minRows) {
      const { s, slope } = this.spread(forms, E), over = coef.reduce((t, c, i) => t + c * E[i], 0) + this.risk.z * s - rhs;
      if (over > tol * Math.max(1, Math.abs(rhs))) { const c = { r, slope: slope() }; this.cuts.push(c); this.addCut(model, c); any = true; }
    }
    return any;
  }
  solveMargins(model) {
    let res = this.solveModel(model);
    for (let k = 0; this.risk && k < 60 && res.Status === 'Optimal' && this.tighten(model, ROWS.map((_, i) => res.Columns['x' + i]?.Primal ?? 0)); k++) res = this.solveModel(model);
    return res;
  }
  margins(E) { // the safety margin of each minimum in the formula E, by Formular row, in the unit of its J
    return this.risk && Object.fromEntries([...this.spreadForms()].map(([r, forms]) => [r, this.risk.z * this.spread(forms, E).s]));
  }
  diagnose(model) {
    const sum = (v) => v.reduce((a, b) => a + b, 0), top = sum(model.hi.map((h) => Math.min(h, 1000))), low = sum(model.lo);
    if (model.lo.every((l, i) => l <= model.hi[i]) && (top < 100 - 1e-9 || low > 100 + 1e-9)) return { total: top < 100 ? top : low }; // the limits do not make 100%
    for (const c of model.cons) if (c.r === 38) c.hard = true; // Y38 = 100: what is short is a nutrient, never the total
    let d = super.diagnose(model);
    if (!this.risk || !d.E) return d;
    for (let k = 0; k < 20 && d.E; k++) {
      const n = model.cons.length; // a row already short takes more margin too: its cut goes in with the others
      if (!this.tighten(model, d.E, 1e-7) || model.cons.length === n) break;
      const next = super.diagnose(model); if (!next.E) break;
      const still = next.E.every((e, i) => Math.abs(e - d.E[i]) < 1e-7); d = next; if (still) break;
    }
    return d.E ? { ...d, margins: this.margins(d.E) } : d;
  }
  // The phytase dose t (FTU/kg, Formular J102) is the only nonlinear part: the Fitase sheet turns it into the phytase
  // products' matrix rows with diminishing returns. For a fixed t the model is linear and exact (the LP also holds
  // J102 = t), so the cost is minimised over t: a grid over the allowed range, then golden-section around the best.
  // Skin colour (CorPele sheet): for the chosen colour (Q10) and the feed's own pigment (Formular J99, ppm), the sheet gives
  // the yellow (Q14) and red (Q16) carotenoid supplementation, which become the minimums of Formular rows 100 and 101
  // (Nutrientes C98, C99). J99 depends on the formula, so this repeats until the pigment band (Q12) the minimums came
  // from is the band of the new formula.
  solve() {
    if (!this.skin) return this.solveDose();
    this.book.set('CorPele', 'Q10', this.skin);
    let s = this.solveDose(), used = null;
    for (let k = 0; k < 6 && s.status === 'Optimal'; k++) {
      const band = this.book.get('CorPele', 'Q12');
      if (band === used) break;
      used = band;
      this.book.set('Nutrientes', 'C98', this.num('CorPele', 'Q14'));
      this.book.set('Nutrientes', 'C99', this.num('CorPele', 'Q16'));
      s = this.solveDose();
    }
    if (s.status === 'Optimal') s.skin = { color: this.skin, band: used, feed: this.num(F, 'J99'), yellow: this.num(F, 'I100'), red: this.num(F, 'I101') };
    return s;
  }
  // The least-cost LP at phytase dose t (the LP also holds J102 = t); c102 is J102's coefficients.
  doseLP(t, c102 = this.term('J102').c) {
    this.book.set(F, 'J102', t);
    const model = this.buildLP();
    model.cons.push({ r: 102, sense: '=', coef: c102, rhs: t });
    const res = this.solveMargins(model);
    return res.Status === 'Optimal' ? { t, cost: res.ObjectiveValue, model, res } : { t, cost: Infinity, model, res };
  }
  solveDose() {
    const c102 = this.term('J102').c, at = (t) => this.doseLP(t, c102);
    let best;
    if (c102.every((c) => !c)) best = at(0);
    else {
      const lo = Math.max(0, this.num(F, 'I102')), hi = this.num(F, 'K102'), n = 20, g = (Math.sqrt(5) - 1) / 2;
      best = at(lo);
      for (let k = 1; k <= n; k++) { const x = at(lo + ((hi - lo) * k) / n); if (x.cost < best.cost) best = x; }
      if (best.cost < Infinity) {
        let a = Math.max(lo, best.t - (hi - lo) / n), b = Math.min(hi, best.t + (hi - lo) / n);
        let x1 = at(b - g * (b - a)), x2 = at(a + g * (b - a));
        for (let k = 0; k < 40 && b - a > 1e-6 * Math.max(1, best.t); k++) {
          if (x1.cost <= x2.cost) { b = x2.t; x2 = x1; x1 = at(b - g * (b - a)); } else { a = x1.t; x1 = x2; x2 = at(a + g * (b - a)); }
          for (const x of [x1, x2]) if (x.cost < best.cost) best = x;
        }
      }
    }
    this.book.unset(F, 'J102');
    if (best.cost === Infinity) return { status: best.res.Status, model: best.model };
    const { res, model } = best, E = ROWS.map((_, i) => res.Columns['x' + i]?.Primal ?? 0);
    ROWS.forEach((r, i) => this.book.set(F, 'E' + r, E[i]));
    const rc = ROWS.map((_, i) => res.Columns['x' + i]?.Dual ?? 0);
    return { status: 'Optimal', E, cost: this.num(F, 'K1'), ftu: best.t, refined: false, duals: res.Rows, rc, model, check: this.check(), ...(this.risk ? { margins: this.margins(E) } : {}) };
  }
  check(rtol = 1e-7) {
    const bad = [], m = this.risk ? this.margins(ROWS.map((r) => this.num(F, 'E' + r))) : {};
    for (const [lc, lr, rel, rc, rr] of this.pairs()) {
      const L = this.num(F, lc + lr), R = rr == null ? +rc : this.num(F, rc + rr), t = rtol * Math.max(1, Math.abs(R));
      const g = lc === 'I' && rc === 'J' ? m[lr] : undefined; // the margin, with the Z-score of the whole feed
      if (rel === '=' && g === undefined ? Math.abs(L - R) > t : L > R - (g ?? 0) + t) bad.push(`${lc}${lr}=${L} ${rel} ${rc}${rr ?? ''}=${R}${g ? ` less ${g}` : ''}`);
    }
    return bad;
  }
}
