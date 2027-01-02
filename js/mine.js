// What a user adds, the way the author's Excel allows it: new ingredients in the library's empty rows and new
// nutrients in its spare "Nutriente" rows. Nothing that exists is changed. Kept in this browser (and in saved formulas,
// share links and files); written into each formulation's own copy of the workbook, like typing into those rows.
import { colStr, colNum } from '../engine/xl.js?v=20270102a';

const trim = (v) => String(v ?? '').trim();
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
// Swine: a new nutrient left without a maximum. The workbook's empty D would make it 0, so J <= 0 (Solver: J164:J168 <= K).
export const NO_MAX = 1e12;
export const nutCol = (fr) => colStr(fr - 1); // Formular row fr reads Ingredientes column fr - 1 (checked in the tests)
export const empty = () => ({ ings: [], nuts: [] });

// The composition a new ingredient can be given: every column a Formular nutrient row sums (J = SUMPRODUCT(E, X7:X36),
// X7 = Ingredientes!col5 / 1000, / 100 or, for dairy, as it is), less the spare nutrients' columns and the columns the empty rows already
// fill (swine G, the weight; the electrolyte balance formulas). compOver: columns whose formula a typed value replaces (pets: the energy).
export const compCols = (json, S) => { const I = json.sheets.Ingredientes, free = S.rowOf(S.free[0]); return nutCols(json, S).filter(({ col }) => I[col + free] == null || S.compOver?.includes(col)); };
// Every library column that a nutrient of Formular adds up, but the weight and the spare nutrients': what a response curve may follow (js/run.js).
export function nutCols(json, S) {
  const F = json.sheets.Formular, out = [];
  const spare = new Set(S.nutSlots.map(nutCol));
  for (let fr = S.nutRows[0]; fr <= S.nutRows[1]; fr++) {
    const m = /SUMPRODUCT\(\$E\$8:\$E\$(?:32|37|44|46|47),\$?([A-Z]+)\$?7:/.exec(String(F['J' + fr]?.[0] ?? ''));
    const q = m && /^=Ingredientes!\$?([A-Z]+)\$?5(?:\/(?:100|1000))?$/.exec(String(F[m[1] + '7']?.[0] ?? ''));
    if (q && !spare.has(q[1]) && !S.compSkip?.includes(q[1])) out.push({ fr, col: q[1] });
  }
  return out;
}
// Those an equation may be typed for: the ones of a new ingredient, without the count of the phytase's units and the phosphorus it gives, which repeats another column.
export const respCols = (json, S) => compCols(json, S).filter(({ fr }) => !S.activity?.rows.includes(fr));

// ---------- checks: stored data, links and files come from outside the code ----------
const okName = (s) => typeof s === 'string' && trim(s).length > 0 && s.length <= 80;
const okIndex = (S, i) => Number.isInteger(i) && i >= S.free[0] && i <= S.free[1];
const okZ = (z, m, S, okCol) => z && Number.isInteger(z.from) && z.from >= (S.minIndex ?? 2) && z.from <= S.free[1] && fin(z.p) && z.p >= 1 && z.p <= 99
  && okVals(z.sd, okCol) && !m.ings.some((y) => y?.index === z.from && y.z); // never one Z-score made from another
const okVals = (v, okKey) => v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([k, x]) => okKey(k) && fin(x));
export function check(m, S, cols) {
  if (!m || !Array.isArray(m.ings) || !Array.isArray(m.nuts)) return false;
  const colSet = new Set(cols.map((c) => c.col)), idx = new Set(), frs = new Set();
  for (const x of m.ings) {
    if (!okIndex(S, x?.index) || idx.has(x.index) || !okName(x.name) || !okVals(x.v, (k) => colSet.has(k))) return false;
    if (x.z !== undefined && !okZ(x.z, m, S, (k) => colSet.has(k))) return false;
    idx.add(x.index);
  }
  for (const n of m.nuts) {
    if (!S.nutSlots.includes(n?.fr) || frs.has(n.fr) || !okName(n.name) || typeof n.unit !== 'string' || n.unit.length > 20) return false;
    if (!(n.min == null || fin(n.min)) || !(n.max == null || fin(n.max))) return false;
    if (!okVals(n.v, (k) => /^\d{1,4}$/.test(k) && +k >= (S.minIndex ?? 2) && +k <= S.free[1])) return false; // library rows only
    frs.add(n.fr);
  }
  return true;
}

