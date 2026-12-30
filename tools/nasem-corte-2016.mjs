// Writes the NASEM 2016 beef tables into engine/corte.json, beside the workbook's own and those of BR-CORTE 2023 (run again after any
// change here, or after tools/br-corte-2023.mjs):
//   node tools/nasem-corte-2016.mjs
// Source: National Academies of Sciences, Engineering, and Medicine (2016), Nutrient Requirements of Beef Cattle, 8th revised ed.
// The equations are read from Gadberry (2018), MP391, University of Arkansas, whose tables 4 to 12 are calculated with them, and from the
// package behind those tables (github.com/sgadberry/beefnrc); test part 39 compares the results with the printed rows. Microbial protein:
// the NASEM equation as printed by Galyean and Tedeschi (2024), Animals 14, 2903, table 1. Trace minerals, Mg, K, Na and S: MP391, table 1.
// One difference from MP391: there the efficiency of metabolizable protein for gain is that of the lightest animal of each block for the
// whole block (max() over the vector); here it is the animal's own.
// As in BRCorte2023, the equations have a sheet of their own (NASEM2016, one column per table) and each table is a pair of columns in
// Nutrientes (FI:FJ onwards), cloned from the workbook's table for the same animal: NDF, ADF, fat, urea and the maxima not listed below stay.
import { readFileSync, writeFileSync } from 'fs';
import { Book, colNum, colStr } from '../engine/xl.js';

const file = new URL('../engine/corte.json', import.meta.url), json = JSON.parse(readFileSync(file)), N = json.sheets.Nutrientes;
const PC = 'Nutrientes!$C$2', G = 'Nutrientes!$C$5', WEEK = 'Nutrientes!$E$4', TG = 'Nutrientes!$AX$184', ECC = 'Nutrientes!$AX$185', BEZ = 'Nutrientes!$AX$186', NAME = 'NASEM2016', FIRST = 'FI', STEPS = 18;
// the animal's data that the workbook has no cell for, below each table (its rows 59 to 128 are not copied by useTable)
const IN = { mature: 60, breed: 61, peak: 62 };
const STEP = Array.from({ length: STEPS }, (_, i) => ['EL' + i, 'EG' + i, 'T' + (i + 1)]).flat();
const ROWS = ['PCJ', 'PAJ', 'PCJeq', 'PL', 'ELm', 'ELl', 'ELgest', 'ELt', 'GPJ', 'ER', 'NDTpct', 'ELma', 'ELga', 'CMS', 'NDT', 'PMm', 'PMl', 'PMgest', 'PLg', 'k', 'PMg', 'PMt', 'PB', 'PDR', 'Ca', 'P', 'T0', ...STEP];
const rowOf = Object.fromEntries(ROWS.map((r, i) => [r, 5 + i])), T0 = 40, SPAN = 55; // TDN, % of the dry matter: looked for between 40 and 95

// NEm and NEg of the diet, Mcal/kg of dry matter, at t % of TDN
const me = (t) => `(${t}*0.0361538)`; // 4.409 × 0.82 / 100
const nem = (t) => `=1.37*${me(t)}-0.138*${me(t)}^2+0.0105*${me(t)}^3-1.12`, neg = (t) => `=1.42*${me(t)}-0.174*${me(t)}^2+0.0122*${me(t)}^3-1.65`;
// Dry matter intake at that NEm. Growing cattle: 0.94 because the animals have no growth implant (not allowed in Brazil), and no ionophore.
const intake = { calf: (n) => `({PCJ}^0.75*(0.2435*${n}-0.0466*${n}^2-0.1128)/${n}*0.94)`, year: (n) => `({PCJ}^0.75*(0.2435*${n}-0.0466*${n}^2-0.0869)/${n}*0.94)`, cow: (n) => `({PCJ}^0.75*(0.0384+0.04997*${n}^2)/${n}+0.2*{PL})` };

