// Writes the BR-CORTE 2023 tables into engine/corte.json, beside the workbook's own (run again after any change here):
//   node tools/br-corte-2023.mjs
// Source: Valadares Filho et al. (2023), Exigências Nutricionais de Zebuínos Puros e Cruzados, BR-CORTE, 4th ed., chapters 1, 2, 8 to 12
// and 17, and its spreadsheet (Benedeti et al., 2023, doi 10.5281/zenodo.8229833, CC BY 4.0).
// The equations go in a sheet of their own (BRCorte2023, one column per table) and each table is a pair of columns in Nutrientes
// (EA:EB onwards), cloned from the workbook's table for the same animal: what BR-CORTE does not give (NDF, ADF, fat, iodine,
// urea, the maxima of phosphorus, iron and cobalt) stays as in the workbook. Table 10.13 gives the other maxima: only potassium and copper differ.
import { readFileSync, writeFileSync } from 'fs';
import { Book, colNum, colStr } from '../engine/xl.js';

const file = new URL('../engine/corte.json', import.meta.url), json = JSON.parse(readFileSync(file)), N = json.sheets.Nutrientes;
const PC = 'Nutrientes!$C$2', G = 'Nutrientes!$C$5', SL = 'Nutrientes!$E$4', TG = 'Nutrientes!$AX$184', ECC = 'Nutrientes!$AX$185', BEZ = 'Nutrientes!$AX$186';
const DM = 'Formular!$J$8', TDN = 'Formular!$J$9', CP = '(Formular!$J$10/1000)', NAME = 'BRCorte2023';
const ROWS = ['PL', 'CMSleite', 'CMSsol', 'CMS', 'PCJ', 'PCVZ', 'PCVZeq', 'GPCVZ', 'ELg', 'kg', 'EMg', 'ELm', 'km', 'EMm', 'EMl', 'ELgest', 'EMgest', 'EMt', 'ED', 'NDT', 'PMm', 'PLg', 'k', 'PMg', 'PMl', 'PLgest', 'PMgest', 'PMt', 'PBleite', 'NDTleite', 'PBmic', 'PDR', 'PNDR', 'PB', 'Ca', 'P', 'Mg', 'Na', 'K', 'S', 'Cu', 'Co', 'Fe', 'Mn', 'Se', 'Zn', 'I'];
const rowOf = Object.fromEntries(ROWS.map((r, i) => [r, 5 + i]));
const UNIT = { PL: 'kg/dia', k: '%', kg: '', km: '' };

// The minerals: net maintenance per kg of body weight + net gain + milk, over the retention coefficient (chapters 10 and 12).
const KEEP = { Ca: [11.7, 0.568, 1.1], P: [13.5, 0.678, 0.77], Mg: [5.9, 0.355, 0.07], Na: [6.3, 0.371, 0.2], K: [23.5, 0.484, 0.7], S: [10.4, 0.773, 0.3], Cu: [95.6, 0.735, 1.99], Co: [13.5, 0.868, 0.23], Fe: [2942, 0.734, 29.9], Mn: [184.9, 0.439, 1.41], Se: [3.72, 0.487, 0], Zn: [334.4, 0.668, 35.4] };
const ALL = { S: [0.03, 0.89], Cu: [1.25, 0.33], Co: [0.045, -0.023], Fe: [10.4, 0.24], Mn: [0.07, 0.8], Se: [1.07, -0.07], Zn: [1.16, 0.86] };
const GAIN = { // [a, b, no gain requirement from this empty body weight on]
  zebu: { ...ALL, Ca: [147, -0.5, 462], P: [38.6, -0.36, 445], Mg: [0.3466, 0.0113], Na: [5.594, -0.2998], K: [0.9463, 0.1216] },
  cross: { ...ALL, Ca: [66, -0.32, 453], P: [25.4, -0.25, 479], Mg: [1.0597, -0.2386], Na: [1.977, -0.058], K: [0.3418, 0.32] },
  cow: { ...ALL, Ca: [147, -0.5, 462], P: [54.4, -0.4484], Mg: [1.4, -0.3227], Na: [1.4, -0.0575], K: [3.1, -0.2142] },
  calf: { ...ALL, Ca: [54.8, -0.3981], P: [8.6, -0.0371], Mg: [0.4, -0.0173], Na: [1.2, -0.0209], K: [1.5, -0.0636] },
};
const minerals = (kind, { milk = false, keep = '' } = {}) => Object.fromEntries(Object.entries(KEEP).map(([m, [a, ret, lac]]) => {
  const [g, e, top] = GAIN[kind][m], gain = `{GPCVZ}*${g}*{PCVZ}^${e}`;
  return [m, `=(${a}*${PC}/1000${keep}+${top ? `IF({PCVZ}<${top},${gain},0)` : gain}${milk && lac ? `+${lac}*{PL}` : ''})/${ret}`];
}));
const digestible = (dm) => `=(({EMt}/${dm}+0.3032)/0.9455)*${dm}`; // chapter 8
const protein = (a = 304.9, b = 90.8) => ({ PBmic: `=-53.07+${a}*${CP}+${b}*${TDN}-3.13*${TDN}^2`, PDR: '={PBmic}', PNDR: '=({PMt}-0.64*{PBmic})/0.8', PB: '={PDR}+{PNDR}' });