// ---------- Z-score of any ingredient ----------
// An added ingredient with z = { from, p, sd } is the ingredient `from` (library or added) at the probability p, in %, of meeting its composition:
// each nutrient with a standard deviation is its mean less NORM.S.INV(p) deviations, never below zero, as in the broiler workbook's own three.
const feedCols = new WeakMap();
export function zCols(sheets) { // the library columns a formulation reads (row 5), from G on
  const I = sheets.Ingredientes;
  if (!feedCols.has(I)) feedCols.set(I, Object.keys(I).filter((a) => /^[A-Z]+5$/.test(a) && /^=OFFSET\(/.test(I[a][0])).map((a) => a.slice(0, -1)).filter((c) => colNum(c) >= colNum('G')));
  return feedCols.get(I);
}
// The cells that make row `to` repeat row `from`: [column, formula, or null when empty]. raw(col): what that column holds in row `from`;
// shift(col): the text that moves its mean, or nothing.
export function zRow(cols, raw, from, to, shift) {
  const todo = [...cols], out = new Map();
  while (todo.length) {
    const c = todo.pop(), own = out.has(c) ? null : raw(c);
    if (out.has(c)) continue;
    const by = own == null || own === '' ? null : shift(c);
    if (own == null || own === '') out.set(c, null);
    else if (by) out.set(c, `=MAX(0,${c}${from}${by})`);
    else if (typeof own === 'string' && own[0] === '=' && new RegExp(`[A-Z]${from}\\b`).test(own)) // worked out from this feed's own figures
      out.set(c, own.replace(new RegExp(`(?<![\\w!$'])([A-Z]{1,3})${from}\\b`, 'g'), (_, x) => { todo.push(x); return x + to; }));
    else out.set(c, `=${c}${from}`);
  }
  return [...out];
}
function applyZ(p, S, x) {
  const I = 'Ingredientes', { from, p: prob, sd } = x.z, a = S.rowOf(from), b = S.rowOf(x.index), twin = Object.fromEntries(Object.entries(S.alsoIn ?? {}).map(([c, d]) => [d, c]));
  const cells = zRow(zCols(p.book.sheets), (c) => p.book.raw(I, c + a)?.[0], a, b, (c) => {
    const d = sd[c] ?? sd[twin[c]];
    return d && Number(p.book.get(I, c + a)) ? `${d < 0 ? '+' : '-'}NORM.S.INV(${prob}/100)*${Math.abs(d)}` : '';
  });
  for (const [c, f] of cells) if (f !== null || p.book.raw(I, c + b)) p.set(I, c + b, f);
  p.set(I, 'B' + b, `=B${a}&"_Z_Score"`);
}

// ---------- into a formulation's workbook ----------
export function apply(p, S, m) {
  for (const x of m.ings) if (!x.z) {
    const r = S.rowOf(x.index);
    p.set('Ingredientes', 'B' + r, x.name);
    for (const [col, v] of Object.entries(x.v)) {
      p.set('Ingredientes', col + r, v);
      if (S.alsoIn?.[col]) p.set('Ingredientes', S.alsoIn[col] + r, v);
    }
  }
  for (const x of m.ings) if (x.z) applyZ(p, S, x); // after the ingredients they may come from
  for (const n of m.nuts) {
    const nr = n.fr - (S.nutOff ?? 2), col = nutCol(n.fr);
    p.set('Nutrientes', 'B' + nr, n.name);
    p.set('Nutrientes', (S.unitCol ?? 'E') + nr, trim(n.unit) || '-');
    p.set('Nutrientes', 'C' + nr, n.min ?? 0); // after the table's column was copied into C
    if (S.nutMax) p.set('Nutrientes', 'D' + nr, n.max ?? NO_MAX);
    for (const [i, v] of Object.entries(n.v)) p.set('Ingredientes', col + S.rowOf(+i), v);
    for (const { index, z } of m.ings) if (z && n.v[index] == null && n.v[z.from] != null) p.set('Ingredientes', col + S.rowOf(index), n.v[z.from]); // the user's own nutrients: as in the original
  }
}

// ---------- slots ----------
// An empty library row: no name in the author's workbook (or Google Sheet) and not taken by another added ingredient.
const freeIndex = (S, base, m, i) => okIndex(S, i) && !trim(base('Ingredientes', 'B' + S.rowOf(i))) && !m.ings.some((x) => x.index === i);
export function newIndex(S, base, m, prefer) {
  if (prefer != null && freeIndex(S, base, m, prefer)) return prefer;
  for (let i = S.free[0]; i <= S.free[1]; i++) if (freeIndex(S, base, m, i)) return i;
  return null;
}
export const newSlot = (S, m, prefer) => (prefer != null && S.nutSlots.includes(prefer) && !m.nuts.some((n) => n.fr === prefer) ? prefer
  : S.nutSlots.find((fr) => !m.nuts.some((n) => n.fr === fr)) ?? null);
export const freeIndexes = (S, base, m) => { let k = 0; for (let i = S.free[0]; i <= S.free[1]; i++) if (freeIndex(S, base, m, i)) k++; return k; };

// Rows the author has since filled in the Google Sheet win: an added ingredient sitting there moves to another empty row.
export function relocate(S, base, m) {
  const moved = new Map();
  for (const x of m.ings) if (trim(base('Ingredientes', 'B' + S.rowOf(x.index)))) {
    const to = newIndex(S, base, { ings: m.ings.filter((y) => y !== x) });
    if (to == null) continue;
    moved.set(x.index, to); x.index = to;
  }
  for (const { z } of m.ings) if (z && moved.has(z.from)) z.from = moved.get(z.from);
  for (const n of m.nuts) for (const [a, b] of moved) if (a in n.v) { n.v[b] = n.v[a]; delete n.v[a]; }
  return moved;
}

const same = (a, b) => { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every((k) => a[k] === b[k]); };
// Adds what a link, a saved formula or a file brings. The same ingredient (name and values) is reused; a nutrient with
// the same name and unit takes the incoming limits and values. Returns the merged copy and the index map, or null when
// there are not enough empty rows.
export function merge(S, base, m, inc) {
  const out = structuredClone(m), map = new Map();
  for (const x of [...inc.ings.filter((y) => !y.z), ...inc.ings.filter((y) => y.z)]) { // the Z-scores last: the ingredient they come from may move
    const z = x.z && { ...x.z, from: map.get(x.z.from) ?? x.z.from, sd: { ...x.z.sd } };
    const twin = out.ings.find((y) => y.name === x.name && same(y.v, x.v) && (z ? y.z && y.z.from === z.from && y.z.p === z.p && same(y.z.sd, z.sd) : !y.z));
    if (twin) { map.set(x.index, twin.index); continue; }
    const i = newIndex(S, base, out, x.index);
    if (i == null) return null;
    out.ings.push({ index: i, name: x.name, v: { ...x.v }, ...(z ? { z } : {}) }); map.set(x.index, i);
  }
  const to = (i) => map.get(i) ?? i;
  for (const n of inc.nuts) {
    const vals = Object.fromEntries(Object.entries(n.v).map(([i, v]) => [to(+i), v]));
    const twin = out.nuts.find((y) => y.name === n.name && y.unit === n.unit);
    if (twin) { Object.assign(twin, { min: n.min, max: n.max }); Object.assign(twin.v, vals); continue; }
    const fr = newSlot(S, out, n.fr);
    if (fr == null) return null;
    out.nuts.push({ fr, name: n.name, unit: n.unit, min: n.min, max: n.max, v: vals });
  }
  return { m: out, map };
}

// ---------- share links: only what the formula uses ----------
export const pack = (m, inFormula) => {
  const used = new Set(inFormula);
  for (const { index, z } of m.ings) if (z && used.has(index)) used.add(z.from);
  return {
    i: m.ings.filter((x) => used.has(x.index)).map((x) => [x.index, x.name, Object.entries(x.v), ...(x.z ? [[x.z.from, x.z.p, Object.entries(x.z.sd)]] : [])]),
    n: m.nuts.map((n) => [n.fr, n.name, n.unit, n.min ?? null, n.max ?? null, Object.entries(n.v).filter(([i]) => used.has(+i))]),
  };
};
export function unpack(u) {
  try {
    return {
      ings: u.i.map(([index, name, v, z]) => ({ index, name, v: Object.fromEntries(v), ...(z ? { z: { from: z[0], p: z[1], sd: Object.fromEntries(z[2]) } } : {}) })),
      nuts: u.n.map(([fr, name, unit, min, max, v]) => ({ fr, name, unit, min, max, v: Object.fromEntries(v) })),
    };
  } catch { return null; }
}
