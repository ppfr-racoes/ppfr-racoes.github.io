// Writes the swine tables of Rostagno et al. (2024) into engine/book.json, beside the workbook's own (run again after any change here):
//   node tools/rostagno-2024.mjs
// Source: Brazilian Tables for Poultry and Swine, 5th ed., tables 5.32 to 5.43, 6.07, 6.08, 6.14 to 6.16, 7.05 to 7.07, kept as printed
// in tests/fixtures/rostagno-2024.json. One column per phase in Nutrientes (EA onwards), with the row layout of the workbook's 2017
// columns, and a "macro" for each, so the engine copies them the same way. Trace minerals: a block to the right, as in DI69:DP80.
import { readFileSync, writeFileSync } from 'fs';
import { Book, colNum, colStr } from '../engine/xl.js';

const file = new URL('../engine/book.json', import.meta.url), json = JSON.parse(readFileSync(file)), N = json.sheets.Nutrientes;
const { tables, minerals } = JSON.parse(readFileSync(new URL('../tests/fixtures/rostagno-2024.json', import.meta.url)));
const FIRST = colNum('EA'), MIN0 = colNum('HM'); // tables from EA, trace minerals from HM
const END = colNum('HV'); // from HW on, the NRC's (tools/nrc-suinos-2012.mjs)
for (const a in N) { const k = colNum(a.replace(/\d+/, '')); if (k >= FIRST && k <= END) delete N[a]; }
for (const k in json.macros) if (k.startsWith('2024')) delete json.macros[k];

// Misprints of the book, the same in the Portuguese and English editions.
// 1. In six tables the rows of available and digestible phosphorus are exchanged: the g/day of the same tables and
//    calcium / available phosphorus = 2.03, as in the others, show which is which. The feed is formulated on the available one.
export const SWAPPED = ['5.32', '5.35', '5.36', '5.38', '5.41', '5.43'];
const round = (x, d = 3) => Number(x.toFixed(d));
for (const t of tables) {
  if (SWAPPED.includes(t.table)) [t.aP, t.dP] = [t.dP, t.aP];
  // 2. 5.40 has the mean weights, ages and gains of 5.39 but weight ranges that do not hold them.
  if (t.table === '5.40') t.range = tables.find((x) => x.table === '5.39').range.slice(1);
  // 3. Gestation in g/day: Phe + Tyr 19.28 (parity 3 on, days 86-115) and crude protein 429.0 (parity 1, days 86-115)
  //    against 0.775 % and 16.43 % of the intake in table 6.08. Phe + Tyr is 112 % of lysine (table 6.04).
  if (t.table === '6.07') { if (t.order[3] === '3+') t.PheTyr[3] = round(1.12 * t.Lys[3], 2); else t.CP[3] = round(0.1643 * t.intake[3], 1); }
  // 4. Total methionine and total methionine + cysteine are exchanged in 5.37 (32 and 59 % of total lysine, table 5.30).
  if (t.table === '5.37') [t.tMet, t.tMetCys] = [t.tMetCys, t.tMet];
}

const ROW = { CP: 8, Ca: 9, aP: 10, dP: 11, K: 13, Na: 14, Cl: 15, dCP: 16, Lys: 17, Met: 18, MetCys: 19, Thr: 20, Trp: 21, Arg: 22, Val: 24, Ile: 25, Leu: 26, His: 27, Phe: 28, PheTyr: 29, dNe: 41, LA: 45,
  tLys: 94, tMet: 95, tMetCys: 96, tThr: 97, tTrp: 98, tArg: 99, tVal: 101, tIle: 102, tLeu: 103, tHis: 104, tPhe: 105, tPheTyr: 106 };