const SEX = { I: { zebu: [0.8126, 1.0134, 517], beef: [0.7248, 1.0314, 560], dairy: [0.7248, 1.0314, 616] }, C: { zebu: [0.6241, 1.0608, 433], beef: [0.6586, 1.0499, 482], dairy: [0.6586, 1.0499, 532] }, F: { zebu: [0.611, 1.0667, 402], beef: [0.6314, 1.0602, 417], dairy: [0.6314, 1.0602, 493] } };
const INTAKE = { zebu: [-2.1948, 0.08338, 3.9328, 0.903], beef: [-0.6273, 0.06453, 3.871, 0.614], dairy: [-2.8836, 0.08435, 4.5145, 0.9631] };
function growing(breed, sex, pasture = false) {
  const [a, b, mature] = SEX[sex][breed], [i0, i1, i2, i3] = INTAKE[breed];
  return {
    CMS: `=${i0}+${i1}*${PC}^0.75+${i2}*${G}-${i3}*${G}^2`,
    PCJ: breed === 'dairy' ? `=0.9247*${PC}^1.0085` : `=0.8915*${PC}^1.0151`,
    PCVZ: pasture ? '=0.8507*{PCJ}^1.0002' : `=${a}*{PCJ}^${b}`, PCVZeq: `={PCVZ}/${mature}*517`, GPCVZ: `=0.963*${G}^1.0151`,
    ELg: pasture ? '=0.052*{PCVZeq}^0.75*{GPCVZ}^1.062' : '=0.061*{PCVZeq}^0.75*{GPCVZ}^1.035',
    kg: '=0.327/(0.539+1.14*({ELg}/{GPCVZ})^-1.137)', EMg: '={ELg}/{kg}', ELm: '=0.075*{PCVZ}^0.75',
    km: `=(0.513+0.173*{kg}+${{ zebu: 0.1, beef: 0.073, dairy: 0.01 }[breed]}*{GPCVZ})${pasture ? '*0.92' : ''}`, EMm: '={ELm}/{km}', EMt: '={EMm}+{EMg}',
    ED: digestible(DM), NDT: '={ED}/4.4',
    PMm: `=${pasture ? 3.9 : 3.6}*{PCJ}^0.75`, PLg: '=176.01*{GPCVZ}-0.381*{PCVZeq}^0.75*{GPCVZ}^1.035', k: '=IF({PCJ}>340,47.4,84.665-0.1179*{PCVZeq})', PMg: '={PLg}/({k}/100)', PMt: '={PMm}+{PMg}',
    ...protein(), ...minerals(breed === 'zebu' ? 'zebu' : 'cross'),
  };
}
const MILK_YIELD = { multi: `=7.996-0.101*${SL}-7.996*EXP(-1.447*${SL})`, primi: `=6.431-0.072*${SL}-6.431*EXP(-2.188*${SL})` };
const lactating = (kind) => ({ // chapter 12
  PL: MILK_YIELD[kind], CMS: `=(6.535-7.558*EXP(-0.578*${SL})+0.323*${SL}+1.66*{PL})*${PC}/1000`,
  PCJ: `=0.8915*${PC}^1.0151`, PCVZ: '=0.8507*{PCJ}^1.0002', GPCVZ: `=0.963*${G}^1.0151`,
  ELg: '={GPCVZ}*1.0076*{PCVZ}^0.2389', kg: 0.44, EMg: '={ELg}/{kg}', ELm: '=0.0978*{PCVZ}^0.75', EMm: '=0.135*{PCVZ}^0.75', EMl: '=0.82*{PL}/0.72', EMt: '={EMm}+{EMg}+{EMl}',
  ED: digestible('{CMS}'), NDT: '={ED}/4.4',
  PMm: '=3.9*{PCJ}^0.75', PLg: '={GPCVZ}*376.4*{PCVZ}^-0.1839', k: 47.4, PMg: '={PLg}/({k}/100)', PMl: '=50.5*{PL}', PMt: '={PMm}+{PMg}+{PMl}',
  ...protein(304.89, 90.79), ...minerals('cow', { milk: true }),
});
const calf = { // chapter 12; the milk is the dam's yield (multiparous cow) in the week of lactation, as in the workbook
  PL: MILK_YIELD.multi, CMSleite: '={PL}*0.139', CMSsol: `=0.353-0.532*{CMSleite}+0.01065*${PC}+0.3497*${G}`, CMS: '={CMSleite}+{CMSsol}',
  PCJ: `=${PC}`, PCVZ: '=0.962*{PCJ}', GPCVZ: `=0.958*${G}`, ELg: '=0.0932*{PCVZ}^0.75*{GPCVZ}^0.9157', kg: '=(0.69*{CMSleite}+0.57*{CMSsol})/{CMS}', EMg: '={ELg}/{kg}',
  EMm: '=0.1186*{PCVZ}^0.75', EMt: '={EMm}+{EMg}', ED: '={EMt}/0.96', NDT: '={ED}/4.4',
  PMm: '=3.9*{PCJ}^0.75', PLg: '={GPCVZ}*139.7*{PCVZ}^0.0351', k: '=84.665-0.1179*{PCVZ}', PMg: '={PLg}/({k}/100)', PMt: '={PMm}+{PMg}',
  PBleite: '={PL}*0.0356', NDTleite: '={PL}*0.18',
  ...protein(), PBmic: `=IF({PCJ}<150,120*({NDT}-{NDTleite}),-53.07+304.9*(${CP}-{PBleite})+90.8*(${TDN}-{NDTleite})-3.13*(${TDN}-{NDTleite})^2)`, ...minerals('calf'),
};
const cow = (pregnant) => { // chapter 11, which gives no intake for the open cow: the workbook's own (BB188) stays
  const open = 'Nutrientes!$BB$188';
  return {
    CMS: pregnant ? `=${open}-IF(${TG}>135,{PCJ}*0.00002*(${TG}-135),0)` : `=${open}`, PCJ: `=0.8084*${PC}^1.0303`, PCVZ: '=0.8424*{PCJ}^1.0122', GPCVZ: `=0.963*${G}^1.0151`,
    ELg: `=3.82*{GPCVZ}^1.07*${ECC}^0.35`, kg: 0.53, EMg: '={ELg}/{kg}', ELm: '=0.0859*{PCVZ}^0.75', EMm: '=0.13*{PCVZ}^0.75',
    ...(pregnant ? { ELgest: `=${BEZ}*0.000000793*${TG}^3.017/1000`, EMgest: '={ELgest}/0.12' } : {}), EMt: `={EMm}+{EMg}${pregnant ? '+{EMgest}' : ''}`, ED: '={EMt}/0.82', NDT: '={ED}/4.4',
    PMm: '=3.9*{PCJ}^0.75', PLg: '=307*{GPCVZ}-34*{ELg}', k: 47.4, PMg: '={PLg}/({k}/100)',
    ...(pregnant ? { PLgest: `=${BEZ}*0.0000001773*${TG}^2.945`, PMgest: '={PLgest}/({k}/100)' } : {}), PMt: `={PMm}+{PMg}${pregnant ? '+{PMgest}' : ''}`,
    ...protein(), ...minerals('cow', { keep: pregnant ? `*IF(${TG}>135,1.2,1)` : '' }),
  };
};
// [the workbook's table for the same animal, the 2023 equations, the title, the body weight it opens with]
const TABLES = [
  ...['zebu', 'pasture', 'beef', 'dairy'].flatMap((b, i) => ['I', 'C', 'F'].map((s, j) => [[['H', 'J', 'L'], ['N', 'P', 'R'], ['T', 'V', 'X'], ['AJ', 'AL', 'AN']][i][j], growing(b === 'pasture' ? 'zebu' : b, s, b === 'pasture')])),
  ['AB', lactating('primi'), 'Vacas Nelores em Lactação - primíparas'], ['AB', lactating('multi'), 'Vacas Nelores em Lactação - multíparas'], ['Z', calf],
  ['AF', cow(true)], ['AH', cow(false), '="Vacas de corte vazias           ECC = "&$AE$5'],
];
const MAX = { 17: 20, 19: 40 }; // potassium, g, and copper, mg, per kg of dry matter (the workbook has 30 and 100)
const MIN = { 8: 'NDT', 9: 'PB', 10: 'Ca', 11: 'P', 12: 'PDR', 15: 'Mg', 16: 'Na', 17: 'K', 18: 'S', 19: 'Cu', 20: 'Zn', 21: 'Fe', 22: 'Mn', 24: 'Co', 25: 'Se' };

