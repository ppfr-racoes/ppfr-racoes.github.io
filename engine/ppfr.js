// PPFR formulation engine: the workbook's own formulas (via xl.js) + the Solver model saved in the workbook, solved with HiGHS.
import { Book, addr, parseAddr, colStr, isErr } from './xl.js?v=20270102a';
import { solveLP } from './lp.js?v=20270102a';

const F = 'Formular', ROWS = Array.from({ length: 30 }, (_, i) => 8 + i);
const SLOPES = new WeakMap(); // workbook -> library cell -> Formular column -> what one unit of that cell gives to it (see slopes)

export class PPFR {
  constructor(json, highs) { this.json = json; this.book = new Book(json); this.highs = highs; }

  // --- inputs, mirroring what the workbook's controls and macros write ---
  // Copies a Nutrientes requirement column into column C, the way Macro1..Macro80 do (some skip row 6, consumption).
  useRequirementColumn(col) {
    const m = Object.values(this.json.macros).find((x) => x.col === col);
    if (!m) throw new Error('No macro copies column ' + col);
    this.extra = m.cons ?? []; // rows the saved Solver leaves out and this table asks for (tools/nrc-suinos-2012.mjs)
    for (const [r1, r2] of m.rows) for (let r = r1; r <= r2; r++) {
      const cell = this.json.sheets.Nutrientes[col + r];
      this.book.set('Nutrientes', 'C' + r, cell ? cell[0] : null);
    }
  }
  // Macros EMSuinos / EMPorcas: paste one energy set into Ingredientes H, BG, BH (rows 49..348) and set the radio FY1.
  // The pasted values are taken with no phytase effect (FTU = 0): the saved workbook's H for the phytase rows 333/335/344 matches that.
  useEnergy(kind) {
    const [h, bg, bh] = kind === 'suinos' ? ['FY', 'FZ', 'GA'] : ['GB', 'GC', 'GD'];
    const had = 'Ingredientes!K751' in this.book.inputs, prev = this.book.inputs['Ingredientes!K751'];
    this.book.set('Ingredientes', 'K751', 0);
    const vals = [];
    for (let r = 49; r <= 348; r++) for (const [to, from] of [['H', h], ['BG', bg], ['BH', bh]]) vals.push([to + r, this.book.get('Ingredientes', from + r)]);
    if (had) this.book.set('Ingredientes', 'K751', prev); else this.book.unset('Ingredientes', 'K751');
    for (const [a, v] of vals) this.book.set('Ingredientes', a, v);
    this.book.set('Ingredientes', 'FY1', kind === 'suinos' ? 1 : 2);
  }
  set(sheet, cell, v) { this.book.set(sheet, cell, v); }
  // Up to 30 ingredients: {index (row in library = 47 + index), cost per kg, min g, max g}; unused slots get index 1 (blank row 48).
  useIngredients(list) {
    ROWS.forEach((_, i) => {
      const x = list[i]; const r = 5 + i;
      this.book.set('Ingredientes', 'B' + r, x ? x.index : 1);
      this.book.set('Ingredientes', 'C' + r, x ? x.cost : 0);
      this.book.set('Ingredientes', 'D' + r, x ? x.min ?? 0 : 0);
      this.book.set('Ingredientes', 'E' + r, x ? x.max ?? 10000 : 0);
    });
  }

