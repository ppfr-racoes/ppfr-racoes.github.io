// PPFR Poedeiras e codornas (PPFRPoedeirasgramas2024.xlsm): the workbook's own formulas (via xl.js) + its saved Solver model,
// solved with HiGHS. Amounts E8:E37 are g per bird per day (or per 100 g on the "Base 100" tables); the Solver minimises K1.
// For a fixed phytase level every constraint is linear in the amounts and exact (J8 cancels in every row the Solver holds),
// so, as for broilers, the cost is minimised over that level. The yolk colour (CorGema!G85, a concave quadratic in the
// yellow and red carotenoids) is held by tangent cuts: each cut is valid for the true curve, and cuts are added until the
// workbook's own G85 meets the minimum.
import { PPFR } from './ppfr.js?v=20261224l';

const F = 'Formular', ROWS = Array.from({ length: 30 }, (_, i) => 8 + i);
const PHY = ['Especif. Ração', 'N97']; // FTU/kg = J95*1000/J8 (named FTU via Ingredientes!J548); read by Poedeiras!M17
const YOLK = 94; // Formular J94 = CorGema!G85, its minimum I94 = Nutrientes C93

export class Poedeiras extends PPFR {
  // Botao1..Botao110: K7 (feed intake, g/day) = the table's own figure, then the column's rows 3..171 pasted into C3.
  useRequirementColumn(col) {
    const m = Object.values(this.json.macros).find((x) => x.col === col);
    if (!m) throw new Error('No macro copies column ' + col);
    this.book.set('Nutrientes', 'K7', m.intake);
    for (let r = 3; r <= 171; r++) { const cell = this.json.sheets.Nutrientes[col + r]; this.book.set('Nutrientes', 'C' + r, cell ? cell[0] : null); }
  }
  // EMAves / EMGalinhas: one metabolisable-energy set (young birds G, hens and adult birds H; rows 556..664) into H47:H155.
  useEnergy(kind) {
    const c = kind === 'aves' ? 'G' : 'H', v = (a) => this.book.get('Ingredientes', a);
    const vals = [['H3', v(c + 551)]];
    for (let r = 556; r <= 664; r++) vals.push(['H' + (r - 509), v(c + r)]);
    for (const [a, x] of vals) this.book.set('Ingredientes', a, x);
  }
  // Up to 30 ingredients: {index (library row 44 + index), cost per kg, min g, max g}; unused slots get index 1 (blank row 45).
  useIngredients(list) {
    ROWS.forEach((_, i) => {
      const x = list[i], r = 5 + i;
      this.book.set('Ingredientes', 'B' + r, x ? x.index : 1);
      this.book.set('Ingredientes', 'C' + r, x ? x.cost : 0);
      this.book.set('Ingredientes', 'D' + r, x ? x.min ?? 0 : 0);
      this.book.set('Ingredientes', 'E' + r, x ? x.max ?? 1000 : 0);
    });
  }
  fullScale() { return this.num(F, 'K8') || 100; }

