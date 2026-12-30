// Writes the NASEM 2021 dairy tables into engine/leite.json, beside the workbook's own (run again after any change here):
//   node tools/nasem-leite-2021.mjs
// Source: tests/fixtures/nasem-leite-2021.json, the book's feeding guidelines for large-breed dairy cattle as reprinted by the Merck
// Veterinary Manual: ten classes, with the dry matter intake and the concentrations in the dry matter. Each class is a pair of columns in
// Nutrientes (DF:DG onwards), in amounts per day (concentration × intake), like the workbook's tables.
// Three things are not in the reprint for each class:
// - TDN: the workbook's energy unit. The book gives net energy for lactation (cows) or metabolizable energy (heifers). NEL / 0.66 = ME (the
//   book's efficiency), ME / 0.86 = DE (the mean of the eight worked cases published with the open implementation of the model, 0.83 to
//   0.90) and DE / 4.409 = TDN (Mcal per kg of TDN);
// - trace minerals: the reprint gives only the range over the classes. Here the book's equations (absorbed requirement over absorption:
//   Cu 0.05, Fe 0.10, Mn 0.0044, Zn 0.20) give the figure of each class, kept inside that range;
// - fat: 3 to 5% of the dry matter, as in the workbook's lactation tables. The maxima are also the workbook's.
import { readFileSync, writeFileSync } from 'fs';
import { Book, colNum, colStr } from '../engine/xl.js';

const file = new URL('../engine/leite.json', import.meta.url), json = JSON.parse(readFileSync(file)), N = json.sheets.Nutrientes, FIRST = 'DF';
const T = JSON.parse(readFileSync(new URL('../tests/fixtures/nasem-leite-2021.json', import.meta.url)));
const TITLES = ['Vacas secas, mais de 30 dias antes do parto', 'Vacas secas, pré-parto', 'Vacas recém-paridas', 'Vacas no início da lactação', 'Vacas no meio da lactação', 'Vacas no fim da lactação', 'Novilhas de 6 meses', 'Novilhas de 12 meses', 'Novilhas de 18 meses', 'Novilhas de 24 meses, pré-parto'];
const LATE = [true, true, false, false, false, false, false, false, false, true], GAIN = 0.85; // last months of pregnancy; the heifers' gain, kg/day, for the trace minerals only
const round = (x) => +x.toPrecision(10);

const trace = (i) => { // mg per kg of dry matter
  const w = T.weight[i], dm = T.intake[i], milk = T.milk[i], g = i > 5 ? GAIN : 0, late = LATE[i], v = {
    Co: 0.2, Se: 0.3, I: (0.216 * w ** 0.528 + 0.1 * milk) / dm, Cu: (0.0145 * w + 2 * g + (late ? 0.0023 * w : 0) + 0.04 * milk) / 0.05 / dm,
    Fe: (34 * g + (late ? 0.025 * w : 0) + milk) / 0.1 / dm, Mn: (0.0026 * w + 0.7 * g + (late ? 0.00042 * w : 0) + 0.03 * milk) / 0.0044 / dm, Zn: (5 * dm + 24 * g + (late ? 0.017 * w : 0) + 4 * milk) / 0.2 / dm };
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, Math.min(T.trace[k][1], Math.max(T.trace[k][0], x))]));
};
for (const a in N) if (colNum(a.replace(/\d+/, '')) >= colNum(FIRST)) delete N[a]; // what an earlier run wrote (the workbook's sheet ends at DE)
TITLES.forEach((title, i) => {
  const lo = colStr(colNum(FIRST) + 2 * i), hi = colStr(colNum(lo) + 1), dm = T.intake[i], from = i > 5 ? ['BG', 'BH'] : ['BA', 'BB'], per = (k, u) => round((T[k][i] / 100) * dm * u), t = trace(i);
  const me = T.ME[i] ?? T.NEL[i] / 0.66, min = {
    7: 0, 8: round((me / 0.86 / 4.409) * dm), 9: per('CP', 1), 10: per('RDP', 1), 11: per('NDF', 1), 12: round(30 * dm), 13: per('Ca', 1000), 14: per('P', 1000), 15: per('Mg', 1000), 16: per('Na', 1000), 17: per('K', 1000), 18: per('S', 1000),
    19: round(t.Cu * dm), 20: round(t.Zn * dm), 21: round(t.Fe * dm), 22: round(t.Mn * dm), 23: round(t.I * dm), 24: round(t.Co * dm), 25: round(t.Se * dm), 26: round(T.A[i] * dm), 27: round(T.D[i] * dm), 28: round(T.E[i] * dm), 30: per('Cl', 1000) };
  N[lo + '2'] = [T.weight[i]]; N[lo + '3'] = [T.milk[i] || title]; N[lo + '4'] = [title]; N[lo + '6'] = ['Mínimo']; N[hi + '6'] = ['Máximo'];
  for (let r = 7; r <= 40; r++) { N[lo + r] = [min[r] ?? 0]; const x = N[from[1] + r]; if (x) N[hi + r] = [x[0]]; }
  N[hi + '7'] = [dm]; N[hi + '12'] = [`=(0.05*${hi}7)*1000`]; N[hi + '31'] = [`=${lo}10*0.3`];
});
const book = new Book(json);
for (const [a, x] of Object.entries(N)) if (colNum(a.replace(/\d+/, '')) >= colNum(FIRST) && typeof x[0] === 'string' && x[0].startsWith('=')) x[1] = book.get('Nutrientes', a);
writeFileSync(file, JSON.stringify(json));
console.log(TITLES.length, 'tables:', TITLES.map((_, i) => colStr(colNum(FIRST) + 2 * i)).join(' '));
for (let i = 0; i < 10; i++) console.log(TITLES[i], 'TDN', ((N[colStr(colNum(FIRST) + 2 * i) + '8'][0] / T.intake[i]) * 100).toFixed(1), JSON.stringify(Object.fromEntries(Object.entries(trace(i)).map(([k, v]) => [k, +v.toFixed(2)]))));