  // --- the model ---
  num(sheet, a) { const v = this.book.get(sheet, a); if (isErr(v)) throw new Error(`${sheet}!${a} = ${v.err}`); return typeof v === 'number' ? v : Number(v) || 0; }
  // The numbers of one Formular column at these rows, a coefficient for each amount.
  column(col, rows) {
    const v = this.book.list(`#${col}${rows[0]}:${rows.length}`, () => rows.map((r) => this.num(F, col + (r - 1)))), R = this.curves; if (!R) return v;
    // with response curves: the coefficients without what the curves supply, and after them one for each curve (see "Response curves", below)
    const out = v.slice(), s = this.slopes(col); R.n = rows.length;
    R.ext.forEach((e, k) => { if (s[k]) out[e.i] -= s[k] * (this.num('Ingredientes', e.cols[0] + e.row) - e.off); });
    return out.concat(s);
  }
  coefCol(r) { // J_r's formula: which coefficient column, and how J8 enters it
    const f = String(this.json.sheets[F]['J' + r]?.[0] ?? '');
    const m = /^=\(?SUMPRODUCT\(\$E\$8:\$E\$37,\$?([A-Z]+)\$?7:\$?[A-Z]+\$?36\)(.*)$/.exec(f);
    if (m) {
      const kind = { '': 'sum', ')': 'sum', '/($J$8/1000)': 'perkg', '*$J$8)/100': 'timesJ8' }[m[2]]; // ')': =(SUMPRODUCT(…)) in the hens workbook
      if (!kind) throw new Error(`Unknown J${r} form: ${f}`);
      return { kind, c: this.column(m[1], ROWS) };
    }
    const q = /^=IF\(J(\d+)=0,\s*"0",\s*J(\d+)\/J(\d+)\)$/.exec(f.replace(/\s/g, '').replace('IF(J', 'IF(J'));
    if (q && q[1] === q[3]) return { kind: 'ratio', num: +q[2], den: +q[3] };
    const p = /^=J(\d+)\/J(\d+)$/.exec(f); // the hens workbook writes its ratios plainly
    if (p) return { kind: 'ratio', num: +p[1], den: +p[2] };
    throw new Error(`Unknown J${r} form: ${f}`);
  }
  // I_r or K_r = a + b*J8 (their formulas multiply Nutrientes values by $J$8 or not), for every nutrient constraint but those
  // `skip` names: { I9: { a, b }, ... }. All are read together, as each change of J8 makes the workbook work out again all that follows from it.
  affineInJ8(skip = () => false) {
    const cells = this.pairs().filter(([lc, lr, , rc]) => ((lc === 'I' && rc === 'J') || (lc === 'J' && rc === 'K')) && !skip(lc, lr)).map(([lc, lr]) => (lc === 'I' ? 'I' : 'K') + lr);
    this.book.set(F, 'J8', 0); const at0 = cells.map((c) => this.num(F, c));
    this.book.set(F, 'J8', 1000); const at1 = cells.map((c) => this.num(F, c));
    this.book.unset(F, 'J8');
    return Object.fromEntries(cells.map((c, i) => [c, { a: at0[i], b: (at1[i] - at0[i]) / 1000 }]));
  }
  // Linear row  coef·E  (>= or <=)  rhs  for "J_r vs I_r/K_r". With fixed = false it is exact where J8 cancels and
  // otherwise uses the J8 estimate; with fixed = true the LP also holds J8 = J8g, so every row is exact.
  row(part, J8g, z, fixed) {
    const { ab: { a, b }, J, n, d } = part, t = J8g;
    if (J.kind === 'sum') return fixed ? { coef: J.c, rhs: a + b * t } : { coef: J.c.map((c, i) => c - b * z[i]), rhs: a };
    if (J.kind === 'perkg') return fixed ? { coef: J.c.map((c) => 1000 * c), rhs: (a + b * t) * t } : { coef: J.c.map((c, i) => 1000 * c - (a + b * t) * z[i]), rhs: 0 };
    if (J.kind === 'timesJ8') return fixed ? { coef: J.c.map((c) => (c * t) / 100), rhs: a + b * t }
      : Math.abs(a) < 1e-12 ? { coef: J.c.map((c) => c / 100), rhs: b } : { coef: J.c.map((c, i) => (c * t) / 100 - b * z[i]), rhs: a };
    return { coef: n.c.map((c, i) => c - (a + b * t) * d.c[i]), rhs: 0 }; // ratio: J8 cancels when both are per-kg or both plain sums
  }
  leastRow({ sense, J, ab }) { return this.least(sense === '>=' && J.kind === 'sum' && (ab.a > 0 || ab.b > 0)); }
  pairs() { // expand the saved Solver constraints into cell pairs
    const out = [];
    for (const [l, rel, rr] of [...this.json.solver.cons, ...(this.extra ?? [])]) {
      const [l1, l2] = l.split(':'), [r1] = rr.split(':');
      const p = parseAddr(l1), q = parseAddr(l2 || l1), s = parseAddr(r1);
      for (let k = 0; k <= q.r - p.r; k++) out.push([colStr(p.c), p.r + k, rel, colStr(s.c), s.r + k]);
    }
    return out;
  }
  // The model's pieces that do not depend on the J8 estimate (they change only when the amounts change the phytase level).
  parts() {
    const z = this.coefCol(8).c, cost = ROWS.map((r) => this.num(F, 'X' + (r - 1)));
    const lo = ROWS.map(() => 0), hi = ROWS.map(() => Infinity), rows = [], limits = this.affineInJ8();
    const lin = (k) => { const x = this.coefCol(k); if (x.kind === 'ratio') throw new Error('nested ratio'); return x; };
    for (const [lc, lr, rel, rc, rr] of this.pairs()) {
      if (rel !== '<=') throw new Error('Only <= constraints are in this workbook');
      if (lc === 'D' && rc === 'E') lo[lr - 8] = Math.max(lo[lr - 8], this.num(F, 'D' + lr));
      else if (lc === 'E' && rc === 'F') hi[lr - 8] = Math.min(hi[lr - 8], this.num(F, 'F' + lr));
      else if ((lc === 'I' && rc === 'J') || (lc === 'J' && rc === 'K')) {
        const J = this.coefCol(lr), part = { r: lr, sense: lc === 'I' ? '>=' : '<=', J, ab: limits[(lc === 'I' ? 'I' : 'K') + lr] };
        if (J.kind === 'ratio') { part.n = lin(J.num); part.d = lin(J.den); if (part.n.kind !== part.d.kind) throw new Error(`ratio J${lr}: mixed forms`); }
        rows.push(part);
      } else throw new Error(`Unexpected constraint ${lc}${lr} <= ${rc}${rr}`);
    }
    return { z, cost, lo, hi, rows };
  }
  buildLP(J8g, fixed = false) {
    const P = (this._parts ??= this.parts());
    const cons = P.rows.map((p) => ({ r: p.r, sense: p.sense, ...this.row(p, J8g, P.z, fixed), ...this.leastRow(p) }));
    if (fixed) cons.push({ r: 8, sense: '=', coef: P.z, rhs: J8g });
    return { cost: P.cost, lo: P.lo, hi: P.hi, cons };
  }
  // Limits in % of the feed on a table per day (js/unidade.js): shares = [{ i, lo, hi }], fractions of the whole. Each is a row of the model,
  // amount - share x the sum of the amounts >= 0 (or <= 0), so they are exact whatever the animal eats.
  addShares({ cons }) {
    if (!this.shares || cons.some((c) => c.share)) return;
    const row = (i, p, sense) => cons.push({ r: 0, sense, coef: this.shares.map((_, j) => (j === i ? 1 - p : -p)), rhs: 0, hard: true, share: true });
    for (const { i, lo, hi } of this.shares) { if (lo > 0) row(i, lo, '>='); if (hi > 0 && hi < 1) row(i, hi, '<='); }
  }
  // Safety limits (js/limites-dados.js), when the person wants the formula inside them: safe = { rules: [{ a, b, k, dry, sense, lim }], caps: [{ i, hi, dry }], dm }. Each rule is
  // k x (supply of row a) <= (or >=) lim x (supply of row b, or the dry matter), a row of the model in the amounts themselves; each cap, a largest share of the feed (of its dry matter with `dry`).
  addSafe({ cons, lo }) { // after the n ingredients there may be other variables (milk), which are not feed, and after lo what the response curves supply
    const S = this.safe; if (!S || cons.some((c) => c.safe)) return;
    const n = S.n, rows = lo.map((_, i) => 8 + i), full = this.fullScale();
    const col = (fr) => this.column(S.letter(this.json, fr), rows).map((c, i) => (i < n || i >= lo.length ? c : 0)), dry = col(S.dm).map((c, i) => (i >= n ? 0 : c > 0 ? c : 1));
    const row = (sense, coef) => { const most = Math.max(...coef.map(Math.abs)); if (most > 0) cons.push({ r: 0, sense, coef: coef.map((c) => (c * 1000) / (most * full)), rhs: 0, hard: true, safe: true }); };
    for (const { a, b, k, dry: asDry, sense, lim } of S.rules) { const A = col(a), D = b === 'dm' ? dry : col(b); row(sense, A.map((c, i) => k * (asDry ? c * (dry[i] ?? 0) : c) - lim * (D[i] ?? 0))); }
    for (const { i, hi, dry: asDry } of S.caps ?? []) row('<=', dry.map((d, j) => (j >= n ? 0 : ((j === i ? 1 : 0) - hi) * (asDry ? d : 1))));
  }
  sharesFault() { // percentages that no formula can have: a minimum above its maximum, or a sum that cannot be 100%
    const s = this.shares; if (!s) return null;
    const bounds = s.filter((x) => x.lo > x.hi).map((x) => x.i), sum = (k) => s.reduce((t, x) => t + x[k], 0) * 100;
    return bounds.length ? { bounds } : sum('lo') > 100 + 1e-7 ? { total: sum('lo') } : sum('hi') < 100 - 1e-7 ? { total: sum('hi') } : null;
  }
  solveModel(model) {
    const lp = (m) => (this.curves ? this.solveDoses(m) : solveLP(this.highs, m));
    this.addShares(model); this.addSafe(model);
    if (!this.risk) return lp(model);
    this.knownCuts(model);
    let res = lp(model), E;
    const amounts = () => (E = this.amounts(res, model.cost.length));
    for (let k = 0; k < 60 && res.Status === 'Optimal' && this.tighten(model, amounts()); k++) res = lp(model);
    // for the next LPs, the cuts this answer rests on: the others would only make them larger
    if (res.Status === 'Optimal') this.cuts = model.cons.flatMap((c) => (c.tangent && Math.abs(c.coef.reduce((t, x, i) => t + x * E[i], 0) - c.rhs) <= 1e-3 ? [c.tangent] : []));
    return res;
  }

  // ---------- Response curves ----------
  // curves (engine/resposta.js, put in by js/run.js): what an ingredient holds of some nutrients follows an equation in its own dose. Each (ingredient, nutrient)
  // adds to the model an amount of its own, R = amount x content at that dose, after the amounts of the ingredients: every coefficient list ends with what one unit
  // of each R gives to the row (column(), above), and the rest of the engine treats it as one more column. What ties R to the dose is added here:
  // the dose runs over points q0 < q1 < ..., the formula is a mixture of them (weights w, adding up to the feed, or to one day), amount = sum of w·q and
  // R = sum of w·q·content(q). With diminishing returns the best mixture is always of two points side by side; where the equation bends the other way and the answer
  // mixes distant points, the range is cut in two there and both halves are tried. Points are added around the answer until they no longer change it, so the
  // dose is the best one for the true curve: the value of one more gram is what that gram adds (the marginal return), not the average of the dose.
  useCurves(list, feeds) { // [{ i, row, mean, day, lo, hi, cells: [{ cols, off, at }] }]
    if (!list.length) return;
    const groups = list.map((g) => ({ ...g, at: [] })), ext = groups.flatMap((g, k) => g.cells.map((c) => ({ ...c, g: k, i: g.i, row: g.row, mean: g.mean })));
    groups.forEach((g, k) => { g.ext = ext.flatMap((e, j) => (e.g === k ? [j] : [])); });
    this.curves = { feeds, groups, ext, n: 0 };
    for (const e of ext) for (const c of e.cols) this.book.set('Ingredientes', c + e.row, e.at(0) + e.off); // its formula may follow the dose: here it is a figure
  }
  get nx() { return this.curves?.ext.length ?? 0; } // how many columns the curves add
  amounts(res, n) { const R = this.curves; return Array.from({ length: R ? Math.max(n, R.n + this.nx) : n }, (_, i) => res.Columns['x' + i]?.Primal ?? 0); }
  // What one unit of content in the library gives to this column of Formular, for each curve. The same in every formulation, so it is worked out once.
  slopes(col) {
    const { ext } = this.curves; if (!SLOPES.has(this.json)) SLOPES.set(this.json, new Map()); const known = SLOPES.get(this.json);
    return ext.map((e) => {
      const key = e.cols[0] + e.row; if (!known.has(key)) known.set(key, new Map()); const m = known.get(key);
      if (!m.has(col)) {
        const S = this.json.sheets[F], all = new Set([col]), book = this.book, a = (c) => c + (7 + e.i), was = e.cols.map((c) => book.get('Ingredientes', c + e.row));
        if (!m.size) for (const k in S) if (/^J\d+$/.test(k)) { const q = /SUMPRODUCT\(\$?E\$?8:\$?E\$?\d+,\$?([A-Z]+)\$?7:/.exec(String(S[k][0])); if (q) all.add(q[1]); }
        const read = (v) => { for (const c of e.cols) book.set('Ingredientes', c + e.row, v); return [...all].map((c) => { const x = book.get(F, a(c)); return typeof x === 'number' ? x : Number(x) || 0; }); };
        const at0 = read(0), at1 = read(1); e.cols.forEach((c, k) => book.set('Ingredientes', c + e.row, was[k]));
        [...all].forEach((c, k) => m.set(c, at1[k] - at0[k]));
      }
      return m.get(col);
    });
  }
  doseOf(g, E) { const sum = g.day ? 1 : E.slice(0, this.curves.feeds).reduce((a, b) => a + b, 0); return sum > 0 ? E[g.i] / sum : 0; }
  // The amounts into the workbook and, with them, the contents that the curves give at these doses: from there on its own formulas see them as figures of the library.
  put(E) {
    E.forEach((e, i) => this.book.set(F, 'E' + (8 + i), e));
    for (const e of this.curves?.ext ?? []) { const v = e.at(this.doseOf(this.curves.groups[e.g], E)); for (const c of e.cols) { if (e.mean !== e.row) this.book.set('Ingredientes', c + e.mean, v); this.book.set('Ingredientes', c + e.row, v + e.off); } }
  }
  // The model with the curves' columns and rows, each dose between box[g][0] and box[g][1].
  dosed(model, box) {
    const R = this.curves, { n, ext, groups } = R, m = Math.max(model.lo.length, n + this.nx), pad = (v, x) => [...v, ...Array(m - v.length).fill(x)], cost = pad(model.cost, 0), lo = pad(model.lo, 0), hi = pad(model.hi, 0), cons = [...model.cons], W = [];
    for (let j = n; j < n + this.nx; j++) { lo[j] = -Infinity; hi[j] = Infinity; }
    groups.forEach((g, k) => {
      const q = g.at.filter((x) => x >= box[k][0] && x <= box[k][1]), from = lo.length, all = g.day ? 100 : 1, end = q.at(-1) || 1; W.push({ q, from });
      q.forEach(() => { cost.push(0); lo.push(0); hi.push(Infinity); });
      const row = (j, c, v, rhs = 0) => { const coef = Array(from + q.length).fill(0); if (j >= 0) coef[j] = c; q.forEach((x, i) => { coef[from + i] = v(x); }); cons.push({ r: 0, sense: '=', coef, rhs, hard: true, dose: true }); return coef; };
      const sum = row(-1, 0, () => 1, g.day ? all : 0); if (!g.day) for (let j = 0; j < R.feeds; j++) sum[j] = -1;
      row(g.i, all / end, (x) => -x / end);
      for (const j of g.ext) { const s = Math.max(...q.map((x) => Math.abs(x * ext[j].at(x)))) || 1; row(n + j, all / s, (x) => (-x * ext[j].at(x)) / s); }
    });
    return { model: { cost, lo, hi, cons }, W };
  }
  points(g) { // the doses to begin with: none, the smallest and the largest of the equation with 32 between them, closer at the small doses, and the most there can be
    const top = g.day ? Math.max(this.fullScale(), g.hi) : 1, flat = g.ext.every((j) => { const f = this.curves.ext[j].at, v = (x) => x * f(x), a = v(g.lo); return [0.3, 0.7, 1].every((t) => Math.abs(v(g.lo + (g.hi - g.lo) * t) - a) <= 1e-12 * Math.abs(a)); }); // the same supply at any dose: the ends are enough
    const steps = flat ? 1 : 32, mid = Array.from({ length: steps + 1 }, (_, k) => g.lo + (g.hi - g.lo) * (k / steps) ** 1.5); mid[steps] = g.hi; g.flat = flat;
    return [0, ...mid, ...(top > g.hi ? [top] : [])];
  }
  // Groups may carry two rules of their own. strict: the dose is zero or at least the smallest of the equation, never between them. kinds: of the groups of one
  // kind the formula takes one at most (but those that must be in it). An answer that breaks a rule is cut in two boxes, as above, and both are solved.
  broken(x) {
    const { groups } = this.curves, tiny = (g) => 1e-9 * g.hi, low = groups.findIndex((g, i) => g.strict && x[i] > tiny(g) && x[i] < g.lo * (1 - 1e-9)); if (low >= 0) return { low };
    for (const kind of new Set(groups.flatMap((g) => g.kinds ?? []))) { const all = groups.flatMap((g, i) => (g.kinds?.includes(kind) ? [i] : [])); if (all.filter((i) => !groups[i].must && x[i] > tiny(groups[i])).length && all.filter((i) => x[i] > tiny(groups[i])).length > 1) return { all }; }
    return null;
  }
  solveDoses(model, free) { // free: without those two rules, when no formula meets them
    const { groups, ext, n } = this.curves, tol = 1e-9; let best = null, doses = null, first = null, nodes = 0;
    for (const g of groups) if (!g.at.length || g.at.length > 120) g.at = this.points(g);
    const add = (g, x) => { const k = g.at.findIndex((y) => y >= x); if (k > 0 && x - g.at[k - 1] > 1e-7 * g.hi && g.at[k] - x > 1e-7 * g.hi) g.at.splice(k, 0, x); };
    const open = [groups.map((g) => [0, g.at.at(-1)])], lines = (g, x) => x < g.lo || x > g.hi; // there the supply is a straight line: nothing to refine
    while (open.length && nodes < 600) {
      const box = open.pop(); let last = Infinity;
      for (let k = 0; k < 40; k++) {
        nodes++; const big = this.dosed(model, box), res = solveLP(this.highs, big.model); first ??= res;
        if (res.Status !== 'Optimal') break;
        const cost = res.ObjectiveValue, size = Math.max(1e-6, Math.abs(cost)); if (best && cost >= best.ObjectiveValue + (k || !doses ? -1e-10 : 1e-4) * size) break; // the points may still bring the first answer of a box down a little
        const X = (j) => res.Columns['x' + j]?.Primal ?? 0; let split = null, off = 0, fine = true; const at = [];
        groups.forEach((g, i) => { // the dose of the answer, and what the mixture of points says it supplies against what the curve gives
          const { q, from } = big.W[i], w = q.map((_, j) => X(from + j)), all = w.reduce((a, b) => a + b, 0), x = all > 0 ? w.reduce((a, b, j) => a + b * q[j], 0) / all : 0, on = w.flatMap((v, j) => (v > 1e-12 * all ? [j] : []));
          const err = all > 0 ? Math.max(...g.ext.map((j) => { const s = Math.max(...q.map((y) => Math.abs(y * ext[j].at(y)))) || 1; return Math.abs(w.reduce((a, b, m) => a + b * q[m] * ext[j].at(q[m]), 0) / all - x * ext[j].at(x)) / s; })) : 0;
          off = Math.max(off, err); at.push(x);
          if (err > tol && on.at(-1) - on[0] > 1 && err > (split?.err ?? 0)) split = { i, x, err };
          const p = g.at.findIndex((y) => y >= x - 1e-12 * g.hi), l = Math.max(0, p - 1), h = Math.min(g.at.length - 1, Math.abs(g.at[p] - x) <= 1e-12 * g.hi ? p + 1 : p), a = g.at[l], b = g.at[h];
          if (!g.flat && !lines(g, x) && Math.max(x - a, b - x) > 2e-5 * g.hi) { fine = false; add(g, x); if (x - a > 1e-5 * g.hi) add(g, x - (x - a) / 8); if (b - x > 1e-5 * g.hi) add(g, x + (b - x) / 8); }
        });
        const rule = !free && this.broken(at), set = (i, part) => box.map((v, j) => (j === i ? part : v));
        if (rule?.all) { // one box for each: only it (and those that must be in), the one of the last formula first, for a good mark from the start
          const last = this.curves.last, one = rule.all.filter((i) => box[i][1] > 0).sort((a, b) => !!last?.includes(a) - !!last?.includes(b) || at[a] - at[b]), must = one.some((i) => groups[i].must);
          for (const i of must ? [-1] : one) open.push(box.map((v, j) => (rule.all.includes(j) && j !== i && !groups[j].must ? [0, 0] : v))); break;
        }
        if (rule) { const i = rule.low, top = box[i][1]; open.push(set(i, [0, 0])); if (top >= groups[i].lo) open.push(set(i, [groups[i].lo, top])); break; }
        if (split) { const { i, x } = split, [a, b] = box[i]; if (x - a > 1e-6 * groups[i].hi && b - x > 1e-6 * groups[i].hi) { const g = groups[i]; if (!g.at.includes(x)) { g.at.push(x); g.at.sort((c, d) => c - d); } for (const part of [[a, x], [x, b]]) open.push(box.map((v, j) => (j === i ? part : v))); break; } }
        if (off <= tol * 10 && (fine || Math.abs(cost - last) <= 1e-12 * size) || k === 39 && off < 1e-7) { if (!best || cost < best.ObjectiveValue) { best = res; doses = at; } break; }
        last = cost;
      }
    }
    if (!best && !free && first.Status === 'Optimal' && groups.some((g) => g.strict || g.kinds?.length)) return this.solveDoses(model, true);
    if (best) this.curves.last = groups.flatMap((g, i) => (g.kinds?.length && doses[i] > 1e-9 * g.hi ? [i] : []));
    return best ?? (first.Status === 'Optimal' ? { ...first, Status: 'Infeasible' } : first);
  }

  // ---------- Z-score of the whole feed ----------
  // risk = { z, sds }: each minimum must be met by the feed's mean less z standard deviations of the feed itself, the deviation being the square
  // root of the sum of (amount x the ingredient's standard deviation) squared, the ingredients varying independently of one another. sds has one
  // entry for each place of the list whose ingredient has deviations: { i, key, sd: { library column: deviation } }; places with the same key hold
  // the same ingredient, which varies as one. Maximums, ratios and the electrolyte balance stay at the mean, and so does what has no deviation.
  // The margin z·s(E) is convex, so each minimum is the limit of straight cuts: at a formula E0 the margin is never less than its tangent there, for
  // any formula. The LP is solved, the minimums whose margin is not met get the tangent at that formula, and so on until all are met: the answer is
  // the optimum of the true problem, not an approximation. A cut holds whatever the phytase dose, the energy or the intake, so it is kept for the next LPs.
  least(asked) { return this.risk && asked ? { min: true } : null; } // a constraint J >= I (or -J <= -I), in the unit of J, that asks for something: it takes the margin
  marginCols() { // the minimums that add up one column of the library: Formular row -> { col, per } (the rest are ratios, balances or worked out)
    if (this._marginCols) return this._marginCols;
    const S = this.json.sheets[F], out = new Map();
    for (const [lc, lr, , rc, rr] of this.pairs()) {
      if (lc !== 'I' || rc !== 'J' || lr !== rr) continue;
      const q = /^=\(?SUMPRODUCT\(\$E\$8:\$E\$\d+,\$?([A-Z]+)\$?7:\$?[A-Z]+\$?\d+\)\)?$/.exec(String(S['J' + lr]?.[0] ?? '')), c = q && /^=Ingredientes!\$?([A-Z]+)\$?5(?:\/(100|1000))?$/.exec(String(S[q[1] + 7]?.[0] ?? ''));
      if (c) out.set(lr, { col: c[1], per: +(c[2] ?? 1) });
    }
    return (this._marginCols = out);
  }
  spreadForms() { // by Formular row: for each ingredient with a deviation, its places and the deviation per unit of the amount, [[place, deviation], ...]
    if (this._forms) return this._forms;
    const out = new Map();
    for (const [r, { col, per }] of this.marginCols()) {
      const by = new Map();
      for (const { i, key, sd } of this.risk?.sds ?? this.sds ?? []) if (sd[col]) { if (!by.has(key)) by.set(key, []); by.get(key).push([i, Math.abs(sd[col]) / per]); }
      if (by.size) out.set(r, [...by.values()]);
    }
    return (this._forms = out);
  }
  spread(forms, E) { // the feed's standard deviation of one nutrient, and its slope for each amount
    const a = forms.map((v) => v.reduce((s, [i, d]) => s + d * E[i], 0)), s = Math.hypot(...a);
    return { s, slope: () => { const out = E.map(() => 0); if (s) forms.forEach((v, g) => { for (const [i, d] of v) out[i] += (a[g] / s) * d; }); return out; } };
  }
  knownCuts(model) { this.cuts ??= []; if (!model.margin) { model.margin = true; for (const c of this.cuts) this.addCut(model, c); } } // those of the LPs before
  addCut(model, tangent) { // the margin's tangent, on the row r of this model: J - z·slope·E >= I
    const { r, slope } = tangent, k = model.cons.findIndex((c) => c.min && c.r === r); if (k < 0) return;
    const { sense, coef, rhs } = model.cons[k], z = sense === '>=' ? -this.risk.z : this.risk.z, scale = 1000 / Math.max(1, Math.abs(rhs)); // the solver lets a row fall short by 1e-7: too much for the small ones
    model.cons.push({ r, sense, coef: coef.map((c, i) => scale * (c + z * (slope[i] ?? 0))), rhs: scale * rhs, cut: k, scale, tangent });
  }
  tighten(model, E, tol = 1e-9) { // the cuts the formula E still needs; false when it needs none
    let any = false;
    for (const { r, sense, coef, rhs, min } of [...model.cons]) {
      const forms = min && this.spreadForms().get(r); if (!forms) continue;
      const { s, slope } = this.spread(forms, E), v = coef.reduce((t, c, i) => t + c * E[i], 0), over = (sense === '>=' ? rhs - v : v - rhs) + this.risk.z * s;
      if (over > tol * Math.max(1, Math.abs(rhs))) { this.addCut(model, { r, slope: slope() }); any = true; }
    }
    return any;
  }
  asks(r) { return this.num(F, 'I' + r) > 0; } // a minimum of zero asks for nothing, so it needs no margin
  margins(E) { // the safety margin of each minimum in the formula E, by Formular row, in the unit of its J (the formula is in the workbook already)
    return Object.fromEntries([...this.spreadForms()].filter(([r]) => this.asks(r)).map(([r, forms]) => [r, this.risk.z * this.spread(forms, E).s]));
  }
  marginsNow() { return this.risk ? this.margins(this.risk.sds.reduce((E, { i }) => { E[i] = this.num(F, 'E' + (8 + i)); return E; }, [])) : {}; }
  // Fixed point: amounts change J8 and the phytase level (FTU), which feed back into requirements and the phytase matrix.
  // Where a requirement grows with J8 squared (mEq/kg rows on daily-basis sets) the plain fixed point can alternate
  // between two answers; then J8 itself is searched, with every row exact for each J8 tried (refineJ8).
  solve({ maxIter = 40, tol = 1e-9 } = {}) {
    let E = ROWS.map(() => 0), J8g = this.num(F, 'K8') || 100, res, model, history = [], cycling = false;
    for (let it = 0; it < maxIter; it++) {
      this.put(E);
      // first pass starts with no phytase effect: FTU = J78*1000/J8 is 0/0 while every amount is 0
      if (it === 0) this.book.set('Ingredientes', 'K751', 0); else if (it === 1) this.book.unset('Ingredientes', 'K751');
      this._parts = null;
      model = this.buildLP(J8g);
      res = this.solveModel(model);
      if (res.Status !== 'Optimal') return { status: res.Status, iterations: it + 1, model };
      const En = ROWS.map((_, i) => res.Columns['x' + i]?.Primal ?? 0);
      const J8n = En.reduce((s, e, i) => s + e * this._parts.z[i], 0);
      const delta = Math.max(...En.map((e, i) => Math.abs(e - E[i])), Math.abs(J8n - J8g));
      history.push({ cost: res.ObjectiveValue, J8: J8n, delta });
      E = En; J8g = J8n;
      if (delta < tol * Math.max(1, J8n)) break;
      const h = history.length;
      if (h >= 6 && Math.abs(history[h - 1].J8 - history[h - 3].J8) < tol * Math.max(1, J8n) && Math.abs(history[h - 2].J8 - history[h - 4].J8) < tol * Math.max(1, J8n)) { cycling = true; break; }
      if (it === maxIter - 1) cycling = true;
    }
    let refined = null;
    if (cycling) { // the J8 search holds the phytase level of the current amounts; repeat until that level settles
      let seen = history.slice(-6).map((x) => x.J8);
      const tried = [];
      for (let k = 0; k < 12; k++) {
        this.put(E); this._parts = null;
        const ftu0 = this.num('Ingredientes', 'K751'), r = this.refineJ8(seen);
        if (!r) break;
        refined = r; E = r.E; model = r.model; res = r.res; seen = [r.t];
        this.put(E);
        history.push({ cost: r.cost, J8: r.t, delta: Math.abs(this.num('Ingredientes', 'K751') - ftu0), refine: true });
        if (Math.abs(this.num('Ingredientes', 'K751') - ftu0) <= 1e-9 * Math.max(1, ftu0)) break;
        // the phytase level can alternate between two answers too: then keep the cheaper one that the workbook accepts
        tried.push({ r, ok: this.check().length === 0, cost: this.num(F, 'K1') });
        if (k >= 2 && Math.abs(r.t - tried[k - 2].r.t) <= 1e-9 * Math.max(1, r.t)) {
          const pick = tried.slice(-2).filter((x) => x.ok).sort((a, b) => a.cost - b.cost)[0] ?? tried[k];
          ({ E, model, res } = pick.r); refined = pick.r;
          break;
        }
      }
    }
    this.put(E);
    // rc: HiGHS reduced cost of each amount (cost units per g), used for the price at which an unused ingredient enters
    const rc = ROWS.map((_, i) => res.Columns['x' + i]?.Dual ?? 0);
    return { status: 'Optimal', E, cost: this.num(F, 'K1'), history, refined: !!refined, duals: res.Rows, rc, model, check: this.check() };
  }
  // Minimises cost over J8 near where the fixed point alternated: for each J8 the LP holds J8 fixed, so it is exact.
  refineJ8(seen) {
    const at = (t) => {
      const model = this.buildLP(t, true), res = this.solveModel(model);
      return res.Status === 'Optimal' ? { t, cost: res.ObjectiveValue, model, res, E: ROWS.map((_, i) => res.Columns['x' + i]?.Primal ?? 0) } : { t, cost: Infinity };
    };
    const lo0 = Math.min(...seen), hi0 = Math.max(...seen), w = Math.max(hi0 - lo0, 0.005 * hi0);
    let a = lo0 - 2 * w, b = hi0 + 2 * w, best = { cost: Infinity };
    for (let k = 0; k <= 12; k++) { const x = at(a + ((b - a) * k) / 12); if (x.cost < best.cost) best = x; }
    if (best.cost === Infinity) return null;
    a = Math.max(a, best.t - (b - a) / 12); b = Math.min(b, best.t + (b - a) / 12);
    const g = (Math.sqrt(5) - 1) / 2;
    let x1 = at(b - g * (b - a)), x2 = at(a + g * (b - a));
    for (let k = 0; k < 40 && b - a > 1e-9 * Math.max(1, best.t); k++) {
      if (x1.cost <= x2.cost) { b = x2.t; x2 = x1; x1 = at(b - g * (b - a)); } else { a = x1.t; x1 = x2; x2 = at(a + g * (b - a)); }
      for (const x of [x1, x2]) if (x.cost < best.cost) best = x;
    }
    return best;
  }
  // When no feed meets every constraint: the same model with one slack per nutrient constraint, minimising the
  // (scaled) total violation. The amounts found are written back so Excel's formulas show how close the feed gets.
  diagnose(model) {
    const fault = this.sharesFault(); if (fault) return fault;
    this.addShares(model); this.addSafe(model);
    if (this.risk) this.knownCuts(model);
    let d = this.slack(model);
    if (!this.risk || !d.E) return d;
    for (let k = 0; k < 20; k++) { // a row already short takes more margin too: its cut goes in with the others
      if (!this.tighten(model, d.X, 1e-7)) break;
      const next = this.slack(model); if (!next.E) break;
      const still = next.E.every((e, i) => Math.abs(e - d.E[i]) < 1e-7); d = next; if (still) break;
    }
    return { ...d, margins: this.margins(d.E) };
  }
  slack(asked) {
    if (this.curves) for (const g of this.curves.groups) g.at = this.points(g);
    const { lo, hi, cons } = this.curves ? this.dosed(asked, this.curves.groups.map((g) => [0, g.at.at(-1)])).model : asked;
    const bounds = lo.map((l, i) => (l > hi[i] ? i : -1)).filter((i) => i >= 0);
    if (bounds.length) return { bounds };
    const num = (c) => `${c >= 0 ? '+' : '-'} ${Math.abs(c).toPrecision(17)}`;
    const expr = (v) => v.map((c, i) => (c ? `${num(c)} x${i}` : '')).filter(Boolean).join(' ') || '0 x0';
    // each violation relative to its own size: the requirement, or for rows with rhs 0 (ratios) the row at full intake
    const full = this.fullScale();
    const w = cons.map((c) => 1 / Math.max(Math.abs(c.rhs) > 1e-12 ? Math.abs(c.rhs) : Math.max(...c.coef.map(Math.abs)) * full, 1e-9));
    const L = ['Minimize', ' v: ' + w.map((x, k) => (cons[k].hard || cons[k].cut != null ? '' : `${num(x)} s${k}`)).filter(Boolean).join(' '), 'Subject To'];
    cons.forEach((c, k) => L.push(` d${k}: ${expr(c.coef)} ${c.hard ? '' : `${c.sense === '>=' ? '+' : '-'} ${c.scale ?? 1} s${c.cut ?? k} `}${c.sense} ${c.rhs.toPrecision(17)}`)); // cut: the row a safety margin belongs to
    L.push('Bounds'); lo.forEach((l, i) => L.push(` ${l === -Infinity ? '-inf' : l} <= x${i} <= ${hi[i] === Infinity ? 'inf' : hi[i]}`));
    L.push('End');
    const res = this.highs.solve(L.join('\n'), { output_flag: false });
    if (res.Status !== 'Optimal') return { status: res.Status };
    const X = lo.map((_, i) => res.Columns['x' + i]?.Primal ?? 0), E = this.curves ? X.slice(0, this.curves.n) : X;
    this.put(E);
    const rows = [...new Set(cons.filter((c, k) => (res.Columns['s' + k]?.Primal ?? 0) > 1e-9).map((c) => c.r))];
    return { E, X, rows };
  }
  fullScale() { return this.num(F, 'K8') || 100; } // the largest feed amount: the intake limit
  // The judge: Excel's own formulas evaluate the answer against every saved Solver constraint.
  check(rtol = 1e-7) {
    const bad = [], m = this.marginsNow();
    for (const [lc, lr, , rc, rr] of this.pairs()) {
      const L = this.num(F, lc + lr), R = this.num(F, rc + rr) - (lc === 'I' && rc === 'J' ? m[lr] ?? 0 : 0); // the margin, with the Z-score of the whole feed
      if (L > R + rtol * Math.max(1, Math.abs(R))) bad.push(`${lc}${lr}=${L} > ${rc}${rr}=${R}`);
    }
    return bad;
  }
}