  parts() {
    const z = this.coefCol(8).c, cost = ROWS.map((r) => this.num(F, 'X' + (r - 1)));
    const lo = ROWS.map(() => 0), hi = ROWS.map(() => Infinity), rows = [];
    const lin = (k) => { const x = this.coefCol(k); if (x.kind !== 'sum' && x.kind !== 'perkg') throw new Error(`J${k}: not linear`); return x; };
    let yolk = null, phy = null;
    for (const [lc, lr, rel, rc, rr] of this.pairs()) {
      if (rel !== '<=') throw new Error('Only <= constraints are in this workbook');
      if (lc === 'D' && rc === 'E') { lo[lr - 8] = Math.max(lo[lr - 8], this.num(F, 'D' + lr)); continue; }
      if (lc === 'E' && rc === 'F') { hi[lr - 8] = Math.min(hi[lr - 8], this.num(F, 'F' + lr)); continue; }
      if (lr === YOLK && lc === 'I' && rc === 'J') { yolk = { min: this.num(F, 'I' + YOLK) }; continue; }
      if (lc === 'J' && rc === 'J') { // J97 <= J96: phytase P against phytate P
        const a = lin(lr), b = lin(rr);
        if (a.kind !== 'sum' || b.kind !== 'sum') throw new Error(`J${lr} <= J${rr}: mixed forms`);
        rows.push({ r: lr, sense: '<=', J: { kind: 'sum', c: a.c.map((x, i) => x - b.c[i]) }, ab: { a: 0, b: 0 } });
        continue;
      }
      if (!((lc === 'I' && rc === 'J') || (lc === 'J' && rc === 'K'))) throw new Error(`Unexpected constraint ${lc}${lr} <= ${rc}${rr}`);
      const J = this.coefCol(lr), ab = this.affineInJ8(lc === 'I' ? 'I' : 'K', lr), part = { r: lr, sense: lc === 'I' ? '>=' : '<=', J, ab };
      if (J.kind === 'ratio') { part.n = lin(J.num); part.d = lin(J.den); if (part.n.kind !== part.d.kind) throw new Error(`ratio J${lr}: mixed forms`); }
      // exact without a J8 estimate: a per-kg value or a ratio against a fixed limit, a "times J8" value against a limit times J8
      const tiny = (x) => Math.abs(x) < 1e-12;
      if ((J.kind === 'perkg' || J.kind === 'ratio') && !tiny(ab.b)) throw new Error(`J${lr}: limit grows with J8`);
      if (J.kind === 'timesJ8' && !tiny(ab.a)) throw new Error(`J${lr}: limit not proportional to J8`);
      if (J.kind === 'timesJ8' && lr === 95 && part.sense === '<=') phy = { max: 1000 * ab.b }; // FTU = 10·SUMPRODUCT <= 1000·b
      rows.push(part);
    }
    return { z, cost, lo, hi, rows, yolk, phy };
  }
  buildLP() {
    const P = (this._parts = this.parts());
    return { cost: P.cost, lo: P.lo, hi: P.hi, cons: P.rows.map((p) => ({ r: p.r, sense: p.sense, ...this.row(p, 0, P.z, false) })) };
  }
  // The yolk colour as the workbook writes it (CorGema G85), with its gradient, from the cells C84..C89.
  yolkAt(Y, R) {
    const [a, b, c, d, e, f] = [84, 85, 86, 87, 88, 89].map((r) => this.num('CorGema', 'C' + r));
    return { v: a + b * R + c * Y + d * R * R + e * Y * R + f * Y * Y, dY: c + e * R + 2 * f * Y, dR: b + 2 * d * R + e * Y };
  }
  // The least-cost LP at phytase level t (FTU/kg; the LP also holds 10·SUMPRODUCT(E, DI) = t), with yolk cuts if needed.
  doseLP(t) {
    this.book.set(...PHY, t);
    const model = this.buildLP(), P = this._parts, c95 = this.coefCol(95).c;
    if (c95.some((c) => c)) model.cons.push({ r: 95, sense: '=', coef: c95.map((c) => 10 * c), rhs: t });
    const solve = () => this.highs.solve(this.lpText(model), { output_flag: false });
    let res = solve();
    if (res.Status !== 'Optimal') return { t, cost: Infinity, model, res };
    if (P.yolk && P.yolk.min > 0) { // Y = J91 + J92 (ingredients' and yellow supplement carotenoid), R = J93 (red supplement)
      const cy = this.coefCol(91).c.map((c, i) => c + this.coefCol(92).c[i]), cr = this.coefCol(93).c;
      for (let k = 0; k < 200; k++) {
        const E = ROWS.map((_, i) => res.Columns['x' + i]?.Primal ?? 0), dot = (c) => c.reduce((s, x, i) => s + x * E[i], 0);
        const Y = dot(cy), R = dot(cr), f = this.yolkAt(Y, R);
        if (f.v >= P.yolk.min - 1e-9) break;
        // concave: G85 <= f + dY·(Y'-Y) + dR·(R'-R) everywhere, so asking this tangent for the minimum cuts off no feed that meets it
        model.cons.push({ r: YOLK, sense: '>=', coef: cy.map((c, i) => f.dY * c + f.dR * cr[i]), rhs: P.yolk.min - f.v + f.dY * Y + f.dR * R });
        res = solve();
        if (res.Status !== 'Optimal') return { t, cost: Infinity, model, res };
      }
    }
    return { t, cost: res.ObjectiveValue, model, res };
  }
  solve() {
    const P = this.parts(), c95 = this.coefCol(95).c, at = (t) => this.doseLP(t);
    let best;
    if (!c95.some((c) => c) || !P.phy) best = at(0);
    else {
      const lo = 0, hi = P.phy.max, n = 20, g = (Math.sqrt(5) - 1) / 2;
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
    if (best.cost === Infinity) { // no feed at any phytase level: the diagnosis is made without the phytase products
      this.book.set(...PHY, 0);
      const model = this.buildLP();
      c95.forEach((c, i) => { if (c) model.hi[i] = 0; });
      delete this.book.inputs[PHY.join('!')]; this.book.cache.clear();
      return { status: best.res.Status, model };
    }
    delete this.book.inputs[PHY.join('!')]; this.book.cache.clear();
    const { res, model } = best, E = ROWS.map((_, i) => res.Columns['x' + i]?.Primal ?? 0);
    ROWS.forEach((r, i) => this.book.set(F, 'E' + r, E[i]));
    const rc = ROWS.map((_, i) => res.Columns['x' + i]?.Dual ?? 0);
    return { status: 'Optimal', E, cost: this.num(F, 'K1'), ftu: this.num(...PHY), refined: false, duals: res.Rows, rc, model, check: this.check() };
  }
}