function animal({ kind, bull = false, lactating = false, pregnant = false, gain = true }) {
  const dmi = intake[kind], inp = (k) => `{in:${k}}`;
  const eq = {
    PCJ: `=0.96*${PC}`, PAJ: `=0.96*${inp('mature')}`, PCJeq: '={PCJ}*478/{PAJ}',
    PL: lactating ? `=${WEEK}*${inp('peak')}/8.5*EXP(1-${WEEK}/8.5)` : 0, // peak at 8.5 weeks
    ELm: `=0.077*{PCJ}^0.75*${inp('breed')}*(0.8+(${ECC}-1)*0.05)${bull ? '*1.15' : ''}${lactating ? '*1.2' : ''}`,
    ELl: lactating ? '={PL}*(0.092*4+0.049*8.3-0.0569)' : 0, // milk with 4% fat and 8.3% solids-not-fat
    ELgest: pregnant ? `=${BEZ}*(0.05855-0.0000996*${TG})*EXP(0.03233*${TG}-0.0000275*${TG}^2)/1000/0.13*0.6` : 0,
    ELt: '={ELm}+{ELl}+{ELgest}',
    GPJ: gain ? `=0.96*${G}` : 0, ER: gain ? '=(0.96*{GPJ}/(12.341*(0.891*{PCJeq})^-0.6837))^(1/0.9116)' : 0,
    NDTpct: `={T${STEPS}}+${SPAN / 2 ** STEPS}`, ELma: nem('{NDTpct}'), ELga: neg('{NDTpct}'), CMS: '=' + dmi('{ELma}'),
    NDT: `=IF({NDTpct}>${T0 + SPAN - 0.01},2,{NDTpct}/100)*{CMS}`, // a gain no diet can give: more TDN than there is dry matter, so that no feed answers it
    PMm: '=3.8*{PCJ}^0.75', PMl: lactating ? '={PL}*38/0.65' : 0, PMgest: pregnant ? `=${BEZ}*(0.001669-0.00000211*${TG})*EXP(0.0278*${TG}-0.0000176*${TG}^2)*6.25/0.65` : 0,
    PLg: gain ? '=268*{GPJ}-29.4*{ER}' : 0, k: '=MAX(0.492,0.834-0.00114*{PCJeq})', PMg: '={PLg}/{k}', PMt: '={PMm}+{PMl}+{PMgest}+{PMg}', PB: '={PMt}/0.67', PDR: '=42.73+0.087*1000*{NDT}',
    Ca: `=(0.0154*{PCJ}+1.23*{PL}+0.071*{PLg}${pregnant ? `+IF(${TG}>190,${BEZ}*13.7/90,0)` : ''})/0.5`, P: `=(0.016*{PCJ}+0.95*{PL}+0.039*{PLg}${pregnant ? `+IF(${TG}>190,${BEZ}*7.6/90,0)` : ''})/0.68`,
    T0,
  };
  // The TDN content whose largest intake just meets maintenance, milk, pregnancy and gain, by halving the interval
  for (let i = 0; i < STEPS; i++) {
    const h = SPAN / 2 ** (i + 1), t = `({T${i}}+${h})`, n = `{EL${i}}`, d = dmi(n);
    eq['EL' + i] = nem(t); eq['EG' + i] = neg(t);
    eq['T' + (i + 1)] = `=IF(${gain ? `(${d}-{ELt}/${n})*{EG${i}}<{ER}` : `${d}*${n}<{ELt}`},{T${i}}+${h},{T${i}})`;
  }
  return eq;
}
// [the workbook's table for the same animal, its equations, the title, weight, adult weight, breed factor, peak milk]
// Adult weights: from the adult empty body weights of BR-CORTE 2023 for zebu cattle (517, 433 and 402 kg), over 0.891 × 0.96.
const TABLES = [
  ['H', animal({ kind: 'calf', bull: true }), 'Até 11 meses - Machos inteiros', 250, 600], ['J', animal({ kind: 'calf' }), 'Até 11 meses - Machos castrados', 250, 505], ['L', animal({ kind: 'calf' }), 'Até 11 meses - Fêmeas', 220, 470],
  ['H', animal({ kind: 'year', bull: true }), 'Acima de 11 meses - Machos inteiros', 400, 600], ['J', animal({ kind: 'year' }), 'Acima de 11 meses - Machos castrados', 380, 505], ['L', animal({ kind: 'year' }), 'Acima de 11 meses - Fêmeas', 320, 470],
  ['AB', animal({ kind: 'cow', lactating: true, gain: false }), 'Vacas em lactação', 450, 450, 8], ['AF', animal({ kind: 'cow', pregnant: true, gain: false }), 'Vacas gestantes', 450, 450], ['AF', animal({ kind: 'cow', pregnant: true }), 'Novilhas gestantes', 380, 470],
];
const growing = (t) => t < 6, lact = (t) => t === 6;
// per kg of dry matter: Mg, K, Na and S, g; Co, Cu, I, Fe, Mn, Se and Zn, mg [growing and finishing, pregnant, lactating], and the maximum
const PER_KG = { 15: [1, 1.2, 2, 4], 17: [6, 6, 7], 16: [0.7, 0.7, 1], 18: [1.5, 1.5, 1.5, 4], 24: [0.15, 0.15, 0.15, 25], 19: [10, 10, 10, 40], 23: [0.5, 0.5, 0.5, 50], 21: [50, 50, 50, 500], 22: [20, 40, 40, 1000], 25: [0.1, 0.1, 0.1, 5], 20: [30, 30, 30, 500] };
const FROM = { 8: 'NDT', 9: 'PB', 10: 'Ca', 11: 'P', 12: 'PDR' };

