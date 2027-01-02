// The 65 requirement buttons of the workbook's Nutrientes sheet (Macro1..Macro65 copy column G..BS into column C), and before them
// the tables of Rostagno et al., 2024 (columns EA..HJ, written by tools/rostagno-2024.mjs, not in the workbook)
// and of the NRC, 2012 (columns HW..II, written by tools/nrc-suinos-2012.mjs, not in the workbook either).
// Weights, ages and litter data are read from the column headers (Nutrientes rows 2..4); only the grouping is written here.
import { colNum, colStr } from '../engine/xl.js?v=20270101b';

const span = (a, b) => Array.from({ length: colNum(b) - colNum(a) + 1 }, (_, i) => colStr(colNum(a) + i));
const GROW = ['ini', 'cre1', 'cre2', 'ter1', 'ter2'];

const HOT = GROW.slice(1); // the +5 °C tables of 2024 start at the growing phase

export const GROUPS = [
  { id: 'leitoes24', fam: 'leitoes', cols: span('EA', 'EC'), phases: ['pre', 'pre1', 'pre2'] },
  { id: 'mc_ms24', fam: 'mc', cols: span('ED', 'EH'), phases: GROW },
  { id: 'mc_ms_q24', fam: 'mc', cols: span('EI', 'EL'), phases: HOT },
  { id: 'mc_rm24', fam: 'mc', cols: span('EM', 'EQ'), phases: GROW },
  { id: 'f_ms24', fam: 'f', cols: span('ER', 'EV'), phases: GROW },
  { id: 'f_ms_q24', fam: 'f', cols: span('EW', 'EZ'), phases: HOT },
  { id: 'f_rm24', fam: 'f', cols: span('FA', 'FE'), phases: GROW },
  { id: 'mi24', fam: 'mi', cols: span('FF', 'FJ'), phases: GROW },
  { id: 'mi_q24', fam: 'mi', cols: span('FK', 'FN'), phases: HOT },
  { id: 'mx_ms24', fam: 'mx', cols: span('FO', 'FS'), phases: GROW },
  { id: 'mx_ms_q24', fam: 'mx', cols: span('FT', 'FW'), phases: HOT },
  { id: 'mx_rm24', fam: 'mx', cols: span('FX', 'GB'), phases: GROW },
  { id: 'gest_d24', fam: 'gest', cols: span('GC', 'GJ'), daily: true },
  { id: 'gest_p24', fam: 'gest', cols: span('GK', 'GR') },
  { id: 'lac_d24', fam: 'lac', cols: span('GS', 'GX'), daily: true },
  { id: 'lac_p24', fam: 'lac', cols: span('GY', 'HD') },
  { id: 'lac_2524', fam: 'lac', cols: span('HE', 'HJ') },
  { id: 'nrc_l', fam: 'leitoes', cols: span('HW', 'HY') }, // NRC, 2012 (tools/nrc-suinos-2012.mjs)
  { id: 'nrc_c', fam: 'mx', cols: span('HZ', 'IC') },
  { id: 'nrc_g', fam: 'gest', cols: span('ID', 'IG') },
  { id: 'nrc_lac', fam: 'lac', cols: span('IH', 'II') },
  { id: 'leitoes', fam: 'leitoes', cols: span('G', 'I'), phases: ['pre', 'pre1', 'pre2'] },
  { id: 'mc_rm', fam: 'mc', cols: span('J', 'N'), phases: GROW },
  { id: 'mc_rm_q', fam: 'mc', cols: span('O', 'Q') },
  { id: 'mc_ms', fam: 'mc', cols: span('R', 'V'), phases: GROW },
  { id: 'f_rm', fam: 'f', cols: span('W', 'AA'), phases: GROW },
  { id: 'f_rm_q', fam: 'f', cols: span('AB', 'AD') },
  { id: 'f_ms', fam: 'f', cols: span('AE', 'AI'), phases: GROW },
  { id: 'mi', fam: 'mi', cols: span('AJ', 'AN'), phases: GROW },
  { id: 'gest_d', fam: 'gest', cols: span('AO', 'AT'), daily: true },
  { id: 'gest_p', fam: 'gest', cols: span('AU', 'AZ') },
  { id: 'lac_d', fam: 'lac', cols: span('BA', 'BD'), daily: true },
  { id: 'lac_p', fam: 'lac', cols: span('BE', 'BH') },
  { id: 'lac_25', fam: 'lac', cols: span('BI', 'BL') },
  { id: 'calc', fam: null, cols: span('BM', 'BS'), daily: true },
];
export const CALC_FAM = { BM: 'mc', BN: 'mc', BO: 'mi', BP: 'f', BQ: 'f', BR: 'gest', BS: 'lac' };

