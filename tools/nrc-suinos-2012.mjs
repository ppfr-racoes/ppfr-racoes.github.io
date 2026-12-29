// Writes the swine tables of the NRC (2012) into engine/book.json, beside the workbook's and those of Rostagno et al. (2024):
//   node tools/nrc-suinos-2012.mjs        (then tools/paginas.mjs, which also writes engine/leve/)
// Source: tests/fixtures/nrc-suinos-2012.json, the figures as printed. One column per category in Nutrientes (HW onwards), with the
// workbook's row layout, and a "macro" for each, so the engine copies them the same way.
// The NRC tables give total amino acids and STTD phosphorus, and the workbook's Solver holds the digestible amino acids and the available
// phosphorus. Nothing is converted: the macro's `cons` adds, for these tables only, the rows of the workbook that the Solver leaves out
// (Formular 13 STTD phosphorus, 47 linoleic acid, 68 magnesium, 96 to 108 total amino acids), and the digestible ones stay without a minimum.
// Left out of the requirement, as the NRC's own notes ask: crude protein (approximate, calculated for corn and soybean meal diets), total and
// ATTD phosphorus (they hold for those diets only). The NRC gives one level of trace minerals, so inorganic and organic sources get the same.
import { readFileSync, writeFileSync } from 'fs';
import { colNum, colStr } from '../engine/xl.js';

const file = new URL('../engine/book.json', import.meta.url), json = JSON.parse(readFileSync(file)), N = json.sheets.Nutrientes;
const { tables } = JSON.parse(readFileSync(new URL('../tests/fixtures/nrc-suinos-2012.json', import.meta.url)));
const FIRST = colNum('HW'), round = (x) => Number(x.toFixed(6));
for (const a in N) if (colNum(a.replace(/\d+/, '')) >= FIRST) delete N[a];
for (const k in json.macros) if (k.startsWith('NRC')) delete json.macros[k];

const ROW = { Ca: 9, dP: 11, K: 13, Na: 14, Cl: 15, LA: 45, Mg: 66, Cu: 67, Fe: 68, Mn: 69, Se: 70, Zn: 71, I: 72,
  A: 77, D3: 78, E: 79, K3: 80, B1: 81, B2: 82, B6: 83, pantothenic: 85, nicotinic: 86, folic: 87, biotin: 88,
  tLys: 94, tMet: 95, tMetCys: 96, tThr: 97, tTrp: 98, tArg: 99, tVal: 101, tIle: 102, tLeu: 103, tHis: 104, tPhe: 105, tPheTyr: 106 };
const CONS = [['I13', '<=', 'J13'], ['I47', '<=', 'J47'], ['I68', '<=', 'J68'], ['I96:I108', '<=', 'J96:J108']];

let c = FIRST;
for (const t of tables) for (let i = 0; i < t.n; i++, c++) {
  const col = colStr(c), put = (r, v) => { N[col + r] = [v]; }, lac = t.day && !t.day[i];
  put(2, `Nutrient Requirements of ${!t.day ? 'Growing Pigs, Mixed Sex' : lac ? `Lactating Sows Parity order ${t.parity[i]}`
    : t.parity[i] === '1' ? `Gestating Gilts, first parity, Piglets ${t.litter[i]}` : `Gestating Sows Parity order ${t.parity[i]} Piglets ${t.litter[i]}`} (NRC, 2012)`);
  put(3, t.range ? `${t.range[i].replace('-', ' a ')} kg` : `${t.kg[i]} kg`);
  put(4, t.day?.[i] ? `Gestation period ${t.day[i].replace('-', ' - ')}` : lac ? 'Lactating Sows' : '');
  put(5, 'Minimum');
  put(6, 100);
  put(7, t.ME[i] / 10);
  for (const k in ROW) put(ROW[k], t[k][i]);
  put(59, t.NE[i] / 10);
  put(84, round(t.B12_mcg[i] / 1000)); // mg/kg
  put(89, round(t.choline_g[i] * 1000)); // mg/kg
  json.macros['NRC ' + col] = { col, rows: [[2, 166]], cons: CONS };
}
writeFileSync(file, JSON.stringify(json));
console.log(`${c - FIRST} tables, Nutrientes ${colStr(FIRST)} to ${colStr(c - 1)}`);