for (const a in N) if (colNum(a.replace(/\d+/, '')) >= colNum(FIRST)) delete N[a]; // what an earlier run wrote
const S = (json.sheets[NAME] = { A1: ['NASEM (2016), Nutrient Requirements of Beef Cattle, 8th revised ed.: equações', null], A2: ['Conferidas com Gadberry (2018), MP391, University of Arkansas; proteína microbiana: Galyean e Tedeschi (2024), Animals 14, 2903', null] });
for (const r of ROWS) S['A' + rowOf[r]] = [r, null];
TABLES.forEach(([from, eq, title, weight, mature, peak], t) => {
  const c = colStr(3 + t), lo = colStr(colNum(FIRST) + 2 * t), hi = colStr(colNum(lo) + 1), old = [from, colStr(colNum(from) + 1)], cell = (r) => `${NAME}!$${c}$${rowOf[r]}`;
  S[c + '4'] = [`Nutrientes!${lo}`, null];
  for (const r of ROWS) S[c + rowOf[r]] = [typeof eq[r] === 'string' ? eq[r].replace(/\{in:(\w+)\}/g, (_, k) => `Nutrientes!$${lo}$${IN[k]}`).replace(/\{(\w+)\}/g, (_, k) => { if (eq[k] === undefined) throw new Error(`${lo}: ${k}`); return `$${c}$${rowOf[k]}`; }) : eq[r], null];
  for (let r = 2; r <= 46; r++) [lo, hi].forEach((to, i) => { const x = N[old[i] + r]; if (x) N[to + r] = [x[0], null]; });
  N[lo + '2'] = [weight, null]; N[lo + '3'] = [title, null]; N[lo + '4'] = lact(t) ? ['=$E$4', null] : N[lo + '4'] ?? [0, null];
  if (!eq.GPJ) N[lo + '5'] = [0, null]; // cows at constant weight
  N[lo + IN.mature] = [mature, null]; N[lo + IN.breed] = [0.9, null]; if (peak) N[lo + IN.peak] = [peak, null];
  N[hi + '7'] = [`=${cell('CMS')}`, null];
  for (const [r, k] of Object.entries(FROM)) N[lo + r] = [`=${cell(k)}`, null];
  for (const [r, v] of Object.entries(PER_KG)) { N[lo + r] = [`=${v[growing(t) ? 0 : lact(t) ? 2 : 1]}*$D$7`, null]; if (v[3]) N[hi + r] = [`=${v[3]}*$D$7`, null]; }
  for (const a of [lo, hi]) for (let r = 2; r <= 46; r++) if (/(^|[^$A-Z!])[A-Z]{1,3}\$?\d/.test(String(N[a + r]?.[0]).replace(/"[^"]*"/g, '')) && String(N[a + r][0]).startsWith('=')) throw new Error(`${a}${r}: a relative reference would move when pasted: ${N[a + r][0]}`);
});
const book = new Book(json);
for (const [s, cells] of Object.entries(json.sheets)) for (const [a, x] of Object.entries(cells)) if (s === NAME || (s === 'Nutrientes' && colNum(a.replace(/\d+/, '')) >= colNum(FIRST))) x[1] = typeof x[0] === 'string' && x[0].startsWith('=') ? book.get(s, a) : x[0];
writeFileSync(file, JSON.stringify(json));
console.log(TABLES.length, 'tables:', TABLES.map((_, t) => colStr(colNum(FIRST) + 2 * t)).join(' '));