const TITLE = {
  leitoes24: 'High Genetic Potential Piglets - Barrows, Gilts and Entire Males, Pre-Starter Phase',
  mc_ms24: 'High Performance Barrows', mc_ms_q24: 'High Performance Barrows Reared at +5°C above Thermoneutrality', mc_rm24: 'Standard Performance Barrows',
  f_ms24: 'High Performance Gilts', f_ms_q24: 'High Performance Gilts Reared at +5°C above Thermoneutrality', f_rm24: 'Standard Performance Gilts',
  mi24: 'Entire Males and Immuno-Castrated Males', mi_q24: 'Entire Males and Immuno-Castrated Males Reared at +5°C above Thermoneutrality',
  mx_ms24: 'High Performance Mixed-Sex Pigs', mx_ms_q24: 'High Performance Mixed-Sex Pigs Reared at +5°C above Thermoneutrality', mx_rm24: 'Standard Performance Mixed-Sex Pigs',
  gest_d24: 'Gestating Swine Breeders (kcal/day or g/day)', gest_p24: 'Gestating Swine Breeders (% of the diet)',
  lac_d24: 'Lactating Swine Breeders (kcal/day or g/day)', lac_p24: 'Lactating Swine Breeders (% of the diet)', lac_2524: 'Lactating Swine Breeders Reared at 25°C Average temperature (% of the diet)',
};

// trace minerals, mg/kg of feed: rows 69..73 inorganic and 76..80 organic, one column per phase
const METALS = ['Cu', 'Fe', 'Mn', 'Se', 'Zn'], mineralCol = (phase) => colStr(MIN0 + 1 + minerals.phases.indexOf(phase));
N[colStr(MIN0) + 67] = ['Trace minerals, mg/kg of feed (Rostagno et al., 2024)'];
minerals.phases.forEach((ph, i) => { N[mineralCol(ph) + 66] = [ph]; METALS.forEach((m, k) => { N[mineralCol(ph) + (69 + k)] = [minerals.inorganic[m][i]]; N[mineralCol(ph) + (76 + k)] = [minerals.organic[m][i]]; }); });

let c = FIRST;
for (const t of tables) for (let i = 0; i < t.n; i++, c++) {
  const col = colStr(c), daily = t.group.endsWith('_d24'), sow = !!t.order, put = (r, v) => { if (v !== null && v !== undefined) N[col + r] = [v]; };
  if (c >= MIN0) throw new Error('the tables reached the trace mineral block');
  const extra = sow ? ` Parity order ${t.order[i]}${t.litter ? ` Litter gain ${t.litter[i]} Weight Loss ${t.loss[i]}` : ''}` : '';
  put(2, `Nutritional Requirements of ${TITLE[t.group]}${extra} (Rostagno et al., 2024, table ${t.table})`);
  put(3, sow ? `${t.kg[i]} kg` : `${t.range[i].replace('-', ' a ')} kg`);
  put(4, t.age ? `${sow ? 'Gestation period' : 'Age'} ${t.age[i].replace('-', ' - ')}` : 'Lactating Swine Breeders');
  put(5, 'Minimum');
  put(6, daily ? t.intake[i] : 100);
  put(7, daily ? t.MEday[i] : t.ME[i] / 10);
  for (const k in ROW) if (t[k]) put(ROW[k], t[k][i]);
  put(12, sow ? round(t.Ca[i] / t.aP[i], 2) : 2.03); // calcium / available phosphorus of the table itself
  put(59, t.NE[i] / 10);
  const phase = sow ? 'breeders' : t.age[i] === '14-21' ? '21-35' : t.age[i], mc = mineralCol(phase); // 14-21 days: pre-starter, not in table 7.06
  METALS.forEach((m, k) => { N[col + (67 + k)] = [`=IF($DG$${69 + k}=1,$${mc}$${69 + k},$${mc}$${76 + k})`]; });
  put(72, minerals.inorganic.I[minerals.phases.indexOf(phase)]);
  Object.values(minerals.vitamins).forEach((v, k) => put(77 + k, v[minerals.phases.indexOf(phase)])); // rows 77..89, vitamin A to choline
  json.macros['2024 ' + col] = { col, rows: [[2, 166]] };
}
const book = new Book(json);
for (const a in N) if (colNum(a.replace(/\d+/, '')) >= FIRST && String(N[a][0]).startsWith('=')) N[a][1] = book.get('Nutrientes', a);
writeFileSync(file, JSON.stringify(json));
console.log(`${c - FIRST} tables, Nutrientes ${colStr(FIRST)} to ${colStr(c - 1)}`);
