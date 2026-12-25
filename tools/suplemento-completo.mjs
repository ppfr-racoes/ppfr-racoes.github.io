// Mineral and vitamin supplement in one product (?a=minvit): node tools/suplemento-completo.mjs
// Writes engine/minvit.json from engine/mineral.json and engine/vitaminico.json; no figure is typed here. It is the mineral workbook with:
// - the ten vitamins it lacks in its spare nutrient rows (Formular 30-39), and the vitamin tables beside the mineral ones, phase by phase;
// - the vitamin workbook's ingredients from index 112 on, less the six that both have; - 40 rows for ingredients instead of 25.
import fs from 'node:fs';
import { Book } from '../engine/xl.js?v=20261225j';
import { SuplementoCompleto } from '../engine/peixes.js?v=20261225j';
import { VITAMINS } from '../js/names-suplementos.js?v=20261225j';

const url = (id) => new URL(`../engine/${id}.json`, import.meta.url), read = (id) => JSON.parse(fs.readFileSync(url(id)));
const M = read('mineral'), V = read('vitaminico'), { Ingredientes: I, Nutrientes: N, Formular: F, 'Aves e Suínos': A } = M.sheets, VI = V.sheets.Ingredientes, VN = V.sheets.Nutrientes, VA = V.sheets['Aves e Suínos'];
const num = (s) => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0), col = (n) => (n > 26 ? col(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));
const parts = (a) => { const [, c, r] = /^([A-Z]+)(\d+)$/.exec(a); return [num(c), +r]; }, value = (sheet, a) => sheet[a]?.[0] ?? null;
const drop = (sheet, c1, c2, r1, r2) => { for (const a of Object.keys(sheet)) { const [c, r] = parts(a); if (c >= c1 && c <= c2 && r >= r1 && r <= r2) delete sheet[a]; } };
const SLOTS = 40, LAST = 7 + SLOTS;

// Nutrientes row of the vitamin workbook -> row here. Ingredientes column: row + 1 there and here; "Aves e Suínos" row: + 2 there, - 5 here.
const ROW = { 8: 24, 9: 25, 10: 26, 11: 28, 12: 29, 13: 30, 14: 31, 15: 32, 16: 33, 17: 34, 18: 23, 19: 35, 20: 36, 21: 37, 22: 27 };
const NEW = Object.entries(ROW).filter(([, r]) => r >= 28);
for (const [v, r] of NEW) { N['B' + r] = [value(VN, 'B' + v)]; N['E' + r] = [value(VN, 'E' + v)]; }
N.E26 = ['UI']; // vitamin E: mg in the mineral workbook, IU in the vitamin one, with the same 500,000 per kg of the 50% product
for (let r = 23; r <= 37; r++) N['D' + r] = [value(VN, 'D8')]; // the vitamin workbook's maximums, which bind nothing

// The tables, mg (IU) per kg of feed: vitamin columns K-Q and V-AB beside the mineral L-R and W-AC, the same phases in the same order.
for (const [from, to] of [['K', 'L'], ['V', 'W']]) for (let k = 0; k < 7; k++) {
  const a = col(num(from) + k), b = col(num(to) + k), days = (s) => String(s ?? '').replace(/\s/g, '');
  if (days(value(VA, a + 8)) !== days(value(A, b + 8))) console.log(`check the phase: vitamin ${a} "${value(VA, a + 8)}", mineral ${b} "${value(A, b + 8)}"`);
  for (const [v, r] of Object.entries(ROW)) { const x = value(VA, a + (+v + 2)); if (x != null) A[b + (r - 5)] = [+v === 12 ? +(x * 1000).toFixed(6) : x]; } // vitamin B12: mg there, mcg per kg of supplement
}

// The ingredients
const unit = { 22: 1000 }; // antioxidant: g there, mg here
VITAMINS.forEach((i, k) => {
  const r = 45 + 112 + k, from = 43 + i;
  for (const c of ['A', 'B', 'D', 'E', 'F', 'G', 'H']) { const x = c === 'A' ? 111 + k : value(VI, c + from); if (x != null) I[c + r] = [x]; }
  for (const [v, to] of Object.entries(ROW)) { const x = value(VI, col(+v + 1) + from); if (x) I[col(to + 1) + r] = [x * (unit[v] ?? 1)]; }
});