const MINE = (a) => { const c = colNum(a.replace(/\d+/, '')); return c >= colNum('EA') && c < colNum('FI'); }; // from FI on: tools/nasem-corte-2016.mjs
for (const a in N) if (MINE(a)) delete N[a]; // what an earlier run wrote (the workbook's sheet ends at DY)
const S = (json.sheets[NAME] = { A1: ['BR-CORTE 2023: Valadares Filho et al. (2023), Exigências Nutricionais de Zebuínos Puros e Cruzados, 4. ed.', null], A2: ['Benedeti et al. (2023), planilha BR-CORTE 2023, doi 10.5281/zenodo.8229833, CC BY 4.0', null] });
for (const r of ROWS) { S['A' + rowOf[r]] = [r, null]; if (UNIT[r]) S['B' + rowOf[r]] = [UNIT[r], null]; }
TABLES.forEach(([from, eq, title], t) => {
  const c = colStr(3 + t), lo = colStr(colNum('EA') + 2 * t), hi = colStr(colNum(lo) + 1), old = [from, colStr(colNum(from) + 1)];
  const cell = (r) => `${NAME}!$${c}$${rowOf[r]}`, week = eq.PL ? '=$E$4' : null;
  S[c + '4'] = [`Nutrientes!${lo}`, null];
  for (const [r, f] of Object.entries(eq)) S[c + rowOf[r]] = [typeof f === 'string' ? f.replace(/\{(\w+)\}/g, (_, k) => { if (eq[k] === undefined) throw new Error(`${lo}: ${k}`); return `$${c}$${rowOf[k]}`; }) : f, null];
  for (let r = 2; r <= 46; r++) [lo, hi].forEach((to, i) => { const x = N[old[i] + r]; if (x) N[to + r] = [x[0], null]; });
  if (title) N[lo + '3'] = [title, null];
  if (week) N[lo + '4'] = [week, null];
  N[hi + '7'] = [`=${cell('CMS')}`, null];
  for (const [r, k] of Object.entries(MIN)) N[lo + r] = [`=${cell(k)}`, null];
  for (const [r, v] of Object.entries(MAX)) N[hi + r] = [`=${v}*$D$7`, null];
  N[lo + '23'] = ['=Iodo', null]; // BR-CORTE 2023 has no iodine: the workbook's 0.5 mg/kg of dry matter
  for (const a of [lo, hi]) for (let r = 2; r <= 46; r++) if (/(^|[^$A-Z!])[A-Z]{1,3}\$?\d/.test(String(N[a + r]?.[0]).replace(/"[^"]*"/g, '')) && String(N[a + r][0]).startsWith('=')) throw new Error(`${a}${r}: a relative reference would move when pasted: ${N[a + r][0]}`);
});
const book = new Book(json); // the values for the saved workbook's animal, like those Excel saved in the other cells
for (const [s, cells] of Object.entries(json.sheets)) for (const [a, x] of Object.entries(cells)) if (s === NAME || (s === 'Nutrientes' && MINE(a))) x[1] = typeof x[0] === 'string' && x[0].startsWith('=') ? book.get(s, a) : x[0];
writeFileSync(file, JSON.stringify(json));
console.log(TABLES.length, 'tables:', TABLES.map((_, t) => colStr(colNum('EA') + 2 * t)).join(' '), '| milk yield of the calf table:', `${NAME}!$${colStr(3 + 14)}$${rowOf.PL}`);