// Calculator sheets and their form controls (cell, min, max, step), as in the workbook's ctrlProps.
// scale: the control stores value*scale (e.g. birth weight 135 = 1.35 kg).
const growing = (sheet, w, r, d) => ({
  sheet, fields: [
    { id: 'c_weight', cell: w, min: 5, max: 130, step: 1, unit: 'kg' },
    { id: 'c_ract', cell: r, min: 0, max: 20, step: 5, unit: 'ppm' },
    { id: 'c_ractDays', cell: d, options: [[1, 'd21'], [2, 'd28']] },
    { id: 'c_temp', cell: 'B73', min: 14, max: 32, step: 1, unit: '°C' },
    { id: 'c_corr', cell: 'C70', options: [[1, 'no'], [2, 'yes']] },
  ],
});
export const CALCS = {
  BM: growing('Machos Castrados Des. Médio', 'C72', 'C73', 'I22'),
  BN: growing('Machos Castrados  MédioSuperior', 'H23', 'O14', 'I23'),
  BO: growing('Machos Inteiros  ', 'H24', 'O14', 'I24'),
  BP: growing('Fêmeas RegMédio', 'H21', 'O14', 'I22'),
  BQ: growing('Fêmeas MédioSuper', 'H21', 'O14', 'I22'),
  BR: { sheet: 'Fêmeas Gestação', fields: [
    { id: 'c_weight', cell: 'Q21', min: 150, max: 300, step: 1, unit: 'kg' },
    { id: 'c_piglets', cell: 'P21', min: 10, max: 15, step: 1, unit: '' },
    { id: 'c_matGain', cell: 'O21', min: 0, max: 100, step: 1, unit: 'kg' },
    { id: 'c_period', cell: 'J23', options: [[1, 'p085'], [2, 'p86115']] },
    { id: 'c_temp', cell: 'J28', min: 14, max: 26, step: 1, unit: '°C' },
    { id: 'c_corr', cell: 'K25', options: [[1, 'no'], [2, 'yes']] },
  ] },
  BS: { sheet: 'Fêmeas Lactação', fields: [
    { id: 'c_weight', cell: 'P30', min: 150, max: 300, step: 1, unit: 'kg' },
    { id: 'c_lacDays', cell: 'N30', min: 14, max: 28, step: 1, unit: '' },
    { id: 'c_piglets', cell: 'N31', min: 10, max: 15, step: 1, unit: '' },
    { id: 'c_birth', cell: 'L31', min: 50, max: 250, step: 1, scale: 100, unit: 'kg' },
    { id: 'c_wean', cell: 'L32', min: 1, max: 1200, step: 1, scale: 100, unit: 'kg' },
    { id: 'c_loss', cell: 'L30', min: 0, max: 1000, step: 1, scale: 10, unit: 'kg' },
    { id: 'c_temp', cell: 'M41', min: 14, max: 26, step: 1, unit: '°C' },
    { id: 'c_corr', cell: 'N38', options: [[1, 'no'], [2, 'yes']] },
  ] },
};

export const DEFAULT_SET = 'BA'; // the column the saved workbook was formulated with

export function groupOf(col) { return GROUPS.find((g) => g.cols.includes(col)); }
export function familyOf(col) { const g = groupOf(col); return g.fam ?? CALC_FAM[col]; }
export function isDaily(col) { return !!groupOf(col).daily; }
export function isNrc(col) { return groupOf(col).id.startsWith('nrc_'); }
export function is2024(col) { return groupOf(col).id.endsWith('24'); }
// The groups whose table the book prints with available and digestible phosphorus exchanged (corrected in tools/rostagno-2024.mjs).
export function swappedP(col) { return ['leitoes24', 'mc_rm24', 'f_ms24', 'f_rm24', 'mx_ms24', 'mx_rm24'].includes(groupOf(col).id); }

const clean = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const nums = (s) => (clean(s).match(/-?\d+(?:[.,]\d+)?/g) || []);

const formats = {}; // building a number format is slow: one for each language
// One-line label of a set in the chosen language, from the header text in the workbook.
export function setLabel(col, get, t, locale) {
  const g = groupOf(col), i = g.cols.indexOf(col);
  const title = clean(get(col + 2)), w = clean(get(col + 3)), age = clean(get(col + 4));
  const num = (x) => (formats[locale] ??= new Intl.NumberFormat(locale)).format(Number(String(x).replace(',', '.')));
  const kg = (s) => { const n = nums(s); return n.length >= 2 ? `${num(n[0])}–${num(n[1])} kg` : n.length ? `${num(n[0])} kg` : ''; };
  const days = (s) => { const n = nums(s); return n.length >= 2 ? `${n[0]}–${n[1]} ${t.days}` : ''; };
  if (g.id === 'calc') return t.calcNames[col];
  const parity = t.parity[/Parity order (\d\+?)/.exec(title)?.[1]]; // the sows of 2024
  if (g.fam === 'gest') {
    const kind = parity ?? (/Gilts/i.test(title) ? t.gilts : t.sows), p = nums(title.split(/Piglets/i)[1] ?? '')[0];
    return [kind, kg(w), p && t.piglets.replace('{n}', num(p)), days(age)].filter(Boolean).join(' · ');
  }
  if (g.fam === 'lac') {
    const gain = /gain\s+(-?[\d.]+)/i.exec(title)?.[1], loss = /Loss\s+(-?[\d.]+)/i.exec(title)?.[1];
    return [parity, kg(w), gain && t.litterGain.replace('{v}', num(gain)), loss && t.loss.replace('{v}', num(loss))].filter(Boolean).join(' · ');
  }
  return [g.phases && t.ph[g.phases[i]], kg(w), days(age)].filter(Boolean).join(' · ');
}