// Forty rows: Ingredientes 5-44 and Formular 8-47 (library values 7-46), the total in E50
const formulas = (sheet, row) => Object.entries(sheet).filter(([a, [f]]) => parts(a)[1] === row && typeof f === 'string' && f[0] === '='), move = (a, d) => a.replace(/\d+$/, (r) => +r + d);
const pick = formulas(I, 5).map(([a, [f]]) => [a, f]), left = formulas(F, 8).map(([a, [f]]) => [a, f]).filter(([a]) => parts(a)[0] <= 6), lib = formulas(F, 7).map(([a, [f]]) => [a, f]);
const saved = (S, off) => Array.from({ length: 25 }, (_, k) => ({ i: value(S, 'B' + (5 + k)), cost: value(S, 'C' + (5 + k)), min: value(S, 'D' + (5 + k)), max: value(S, 'E' + (5 + k)) })).filter((x) => x.i > 1);
drop(I, 1, 60, 5, 44); drop(F, 2, 6, 8, 49); drop(F, 22, 70, 7, 49);
for (let k = 0; k < SLOTS; k++) {
  for (const [a, f] of pick) I[move(a, k)] = [f.replace('$B$5', '$B$' + (5 + k))];
  for (const [a, f] of left) F[move(a, k)] = [f.replace(/!([A-Z]+)5$/, (_, c) => `!${c}${5 + k}`)];
  for (const [a, f] of lib) F[move(a, k)] = [f.replace(/^=E8\*X7$/, `=E${8 + k}*X${7 + k}`).replace(/!([A-Z]+)5\b/, (_, c) => `!${c}${5 + k}`)];
}
for (const x of Object.values(F)) if (typeof x[0] === 'string') x[0] = x[0].replace(/\$E\$8:\$E\$32,([A-Z]+)7:\1(?:31)/, `$E$8:$E$${LAST},$17:$1${LAST - 1}`).replace('J1/E34', 'J1/E50');
F.B50 = ['TOTAL']; F.E50 = [`=SUM(E8:E${LAST})`];
M.solver.adj = `E8:E${LAST}`; M.solver.total = ['E50', 1];
M.solver.cons = [[`D8:D${LAST}`, '<=', `E8:E${LAST}`], [`E8:E${LAST}`, '<=', `F8:F${LAST}`], ...M.solver.cons.slice(2)];

// The list to begin with: the mineral example's sources, then the vitamin example's, each at its own workbook's price
const here = (i) => ({ 3: 107, 8: 108, 12: 109, 47: 110, 58: 111, 59: 105 })[i] ?? 112 + VITAMINS.indexOf(i);
const vit = saved(VI).map((x) => ({ ...x, i: here(x.i) })), list = [...saved(read('mineral').sheets.Ingredientes).filter((x) => !vit.some((y) => y.i === x.i)), ...vit];
for (let k = 0; k < SLOTS; k++) { const x = list[k] ?? { i: 1, cost: 0, min: 0, max: 0 }; for (const [c, v] of [['B', x.i], ['C', x.cost], ['D', x.min], ['E', x.max], ['F', 1]]) I[c + (5 + k)] = [v]; }

M.sheets['Ficha de Mistura'] = { D5: M.sheets['Ficha de Mistura'].D5 }; // the site makes its own mixing sheet
const title = 'PPFR/SUPLEMENTO MINERAL E VITAMÍNICO'; for (const S of [I, F, M.sheets['Gráficos'], N]) for (const a of ['A1', 'B1', 'B42']) if (/^PPFR\//.test(value(S, a) ?? '')) S[a] = [title];
const p = new SuplementoCompleto(M, null); p.useRequirement('aL', 50); // the levels to begin with in "own": the first table at 0.5% of the feed
N.B2 = ['Frangos de corte']; N.B4 = ['Pré-inicial'];
for (let r = 8; r <= 39; r++) N['C' + r] = [+p.num('Nutrientes', 'C' + r).toFixed(6)];
for (const S of Object.values(M.sheets)) for (const a of Object.keys(S)) S[a] = [S[a][0]]; // no saved results: the site works them all out
const wb = new Book(M); for (const [s, S] of Object.entries(M.sheets)) for (const [a, [f]] of Object.entries(S)) if (typeof f === 'string' && f[0] === '=' && !/NOW/.test(f)) wb.get(s, a);
fs.writeFileSync(url('minvit'), JSON.stringify(M));
console.log(`minvit.json: ${list.length} ingredients to begin with, library to index ${111 + VITAMINS.length}`);
