// PPFR Frango de corte, lucro máximo: the 2024 broiler workbook (engine/frango.json) with the profit layer of
// "PPFR_Frango PNL Lucro Máximo 10.xlsm" laid over its Formular sheet (engine/lucro.json, built from that workbook).
// The profit workbook maximises, with Excel's GRG Solver, P7 = price × body (or carcass) weight − feed intake × feed cost,
// per 1000 birds. Weight and intake come from Guevara's (2004) equations in the age (U2) and the diet's energy, and every
// requirement except a few ratios scales with that energy. For a fixed energy the model is the least-cost one (weight
// and intake are then constants), so the engine searches the energy: a grid over the allowed range, then golden-section
// around the best, each point one least-cost LP; the phytase dose and the skin-colour loop are redone at the best energy.
import { Frango } from './frango.js?v=20261224r';

const F = 'Formular', ROWS = Array.from({ length: 30 }, (_, i) => 8 + i);

// Lays the profit layer over a parsed frango.json (in place) and returns it.
export function withProfit(json, patch) {
  Object.assign(json.sheets[patch.sheet], patch.cells);
  json.names = { ...json.names, ...patch.names };
  // Energy (row 8) becomes an equality with the diet's energy, as the profit workbook's I8 = J8; the rest keep the 2024 limits.
  json.solver = { ...json.solver, cons: json.solver.cons.flatMap(([l, rel, r]) => (l === 'I8:I30' && rel === '<=' && r === 'J8:J30'
    ? [['I8', '=', 'J8'], ['I9:I30', '<=', 'J9:J30']] : [[l, rel, r]])) };
  json.lucro = { scaled: patch.scaled, changes: patch.changes, example: patch.example, source: patch.source };
  return json;
}

export class Lucro extends Frango {
  // Profit inputs, the cells the workbook's controls write: price $/kg (Q4 = price × 100), age 7..56 days (U2),
  // lot 1 males / 2 females / 3 mixed (GP1), feed 1 mash / 2 pellets (GR1), price on 1 body / 2 carcass weight (W2),
  // energy 1 free / 2 fixed at Z2 kcal per 100 g (Y2).
  useProfit({ price, age, lot, feed, weight, energy }) {
    this.book.set(F, 'Q4', price * 100);
    this.book.set(F, 'U2', age);
    this.book.set(F, 'GP1', lot);
    this.book.set(F, 'GR1', feed);
    this.book.set(F, 'W2', weight);
    this.book.set(F, 'Y2', energy == null ? 1 : 2);
    if (energy != null) this.book.set(F, 'Z2', energy / 10); // kcal/kg -> kcal per 100 g
  }
  // Energy bounds, Mcal/kg: the workbook's D38/F38 (I174..K174, or Z2 when fixed), its Solver variable E38 / 100.
  energyRange() {
    if (this.num(F, 'Y2') === 2) { const e = this.num(F, 'Z2') / 100; return [e, e]; }
    return [this.num(F, 'I174'), this.num(F, 'K174')];
  }
  profitNow() { const v = this.book.get(F, 'P7'); return typeof v === 'number' && Number.isFinite(v) ? v : -Infinity; }
  // One energy at a fixed phytase dose: the least-cost LP, then the profit with its amounts.
  atEnergy(E, t, c102) {
    this.book.set(F, 'J174', E);
    const x = this.doseLP(t, c102);
    if (x.cost === Infinity) return { E, profit: -Infinity, cost: Infinity };
    ROWS.forEach((r, i) => this.book.set(F, 'E' + r, x.res.Columns['x' + i]?.Primal ?? 0));
    return { E, profit: this.profitNow(), cost: x.cost };
  }
  searchEnergy(lo, hi, t) {
    const c102 = this.term('J102').c, n = 45, g = (Math.sqrt(5) - 1) / 2, curve = [];
    let best = { profit: -Infinity };
    for (let k = 0; k <= n; k++) { const x = this.atEnergy(lo + ((hi - lo) * k) / n, t, c102); curve.push(x); if (x.profit > best.profit) best = x; }
    if (best.profit === -Infinity) return { best, curve };
    const step = (hi - lo) / n;
    let a = Math.max(lo, best.E - step), b = Math.min(hi, best.E + step);
    let x1 = this.atEnergy(b - g * (b - a), t, c102), x2 = this.atEnergy(a + g * (b - a), t, c102);
    for (let k = 0; k < 40 && b - a > 1e-7; k++) {
      if (x1.profit >= x2.profit) { b = x2.E; x2 = x1; x1 = this.atEnergy(b - g * (b - a), t, c102); } else { a = x1.E; x1 = x2; x2 = this.atEnergy(a + g * (b - a), t, c102); }
      for (const x of [x1, x2]) if (x.profit > best.profit) best = x;
    }
    return { best, curve };
  }
  // At an energy: the full broiler solve (phytase dose search and skin-colour loop), then the profit.
  fullAt(E) {
    this.book.set(F, 'J174', E);
    const s = super.solve();
    return { s, profit: s.status === 'Optimal' ? this.profitNow() : -Infinity };
  }
  solve() {
    const [lo, hi] = this.energyRange();
    // Excel's button starts the Solver at E38 = 320 kcal per 100 g (3.2 Mcal/kg).
    let E = Math.min(hi, Math.max(lo, 3.2)), cur = this.fullAt(E), curve = [];
    if (hi > lo) {
      for (let round = 0; round < 4; round++) {
        const t = cur.s.ftu ?? 0;
        const found = this.searchEnergy(lo, hi, t);
        curve = found.curve;
        if (found.best.profit === -Infinity) break;
        const next = this.fullAt(found.best.E);
        const moved = Math.abs(found.best.E - E) > 1e-6 || Math.abs((next.s.ftu ?? 0) - t) > 1e-6 * Math.max(1, t);
        if (next.profit >= cur.profit || cur.profit === -Infinity) { cur = next; E = found.best.E; } else { cur = this.fullAt(E); break; }
        if (!moved) break;
      }
    }
    const s = cur.s;
    if (s.status !== 'Optimal') return s;
    const n = (a) => { const v = this.book.get(F, a); return typeof v === 'number' ? v : null; };
    s.profit = { value: cur.profit, energy: E, weight: n('S3'), intake: n('S5'), fcr: n('S7'), carcass: n('S30'), breast: n('S33'), thigh: n('S36'), price: n('P4'), feedCost: n('I7'), curve: curve.filter((x) => x.profit > -Infinity).map(({ E: e, profit, cost }) => ({ E: e, profit, cost })) };
    return s;
  }
}
