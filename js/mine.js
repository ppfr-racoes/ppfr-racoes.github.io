// What a user adds, the way the author's Excel allows it: new ingredients in the library's empty rows and new
// nutrients in its spare "Nutriente" rows. Nothing that exists is changed. Kept in this browser (and in saved formulas,
// share links and files); written into each formulation's own copy of the workbook, like typing into those rows.
import { colStr } from '../engine/xl.js?v=20261225m';

const trim = (v) => String(v ?? '').trim();
const fin = (v) => typeof v === 'number' && Number.isFinite(v);
// Swine: a new nutrient left without a maximum. The workbook's empty D would make it 0, so J <= 0 (Solver: J164:J168 <= K).
export const NO_MAX = 1e12;
export const nutCol = (fr) => colStr(fr - 1); // Formular row fr reads Ingredientes column fr - 1 (checked in the tests)
export const empty = () => ({ ings: [], nuts: [] });

// The composition a new ingredient can be given: every column a Formular nutrient row sums (J = SUMPRODUCT(E, X7:X36),
// X7 = Ingredientes!col5 / 1000, / 100 or, for dairy, as it is), less the spare nutrients' columns and the columns the empty rows already
// fill (swine G, the weight; the electrolyte balance formulas). compOver: columns whose formula a typed value replaces (pets: the energy).
export function compCols(json, S) {
  const F = json.sheets.Formular, I = json.sheets.Ingredientes, free = S.rowOf(S.free[0]), out = [];
  const spare = new Set(S.nutSlots.map(nutCol));
  for (let fr = S.nutRows[0]; fr <= S.nutRows[1]; fr++) {
    const m = /SUMPRODUCT\(\$E\$8:\$E\$(?:32|37|44|46|47),\$?([A-Z]+)\$?7:/.exec(String(F['J' + fr]?.[0] ?? ''));
    const q = m && /^=Ingredientes!\$?([A-Z]+)\$?5(?:\/(?:100|1000))?$/.exec(String(F[m[1] + '7']?.[0] ?? ''));
    if (q && !spare.has(q[1]) && !S.compSkip?.includes(q[1]) && (I[q[1] + free] == null || S.compOver?.includes(q[1]))) out.push({ fr, col: q[1] });
  }
  return out;
}

// ---------- checks: stored data, links and files come from outside the code ----------
const okName = (s) => typeof s === 'string' && trim(s).length > 0 && s.length <= 80;
const okIndex = (S, i) => Number.isInteger(i) && i >= S.free[0] && i <= S.free[1];
const okVals = (v, okKey) => v && typeof v === 'object' && !Array.isArray(v) && Object.entries(v).every(([k, x]) => okKey(k) && fin(x));
export function check(m, S, cols) {
  if (!m || !Array.isArray(m.ings) || !Array.isArray(m.nuts)) return false;
  const colSet = new Set(cols.map((c) => c.col)), idx = new Set(), frs = new Set();
  for (const x of m.ings) {
    if (!okIndex(S, x?.index) || idx.has(x.index) || !okName(x.name) || !okVals(x.v, (k) => colSet.has(k))) return false;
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

// ---------- into a formulation's workbook ----------
export function apply(p, S, m) {
  for (const x of m.ings) {
    const r = S.rowOf(x.index);
    p.set('Ingredientes', 'B' + r, x.name);
    for (const [col, v] of Object.entries(x.v)) {
      p.set('Ingredientes', col + r, v);
      if (S.alsoIn?.[col]) p.set('Ingredientes', S.alsoIn[col] + r, v);
    }
  }
  for (const n of m.nuts) {
    const nr = n.fr - (S.nutOff ?? 2), col = nutCol(n.fr);
    p.set('Nutrientes', 'B' + nr, n.name);
    p.set('Nutrientes', (S.unitCol ?? 'E') + nr, trim(n.unit) || '-');
    p.set('Nutrientes', 'C' + nr, n.min ?? 0); // after the table's column was copied into C
    if (S.nutMax) p.set('Nutrientes', 'D' + nr, n.max ?? NO_MAX);
    for (const [i, v] of Object.entries(n.v)) p.set('Ingredientes', col + S.rowOf(+i), v);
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
  for (const n of m.nuts) for (const [a, b] of moved) if (a in n.v) { n.v[b] = n.v[a]; delete n.v[a]; }
  return moved;
}

const same = (a, b) => { const ka = Object.keys(a), kb = Object.keys(b); return ka.length === kb.length && ka.every((k) => a[k] === b[k]); };
// Adds what a link, a saved formula or a file brings. The same ingredient (name and values) is reused; a nutrient with
// the same name and unit takes the incoming limits and values. Returns the merged copy and the index map, or null when
// there are not enough empty rows.
export function merge(S, base, m, inc) {
  const out = structuredClone(m), map = new Map();
  for (const x of inc.ings) {
    const twin = out.ings.find((y) => y.name === x.name && same(y.v, x.v));
    if (twin) { map.set(x.index, twin.index); continue; }
    const i = newIndex(S, base, out, x.index);
    if (i == null) return null;
    out.ings.push({ index: i, name: x.name, v: { ...x.v } }); map.set(x.index, i);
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
export const pack = (m, used) => ({
  i: m.ings.filter((x) => used.has(x.index)).map((x) => [x.index, x.name, Object.entries(x.v)]),
  n: m.nuts.map((n) => [n.fr, n.name, n.unit, n.min ?? null, n.max ?? null, Object.entries(n.v).filter(([i]) => used.has(+i))]),
});
export function unpack(u) {
  try {
    return {
      ings: u.i.map(([index, name, v]) => ({ index, name, v: Object.fromEntries(v) })),
      nuts: u.n.map(([fr, name, unit, min, max, v]) => ({ fr, name, unit, min, max, v: Object.fromEntries(v) })),
    };
  } catch { return null; }
}
