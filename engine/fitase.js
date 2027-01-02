// The phytases as their makers recommend: contents, energy and range of doses from the makers' tables that the workbooks carry.
import { equation } from './resposta.js?v=20270101c';

// The phytases of the swine, broiler and hen workbooks: each nutrient's library cell points to a polynomial in the FTU per kg of feed, fitted by the author to the
// maker's table. Here they come out as text in x. The range is that of each table, by library index.
const TABLES = { suinos: { 286: [500, 1000], 288: [300, 500], 297: [500, 1000] }, frango: { 281: [200, 600], 282: [500, 1000], 291: [500, 2000, 'FYT'], 292: [500, 2000, 'FYT'] }, poedeiras: { 281: [200, 400], 293: [300, 500], 294: [500, 1000], 295: [150, 600] } };
const sheetOf = (s) => s.replace(/^'|'$/g, '').replace(/''/g, "'");
function polynomial(json, sheet, a, depth = 0) {
  const f = json.sheets[sheet]?.[a]?.[0]; if (typeof f !== 'string' || f[0] !== '=' || depth > 5) return null;
  if (f.includes('^')) {
    const refs = new Set(f.match(/\$?[A-Z]{1,3}\$?\d+/g)?.map((r) => r.replace(/\$/g, ''))); if (refs.size !== 1) return null;
    try { return equation(f.slice(1).replace(/\$?[A-Z]{1,3}\$?\d+/g, 'x')).text.replace(/\d+\.\d+/g, (v) => String(+(+v).toPrecision(12))); } catch { return null; }
  }
  const m = /^=\s*(?:('(?:[^']|'')+'|[^'!+*/()-]+)!)?\$?([A-Z]{1,3})\$?(\d+)(?:\*([\d.]+))?\s*$/.exec(f), t = m && polynomial(json, m[1] ? sheetOf(m[1]) : sheet, m[2] + m[3], depth + 1);
  return t && (m[4] ? `${m[4]}*(${t})` : t);
}
export function bookCurve(json, S, index, cols, activity) { // null: this ingredient has none. activity: units per kg of product in the workbook as it is now
  const range = TABLES[S.kin ?? S.id]?.[index], row = S.rowOf(index), eq = {}; if (!range) return null;
  for (const col of cols) { const t = polynomial(json, 'Ingredientes', col + row) ?? (S.activity.pasted?.[col] ? polynomial(json, 'Ingredientes', S.activity.pasted[col] + row) : null); if (t) eq[col] = { t }; } // swine: the energy is pasted in as a figure; its equation is in the column it is copied from
  return Object.keys(eq).length ? { index, u: 'act', act: activity / 1000, un: range[2] ?? 'FTU', min: range[0], max: range[1], eq } : null;
}
export const isPhytase = (S, index) => !!TABLES[S.kin ?? S.id]?.[index];
const KNOWN = new WeakMap(); // the equations of a workbook are always the same: read once. Not its activity, which the person may choose
export function makerCurve(json, S, index, cols, activity) {
  if (!KNOWN.has(json)) KNOWN.set(json, new Map()); const m = KNOWN.get(json); if (!m.has(index)) m.set(index, bookCurve(json, S, index, cols(), 1000));
  return { ...m.get(index), act: activity / 1000, maker: true };
}
