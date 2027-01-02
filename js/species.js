// The workbooks behind the site: PPFR Suínos (v2.0), PPFR Frango de corte (v3.0, PNL Custo Mínimo, and its maximum-profit
// layer), PPFR Poedeiras e codornas (version 2, August 2024) and, for cattle, PPFR Bovinos de leite and Bovinos de corte; PPFR Dogcat, PPFR Equinos,
// PPFR Peixes, PPFR Coelhos, PPFR Avestruz, PPFR Aves, PPFR Suplemento Mineral and PPFR Suplemento Vitamínico.
// Everything the app does differently per species lives here; the cells named are the workbooks' own.
import { PPFR } from '../engine/ppfr.js?v=20270101c';
import { Frango } from '../engine/frango.js?v=20270101c';
import { Lucro } from '../engine/lucro.js?v=20270101c';
import { STRAINS } from '../engine/cortes.js?v=20270101c';
import { Poedeiras } from '../engine/poedeiras.js?v=20270101c';
import { Leite, nextCol } from '../engine/leite.js?v=20270101c';
import { LeiteLucro, FEEDS, BLANK } from '../engine/leitelucro.js?v=20270101c';
import { feedName, BANNED } from './names-leite.js?v=20270101c';
import { Corte, MILK, CALF23 } from '../engine/corte.js?v=20270101c';
import * as BEEF from './names-corte.js?v=20270101c';
import { Pet, Gato, BLANK as PET_BLANK } from '../engine/pet.js?v=20270101c';
import * as PET from './names-pet.js?v=20270101c';
import { Equinos, split, BLANK as EQ_BLANK } from '../engine/equinos.js?v=20270101c';
import * as HORSE from './names-equinos.js?v=20270101c';
import { Peixes, Coelhos, Avestruz, Exoticas, Suplemento, SuplementoCompleto } from '../engine/peixes.js?v=20270101c';
import * as FISH from './names-peixes.js?v=20270101c';
import * as RABBIT from './names-coelhos.js?v=20270101c';
import * as BIRD from './names-aves.js?v=20270101c';
import * as SUPP from './names-suplementos.js?v=20270101c';
import { colNum, colStr } from '../engine/xl.js?v=20270101c';
import { RISK, RISK_CV, okRisk } from './zscore.js?v=20270101c';
import * as SW from './sets.js?v=20270101c';
import { EXAMPLE_PRICES, MILK_PRICE } from './precos.js?v=20270101c';
import * as SHEET_SW from './sheet.js?v=20270101c';
import * as SHEET_FR from './sheet-frango.js?v=20270101c';
import * as SHEET_PO from './sheet-poedeiras.js?v=20270101c';

export const served = (f) => f.replace('engine/', 'engine/leve/'); // the workbook the site downloads: without the values Excel saved (tools/planilhas.mjs)
const trim = (v) => String(v ?? '').trim();
const num = (v) => (typeof v === 'number' ? v : Number(v) || 0);
const span = (a, b) => Array.from({ length: colNum(b) - colNum(a) + 1 }, (_, i) => colStr(colNum(a) + i));
const okNum = (v, lo = 0, hi = Infinity) => typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi;
const okCalc = (calc, c) => calc.fields.every((f) => (f.options ? f.options.some(([v]) => v === c?.[f.id]) : okNum(c?.[f.id], f.min, f.max)));

// ---------- swine ----------
const SW_MINERALS = ['DG69', 'DG70', 'DG71', 'DG72', 'DG73']; // Nutrientes: Cu, Fe, Mn, Se, Zn (1 inorganic, 2 organic)
const suinos = {
  id: 'suinos', Engine: PPFR, book: 'engine/book.json', sheet: SHEET_SW,
  store: 'ppfr-suinos-v1', saved: 'ppfr-suinos-saved',
  GROUPS: SW.GROUPS, CALCS: SW.CALCS, DEFAULT_SET: SW.DEFAULT_SET,
  groupOf: SW.groupOf, familyOf: SW.familyOf, isDaily: SW.isDaily, setLabel: SW.setLabel,
  famTag: { leitoes: 'orange', mc: 'blue', f: 'pink', mi: 'green', mx: 'orange', gest: 'purple', lac: 'yellow' },
  source: (get, col) => (SW.isNrc(col) ? 'NRC, 2012' : SW.is2024(col) ? 'Rostagno et al., 2024' : 'Rostagno et al., 2017'),
  notInExcel: (col) => SW.is2024(col) || SW.isNrc(col), setNote: (col, L) => (SW.isNrc(col) ? L.noteNrc : SW.swappedP(col) ? L.noteP24 : ''),
  unit: 'g', defMax: 10000, priceScale: 1000, // amounts in g (per 100 g or per day); LP cost per g
  lib: () => Array.from({ length: 300 }, (_, i) => i + 2), // dropdown index 2..301 = library rows 49..348
  ingName(get, index, lang) {
    const r = 47 + index, pt = trim(get('Ingredientes', 'B' + r));
    if (lang === 'pt') return pt;
    return trim(get('Ingredientes', (lang === 'en' ? 'G' : 'C') + (r + 743))) || pt;
  },
  libMax: (get, index) => get('Ingredientes', 'E' + (47 + index)) ?? 10000,
  // What users may add (js/mine.js): the empty library rows 349..748 (Ingredientes B unlocked) and the spare
  // nutrients Nutrientes 162..166 = Formular 164..168, with a minimum and a maximum in the Solver (I163:I168, J164:J168).
  rowOf: (index) => 47 + index, free: [302, 701], activity: { col: 'BY', rows: [78, 77], p: ['BX', 'K'], pasted: { H: 'FY' } }, nutSlots: [164, 165, 166, 167, 168], nutMax: true,
  nutName(get, fr, lang) { // the workbook's translation table sits 1719 rows below Nutrientes
    const pt = trim(get('Formular', 'H' + fr));
    if (lang === 'pt') return pt;
    return trim(get('Nutrientes', (lang === 'en' ? 'E' : 'D') + (fr - 2 + 1719))) || pt;
  },
  total: (get) => num(get('Formular', 'J8')), // intake: the sum of the amounts
  nutRows: [8, 168], perKgFeed: true, skipCost: [8],
  // Gráficos: P = Q / R * 100, Formular row = Gráficos row + 4; row 4 is intake against its maximum.
  chartRows: [[4, 13], [14, 27], [28, 39], [40, 57], [58, 74], [75, 87], [88, 116], [117, 140], [141, 164]], chartOff: 4, chartMaxRow: 4,
  minerals: SW_MINERALS,
  defaults(get) {
    return {
      energy: get('Ingredientes', 'FY1') === 1 ? 'suinos' : 'porcas',
      minerals: SW_MINERALS.map((a) => get('Nutrientes', a)),
      maxIntake: get('Nutrientes', 'DD2'),
    };
  },
  configure(p, st) { // the app's choices written into a fresh copy of the workbook, the way its buttons and controls do
    p.useRequirementColumn(st.set);
    const calc = SW.CALCS[st.set];
    if (calc) for (const f of calc.fields) p.set(calc.sheet, f.cell, st.calc[st.set][f.id]);
    p.useEnergy(st.energy);
    st.minerals.forEach((v, i) => p.set('Nutrientes', SW_MINERALS[i], v));
    if (SW.isDaily(st.set)) p.set('Nutrientes', 'DD2', st.maxIntake);
    p.useIngredients(st.ingredients);
  },
  encode: (st) => ({ e: st.energy === 'suinos' ? 1 : 2, ...(SW.isDaily(st.set) ? { x: st.maxIntake } : {}) }),
  decode(d) { // the settings part of a share link; false if damaged
    if (![1, 2].includes(d.e)) return false;
    const st = { energy: d.e === 1 ? 'suinos' : 'porcas' };
    if (SW.isDaily(d.s)) { if (!okNum(d.x, 200, 20000)) return false; st.maxIntake = d.x; }
    return st;
  },
};

// ---------- the three ways of formulating (js/zscore.js) ----------
const withRisk = (st) => (okRisk(st.risk) ? st : { ...st, risk: { ...RISK } }); // what was kept before they existed is the conventional one
const riskLink = (st) => (st.risk && st.risk.mode !== 'none' ? { r: [st.risk.mode, st.risk.p, ...(st.risk.cv == null ? [] : [st.risk.cv])] } : {});
const linkRisk = (d) => { const risk = d.r == null ? { ...RISK } : { mode: d.r?.[0], p: d.r?.[1], ...(d.r?.[2] === undefined ? {} : { cv: d.r[2] }) }; return okRisk(risk) && risk; }; // false if damaged
// ---------- broilers ----------
const FR_MINERALS = ['CI61', 'CI62', 'CI63', 'CI64', 'CI65']; // Nutrientes: Cu, Fe, Mn, Se, Zn (1 inorganic, 2 organic)
const FR_PROB = ['J563', 'R563', 'Z563']; // Ingredientes: probability of success of the Z-score corn, soybean meal, corn gluten
const FR_GROUPS = [
  { id: 'm_hi', fam: 'm', cols: span('G', 'L') }, { id: 'm_hi26', fam: 'm', cols: span('M', 'P') }, { id: 'm_st', fam: 'm', cols: span('Q', 'V') },
  { id: 'f_hi', fam: 'f', cols: span('W', 'AB') }, { id: 'f_hi26', fam: 'f', cols: span('AC', 'AF') }, { id: 'f_st', fam: 'f', cols: span('AG', 'AL') },
  { id: 'a_hi', fam: 'a', cols: span('AM', 'AR') }, { id: 'a_hi26', fam: 'a', cols: span('AS', 'AV') }, { id: 'a_st', fam: 'a', cols: span('AW', 'BB') },
  { id: 'calc', fam: null, cols: span('BC', 'BF') }, // Macro49..52: columns fed by the 1-56 day calculator sheets
  { id: 'nrc', fam: 'nrc', cols: span('BG', 'BK') },
];
const FR_CALC_FAM = { BC: 'f', BD: 'f', BE: 'm', BF: 'm' };
// The four "1-56 dias" sheets: an age button per day (dia1FM..dia56MS), the temperature correction (AG25, its drop-down)
// and the temperature (AF28, its scroll bar 16..28).
const frCalc = (kind, sheet) => ({ kind, sheet, fields: [
  { id: 'c_day', cell: 'C4', min: 1, max: 56, step: 1, unit: 'days' },
  { id: 'c_corr', cell: 'AG25', options: [[1, 'no'], [2, 'yes']] },
  { id: 'c_temp', cell: 'AF28', min: 16, max: 28, step: 1, unit: '°C' },
] });
const FR_CALCS = {
  BC: frCalc('FM', '1-56 dias id. Fêmeas Des. Médio'), BD: frCalc('FS', '1-56 dias id. Fêmeas Des. Super'),
  BE: frCalc('MM', '1-56 dias id. Machos Des. Médio'), BF: frCalc('MS', '1-56 dias id. Machos Des. Super'),
};
const frGroupOf = (col) => FR_GROUPS.find((g) => g.cols.includes(col));
const nums = (s) => trim(s).match(/\d+(?:[.,]\d+)*/g) || [];
const frango = {
  id: 'frango', Engine: Frango, book: 'engine/frango.json', sheet: SHEET_FR, hash: 'f', // share links: #f={a:'f',…}
  store: 'ppfr-frango-v1', saved: 'ppfr-frango-saved',
  GROUPS: FR_GROUPS, CALCS: FR_CALCS, DEFAULT_SET: 'L', // the column the saved workbook was formulated with
  groupOf: frGroupOf, familyOf: (col) => frGroupOf(col).fam ?? FR_CALC_FAM[col], isDaily: () => false,
  // Header text: Nutrientes row 3 (title, with the average weight) and row 4 (age, or the weight range for NRC).
  setLabel(col, get, t, locale) {
    const g = frGroupOf(col);
    if (g.id === 'calc') return t.calcNames[col];
    const age = trim(get(col + 4)), n = nums(age);
    if (g.id === 'nrc') { // "1.601 to 2.800 g": the dot groups thousands
      const v = n.map((x) => Number(x.replace(/[.,]/g, '')).toLocaleString(locale));
      return v.length >= 2 ? `${v[0]}–${v[1]} g` : age;
    }
    // "1,260 kg" in one header means 1.260 kg, and "0375 kg" (column AH) 0.375 kg
    const w = /Weight\s+([\d.,]+)\s*kg/i.exec(trim(get(col + 3)))?.[1];
    const kg = w && Number(w.replace(',', '.').replace(/^0(\d)/, '0.$1')).toLocaleString(locale, { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    return [n.length >= 2 && `${n[0]}–${n[1]} ${t.days}`, kg && t.avgWeight.replace('{v}', kg)].filter(Boolean).join(' · ');
  },
  famTag: { m: 'blue', f: 'pink', a: 'green', nrc: 'orange' },
  source: (get, col) => (frGroupOf(col).id === 'nrc' ? (/NRC\s*\d{4}/.exec(trim(get(col + 3)))?.[0] ?? 'NRC') : 'Rostagno et al., 2024'),
  unit: '%', defMax: 100, priceScale: 1, // amounts in % of the diet; LP cost per kg
  lib(get) { // drop-down $B$45:$B$554 (index 1 = row 45): the named rows, less the Z-score SD helper rows
    const out = [];
    for (let i = 2; i <= 510; i++) { const b = trim(get('Ingredientes', 'B' + (44 + i))); if (b && !b.startsWith('SD_')) out.push(i); }
    return out;
  },
  ingName(get, index, lang) { // translations sit 544 rows below, for the library rows up to 342
    const r = 44 + index, pt = trim(get('Ingredientes', 'B' + r));
    if (lang === 'pt' || r > 342) return pt;
    return trim(get('Ingredientes', (lang === 'en' ? 'D' : 'C') + (r + 544))) || pt;
  },
  libMax: (get, index) => get('Ingredientes', 'E' + (44 + index)) ?? 100,
  // What users may add (js/mine.js): the empty library rows 349..554 (Ingredientes B unlocked; 343..348 are Z-score helpers)
  // and the spare nutrients Nutrientes 87..90 and 103..105 = Formular 89..92 and 105..107, minimum only in the Solver.
  rowOf: (index) => 44 + index, free: [305, 510], activity: { col: 'CW', rows: [102, 104], p: ['CY', 'J'] }, nutSlots: [89, 90, 91, 92, 105, 106, 107], nutMax: false,
  nutName(get, fr, lang) { // Nutrientes row fr - 2; its translations 182 rows below (B pt, C es, D en)
    const pt = trim(get('Formular', 'H' + fr));
    if (lang === 'pt') return pt;
    return trim(get('Nutrientes', (lang === 'en' ? 'D' : 'C') + (fr - 2 + 182))) || pt;
  },
  total: () => 100, // Solver: Y38 = 100
  nutRows: [8, 173], perKgFeed: false, skipCost: [],
  chartRows: [[5, 13], [14, 27], [28, 44], [45, 70], [71, 83], [84, 104], [105, 128], [129, 152], [153, 170]], chartOff: 3, chartMaxRow: null,
  minerals: FR_MINERALS,
  defaults(get) {
    return {
      minerals: FR_MINERALS.map((a) => get('Nutrientes', a)),
      phytase: get('Ingredientes', 'FQ325'),
      prob: FR_PROB.map((a) => get('Ingredientes', a)),
      skin: null, // CorPele: off until chosen (the saved Q10 only feeds a lookup in Excel)
      risk: { ...RISK }, // the way of formulating (js/zscore.js): the workbook's own until another is chosen
    };
  },
  zFeeds: [[56, 299], [81, 301], [62, 303]], // corn, soybean meal, corn gluten meal: the feed and its Z-score, whose deviations stand in the next row
  upgrade: withRisk,
  configure(p, st) {
    p.useRequirementColumn(st.set);
    const calc = FR_CALCS[st.set];
    if (calc) {
      const c = st.calc[st.set];
      p.useCalcDay(calc.kind, c.c_day);
      p.set(calc.sheet, 'AG25', c.c_corr);
      p.set(calc.sheet, 'AF28', c.c_temp);
    }
    st.minerals.forEach((v, i) => p.set('Nutrientes', FR_MINERALS[i], v));
    p.set('Ingredientes', 'FQ325', st.phytase);
    st.prob.forEach((v, i) => p.set('Ingredientes', FR_PROB[i], v));
    p.useIngredients(st.ingredients);
    p.skin = st.skin || null;
  },
  skins: ['Low1', 'Low2', 'Medium1', 'Medium2', 'High1', 'High2'], // CorPele Q10 drop-down: A11:A16
  // Carotenoid supplements on the list: yellow (Ingredientes CU) and red (CV) pigment, rows 44 + index.
  skinMissing: (get, ings) => ['CU', 'CV'].filter((c) => !ings.some((x) => num(get('Ingredientes', c + (44 + x.index))) > 0)),
  phytaseRange: [1, 100000], probRange: [1, 99],
  encode: (st) => ({ p: st.phytase, z: st.prob, ...(st.skin ? { k: st.skin } : {}), ...riskLink(st) }),
  decode(d) {
    const risk = linkRisk(d);
    if (!risk) return false;
    if (!okNum(d.p, 1, 100000) || !Array.isArray(d.z) || d.z.length !== 3 || !d.z.every((v) => okNum(v, 1, 99))) return false;
    if (d.k != null && !frango.skins.includes(d.k)) return false;
    return { phytase: d.p, prob: d.z, skin: d.k ?? null, risk };
  },
};

// ---------- broilers, maximum profit ----------
// The same 2024 workbook and Google Sheet, with the profit layer of "PPFR_Frango PNL Lucro Máximo 10.xlsm" over it
// (engine/lucro.js, engine/lucro.json). Inputs are the cells of that workbook's controls; see Lucro.useProfit.
const PR = { price: [0, 300], age: [7, 56], energy: [2850, 3300] }; // Q4's spin 0..30000 (÷ 100), U2's 7..56, Z2's 285..330 (× 10)
// The strain and the prices of the carcass and of each cut ($/kg) are the site's own. The example's, R$/kg, wholesale in São Paulo,
// December 2026: live bird 5.00, thigh and drumstick 6.80 and wing 12.30 (Safras & Mercado, Dec 18); carcass 8.24 (Cepea, Dec 23).
// Estimated: the boneless breast, from the breast at 9.50 (Safras) × the retail ratio of fillet to breast (21.99 / 16.99); the rest
// of the carcass, from the retail price of backs (5.99) less the trade's margin.
// Slaughter and cutting, R$ per kg of carcass, without the live bird: Areté for AVEC, October 2026, table 5.4, 0.15 euro in Brazil in 2024 × 6.04, the
// PTAX of December 23, 2026. The same as in PPO (js/precos.js there). No figure was found for cutting and deboning: the first cost of the cuts is
// the slaughter alone, and the page says so.
const LIVE = 5, SALE = { strain: 'ross308ap', pCarcass: 8.24, pBreast: 12.3, pThigh: 6.8, pDrum: 6.8, pWing: 12.3, pRest: 3, wCarcass: 0.9, wParts: 0.9 };
const OLD_SALE = { price: 2.9, pCarcass: 3.9, pBreast: 3.9, pThigh: 3.9, pDrum: 3.9, pWing: 3.9, pRest: 0 }; // the first example, until 2026-12-27
// Settings kept before the cuts existed: `price` was then also the carcass's. Before the slaughter cost existed: none, so the result is the same.
const fullProfit = (q) => q && { ...SALE, ...(q.weight > 1 ? { wCarcass: 0, wParts: 0 } : {}), ...(q.weight === 2 && q.pCarcass === undefined ? { pCarcass: q.price } : {}), ...q };
const okProfit = (q) => q && okNum(q.price, ...PR.price) && Number.isInteger(q.age) && okNum(q.age, ...PR.age)
  && [1, 2, 3].includes(q.lot) && [1, 2].includes(q.feed) && [1, 2, 3].includes(q.weight) && Object.hasOwn(STRAINS, q.strain)
  && Object.keys(SALE).every((k) => k === 'strain' || okNum(q[k], ...PR.price))
  && (q.energy === null || okNum(q.energy, ...PR.energy));
const lucro = {
  ...frango, id: 'lucro', Engine: Lucro, patch: 'engine/lucro.json', kin: 'frango', hash: 'l',
  store: 'ppfr-lucro-v1', saved: 'ppfr-lucro-saved', noCosts: true, skipCurve: [8], // its energy is what the profit is sought over
  profitRange: PR,
  defaults(get) {
    const f = (a) => get('Formular', a);
    return { ...frango.defaults(get), profit: { price: LIVE, age: f('U2'), lot: f('GP1'), feed: f('GR1'), weight: f('W2'), energy: f('Y2') === 2 ? f('Z2') * 10 : null, ...SALE } };
  },
  configure(p, st) { frango.configure(p, st); p.useProfit(st.profit); },
  upgrade: (st) => ({ ...frango.upgrade(st), profit: fullProfit(st.profit) }),
  // The example's prices of what is sold: back to them, and whether a visitor's are still the first example's.
  resetPrices(st) { const { strain, ...p } = SALE; Object.assign(st.profit, { price: LIVE, ...p }); },
  oldPrices: (st) => Object.entries(OLD_SALE).every(([k, v]) => (st.profit[k] ?? v) === v),
  encode: (st) => ({ ...frango.encode(st), l: st.profit }),
  decode(d) {
    const b = frango.decode(d), q = fullProfit(d.l);
    if (!b || !okProfit(q)) return false;
    return { ...b, profit: Object.fromEntries(['price', 'age', 'lot', 'feed', 'weight', 'energy', ...Object.keys(SALE)].map((k) => [k, q[k]])) };
  },
};
// ---------- laying hens, pullets, broiler breeders, cockerels and quails ----------
// Botao1..Botao89 copy one of these Nutrientes columns; each family has a g/bird/day set and a "Base 100" (% of the diet) set.
// Columns CX..DR ("Recommended nutritional levels", Botao90..110) are empty slots in the workbook and are not offered.
const PO_FAMS = [
  ['fl', 'M', 'P', 'Q', 'T'], ['fs', 'U', 'X', 'Y', 'AB'], ['la', 'AC', 'AE', 'AF', 'AH'], ['lp', 'AI', 'AK', 'AL', 'AN'], ['lt', 'AO', 'AQ', 'AR', 'AT'],
  ['sa', 'AU', 'AW', 'AX', 'AZ'], ['sp', 'BA', 'BC', 'BD', 'BF'], ['st', 'BG', 'BI', 'BJ', 'BL'], ['mr', 'BM', 'BP', 'BQ', 'BT'], ['mp', 'BU', 'BW', 'BX', 'BZ'],
  ['mt', 'CA', 'CC', 'CD', 'CF'], ['cj', 'CG', 'CH', 'CI', 'CJ'], ['cp', 'CK', 'CL', 'CM', 'CN'], ['ce', 'CO', 'CQ', 'CR', 'CT'], ['ga', 'CU', 'CU', 'CV', 'CW'],
];
const PO_GROUPS = [...PO_FAMS.flatMap(([f, a, b, c, d]) => [{ id: f + '_d', fam: f, cols: span(a, b) }, { id: f + '_p', fam: f, cols: span(c, d) }]),
  // The NRC's 2026 tables, which are not in the workbook (tools/nrc-aves-2026.mjs)
  ...[['fl_p', 'EH', 'EK'], ['fs_p', 'EL', 'EO'], ['la_d', 'EP', 'ER'], ['la_p', 'ES', 'EU'], ['sa_d', 'EV', 'EX'], ['sa_p', 'EY', 'FA'], ['mr_p', 'FB', 'FE'], ['mp_d', 'FF', 'FH'], ['mp_p', 'FI', 'FK']]
    .map(([id, a, b]) => ({ id: 'nrc_' + id, fam: id.slice(0, 2), cols: span(a, b) }))];
const PO_MINERALS = ['DV60', 'DV61', 'DV62', 'DV63', 'DV64']; // Nutrientes: Cu, Fe, Mn, Se, Zn (1 inorganic, 2 organic)
const poGroupOf = (col) => PO_GROUPS.find((g) => g.cols.includes(col));
const PO_YOLK = new Set(['la', 'lp', 'lt', 'sa', 'sp', 'st']); // yolk colour: laying hens only (not pullets, breeders, quails or cockerels)
const poNrc = (col) => poGroupOf(col).id.startsWith('nrc_');
const poDaily = (col) => poGroupOf(col).id.endsWith('_d');
const poIntake = (json, col) => Object.values(json.macros).find((m) => m.col === col)?.intake; // the K7 each button writes
const dec = (s, locale) => Number(s).toLocaleString(locale); // header figures are written with a decimal point
// Header text, Nutrientes row 4: "Phase Starter; Age (Week) 1-4; Average Weight kg 0.114; …", "Laying Rate, % 99 to 90; …".
function poLabel(col, get, t, locale) {
  const h = trim(get(col + 4)).replace(/\s+/g, ' '), parts = [];
  const nrc = /^NRC phase (\w+)/.exec(h)?.[1];
  if (nrc) parts.push(t.phases26[nrc]);
  const rate = /Laying Rate, % ([^;]+)/.exec(h)?.[1].trim();
  if (rate) parts.push(t.layRate.replace('{v}', rate.replace(/\s*(to|-)\s*/, '–').replace(/^<\s*/, '< ') + '%'));
  const wk = /Age \(Week\) (\d+)-(\d+)/.exec(h), dd = /Phase \(days\) [^(]*\((\d+)-(\d+)\)/.exec(h);
  if (wk) parts.push(`${wk[1]}–${wk[2]} ${t.weeks}`);
  if (dd) parts.push(`${dd[1]}–${dd[2]} ${t.days}`);
  const kg = /Average Weight kg ([\d.]+)/.exec(h)?.[1], g = /Body Weight,? g,? ([\d.]+)(?: – ([\d.]+))?/.exec(h);
  if (kg) parts.push(`${Number(kg).toLocaleString(locale, { minimumFractionDigits: 3, maximumFractionDigits: 3 })} kg`);
  else if (g) parts.push(`${dec(g[1], locale)}${g[2] ? '–' + dec(g[2], locale) : ''} g`);
  const egg = /Egg Mass,? g\/day,? ([\d.]+)/.exec(h)?.[1];
  if (egg) parts.push(t.eggMass.replace('{v}', dec(egg, locale)));
  const me = /ME Requirement\. kcal\/day (\d+)/.exec(h)?.[1];
  if (me) parts.push(`${dec(me, locale)} kcal/${t.dayShort}`);
  if (!parts.length) { const i = /Intake\. g\/day -? ?([\d.]+)/.exec(h)?.[1]; if (i) parts.push(`${dec(i, locale)} g/${t.dayShort}`); }
  return parts.join(' · ');
}
const poedeiras = {
  id: 'poedeiras', Engine: Poedeiras, book: 'engine/poedeiras.json', sheet: SHEET_PO, hash: 'p',
  store: 'ppfr-poedeiras-v1', saved: 'ppfr-poedeiras-saved',
  GROUPS: PO_GROUPS, CALCS: {}, DEFAULT_SET: 'BC', // the column the saved workbook was formulated with (Botao43)
  groupOf: poGroupOf, familyOf: (col) => poGroupOf(col).fam, isDaily: poDaily, setLabel: poLabel,
  famTag: { fl: 'green', fs: 'green', mr: 'green', la: 'yellow', lp: 'yellow', lt: 'yellow', sa: 'orange', sp: 'orange', st: 'orange', mp: 'purple', mt: 'purple', cj: 'pink', cp: 'pink', ce: 'pink', ga: 'blue' },
  source: (get, col) => (poNrc(col) ? 'NRC, 2026' : 'Rostagno et al., 2024'), notInExcel: poNrc,
  setNote: (col, L) => (poNrc(col) ? L.noteNrc + (/^nrc_m/.test(poGroupOf(col).id) ? ' ' + L.noteNrcBreeders : '') : ''),
  unit: 'g', defMax: 1000, priceScale: 1000, nutOff: 1, // amounts in g (per bird per day, or per 100 g); LP cost per g (Formular X = C / 1000)
  lib(get) { // drop-down $B$45:$B$546 (index 1 = row 45): the named rows
    const out = [];
    for (let i = 2; i <= 502; i++) if (trim(get('Ingredientes', 'B' + (44 + i)))) out.push(i);
    return out;
  },
  ingName(get, index, lang) { // translations 509 rows below (C Spanish, D English), for the library rows up to 339
    const r = 44 + index, pt = trim(get('Ingredientes', 'B' + r));
    if (lang === 'pt' || r > 339) return pt;
    return trim(get('Ingredientes', (lang === 'en' ? 'D' : 'C') + (r + 509))) || pt;
  },
  libMax: (get, index) => get('Ingredientes', 'E' + (44 + index)) ?? 1000,
  // What users may add (js/mine.js): the empty library rows 340..546 and the spare nutrients Nutrientes 167..171
  // = Formular 168..172, minimum only in the Solver (I168:I172 <= J168:J172).
  rowOf: (index) => 44 + index, free: [296, 502], activity: { col: 'CP', rows: [95, 97], p: ['CR', 'K'] }, nutSlots: [168, 169, 170, 171, 172], nutMax: false,
  nutName(get, fr, lang) { // Ingredientes rows 1..3 from column KZ: the nutrient names in PT, ES and EN, column = Formular row + 304
    const pt = trim(get('Formular', 'H' + fr));
    if (lang === 'pt' || fr === 9) return pt; // row 9 names the energy set chosen, in both languages
    return trim(get('Ingredientes', colStr(fr + 304) + (lang === 'en' ? 3 : 2))) || pt;
  },
  total: (get) => num(get('Formular', 'J8')), // intake: the sum of the amounts
  nutRows: [8, 172], perKgFeed: true, skipCost: [8],
  // Gráficos: P = Q / R * 100, Formular row = Gráficos row + 4; row 4 is intake against its maximum. The workbook charts
  // every range here but 40..56 (dry matter to sulphur), which is shown too.
  chartRows: [[4, 12], [13, 26], [27, 39], [40, 56], [57, 70], [71, 83], [84, 97], [98, 121], [122, 142], [143, 168]], chartOff: 4, chartMaxRow: 4,
  minerals: PO_MINERALS,
  intakeOf: poIntake, intakeRange: [0, 3000], // K7's spin button: 0..3000 g
  phytases: [5000, 10000], yolkRange: [0, 14], hasYolk: (col) => PO_YOLK.has(poGroupOf(col)?.fam), // FP325's spin: 5000 or 10000 FTU/g; C93's spin: 0..14
  costUnit: (daily, L) => (daily ? L.costPer1000 : L.costPer100), // Formular I1 = K1 × 1000
  defaults(get) {
    return {
      energy: trim(get('Ingredientes', 'H3')) === trim(get('Ingredientes', 'G551')) ? 'aves' : 'galinhas',
      minerals: PO_MINERALS.map((a) => get('Nutrientes', a)),
      phytase: get('Ingredientes', 'FP325'),
      yolk: num(get('Nutrientes', 'C93')),
      maxIntake: get('Nutrientes', 'K7'),
    };
  },
  configure(p, st) {
    p.useRequirementColumn(st.set);
    if (poDaily(st.set)) p.set('Nutrientes', 'K7', st.maxIntake);
    p.useEnergy(st.energy);
    st.minerals.forEach((v, i) => p.set('Nutrientes', PO_MINERALS[i], v));
    p.set('Ingredientes', 'FP325', st.phytase);
    p.set('Nutrientes', 'C93', PO_YOLK.has(poGroupOf(st.set)?.fam) ? st.yolk : null); // after the column copy, which leaves C93 blank
    p.useIngredients(st.ingredients);
  },
  encode: (st) => ({ e: st.energy === 'aves' ? 1 : 2, p: st.phytase, k: st.yolk, ...(poDaily(st.set) ? { x: st.maxIntake } : {}) }),
  decode(d) {
    if (![1, 2].includes(d.e) || !poedeiras.phytases.includes(d.p) || !Number.isInteger(d.k) || !okNum(d.k, ...poedeiras.yolkRange)) return false;
    const st = { energy: d.e === 1 ? 'aves' : 'galinhas', phytase: d.p, yolk: d.k };
    if (poGroupOf(d.s) && poDaily(d.s)) { if (!okNum(d.x, ...poedeiras.intakeRange)) return false; st.maxIntake = d.x; }
    return st;
  },
};

// ---------- dairy cattle ----------
// Macro1..Macro28 copy a pair of Nutrientes columns (minimum, maximum) into C:D. The 22 pairs BN..DE are empty slots for the
// user's own tables and are not offered.
const LE_GROUPS = [
  { id: 'l400', fam: 'lac', cols: ['H', 'J', 'L', 'N'] }, { id: 'l500', fam: 'lac', cols: ['P', 'R', 'T', 'V', 'X'] },
  { id: 'l600', fam: 'lac', cols: ['Z', 'AB', 'AD', 'AF', 'AH'] }, { id: 'l700', fam: 'lac', cols: ['AJ', 'AL', 'AN', 'AP', 'AR'] },
  { id: 'fresh', fam: 'fresh', cols: ['AU', 'AW', 'AY'] }, { id: 'dry', fam: 'dry', cols: ['BA', 'BC', 'BE'] },
  { id: 'heifer', fam: 'heifer', cols: ['BG'] }, { id: 'pre', fam: 'pre', cols: ['BI', 'BK'] },
  // NASEM 2021, added by tools/nasem-leite-2021.mjs in new columns: not in the workbook
  { id: 'dry21', fam: 'dry', cols: ['DF', 'DH'] }, { id: 'lac21', fam: 'lac', cols: ['DJ', 'DL', 'DN', 'DP'] }, { id: 'heifer21', fam: 'heifer', cols: ['DR', 'DT', 'DV', 'DX'] },
];
const leGroupOf = (col) => LE_GROUPS.find((g) => g.cols.includes(col));
const LE_2021 = (col) => !!leGroupOf(col)?.id.endsWith('21');
const LE_NUT = { // Formular rows 8..40 in English and Spanish: the workbook has the names in Portuguese only
  en: ['Dry matter intake', 'TDN', 'Crude protein', 'Rumen-degradable protein (RDP)', 'NDF', 'Ether extract', 'Ca', 'P', 'Mg', 'Na', 'K', 'S', 'Cu', 'Zn', 'Fe', 'Mn', 'I', 'Co', 'Se', 'Vitamin A', 'Vitamin D', 'Vitamin E', 'mEq (Na+K)-(Cl+S)', 'Cl', 'Crude protein from NPN', 'Digestible energy', 'ADF', 'Lysine', 'Methionine', 'Mo', 'Forage', 'Concentrate', 'Concentrate, dry matter'],
  es: ['Consumo de MS', 'NDT', 'PB', 'PDR', 'FDN', 'EE', 'Ca', 'P', 'Mg', 'Na', 'K', 'S', 'Cu', 'Zn', 'Fe', 'Mn', 'I', 'Co', 'Se', 'Vitamina A', 'Vitamina D', 'Vitamina E', 'mEq (Na+K)-(Cl+S)', 'Cl', 'PB del NNP', 'Energía digestible', 'FDA', 'Lisina', 'Metionina', 'Mo', 'Forraje', 'Concentrado', 'Concentrado, materia seca'],
  pt: { 31: 'PB do NNP', 32: 'Energia digestível', 39: 'Concentrado, matéria seca', 38: 'Concentrado' }, // by Nutrientes row, where the workbook abbreviates
};
// Header text, Nutrientes rows 2..5: "500", "20", "4.3", "3.4" on the lactation tables; sentences on the others.
function leLabel(col, get, t, locale) {
  const n = (v) => Number(String(v).replace(',', '.')).toLocaleString(locale), h = [2, 3, 4, 5].map((r) => trim(get(col + r)).replace(/\s+/g, ' '));
  if (LE_2021(col)) return [t.stages21[LE_GROUPS.filter((g) => g.id.endsWith('21')).flatMap((g) => g.cols).indexOf(col)], `${n(h[0])} kg`, ...(Number(h[1]) ? [t.milk.replace('{v}', n(h[1]))] : [])].join(' · ');
  const fam = leGroupOf(col).fam, all = h.join(' '), find = (re) => re.exec(all)?.[1];
  const milk = fam === 'lac' ? h[1] : find(/Leite \(kg\/dia\) ([\d.,]+)/), fat = fam === 'lac' ? h[2] : find(/Gordura \(%\) ([\d.,]+)/), prot = fam === 'lac' ? h[3] : find(/Proteína \(%\) ([\d.,]+)/);
  const parts = fam === 'pre' ? [/Aniônica/.test(all) ? t.anionic : t.standardDiet] : fam === 'heifer' ? [t.heifer] : [];
  parts.push(`${n(h[0])} kg`);
  if (milk) parts.push(t.milk.replace('{v}', n(milk)));
  if (fat) parts.push(t.fat.replace('{v}', n(fat)));
  if (prot) parts.push(t.milkProtein.replace('{v}', n(prot)));
  const days = find(/Gestação \(d\) (\d+)/);
  if (days) parts.push(t.pregnant.replace('{v}', days));
  return parts.join(' · ');
}
const leite = {
  id: 'leite', Engine: Leite, book: 'engine/leite.json', sheet: null, hash: 'b',
  store: 'ppfr-leite-v1', saved: 'ppfr-leite-saved',
  GROUPS: LE_GROUPS, CALCS: {}, DEFAULT_SET: 'R', // the table the saved workbook holds in C:D (500 kg, 20 kg of milk)
  groupOf: leGroupOf, familyOf: (col) => leGroupOf(col).fam, isDaily: () => true, setLabel: leLabel,
  famTag: { lac: 'green', fresh: 'orange', dry: 'yellow', heifer: 'pink', pre: 'blue' },
  source: (get, col) => (LE_2021(col) ? 'NASEM, 2021' : 'Lana, 2007 (Sistema Viçosa)'), // Nutrientes H44
  notInExcel: LE_2021, setNote: (col, L) => (LE_2021(col) ? L.note21 : ''),
  unit: 'kg', defMax: 100, priceScale: 1, nutOff: 1, atMean: ['G'], limitsFollowDiet: true, noSettings: true, herd: true, batchCell: 'E5',
  lib(get) { // drop-down $B$46:$B$300 (index 1 = row 46): the named rows
    const out = [];
    for (let i = 2; i <= 255; i++) if (!BANNED.has(i) && trim(get('Ingredientes', 'B' + (45 + i)))) out.push(i);
    return out;
  },
  // The workbook's drop-downs of slots 24, 25 and 29 list from row 47, one row lower than the others, so its formulas read
  // the ingredient above the one shown (it shows sodium selenite and uses cobalt sulphate). Here: the ingredient shown.
  listIndex: (row, saved) => ([24, 25, 29].includes(row) ? saved + 1 : saved),
  ingName: (get, index, lang) => feedName(index, lang) ?? trim(get('Ingredientes', 'B' + (45 + index))),
  libMax: (get, index) => get('Ingredientes', 'E' + (45 + index)) ?? 100,
  // What users may add: the empty library rows 239..300 and the one spare nutrient, Nutrientes 40 = Formular 41 (minimum and maximum).
  rowOf: (index) => 45 + index, free: [194, 255], nutSlots: [41], nutMax: true,
  nutName(get, fr, lang) {
    if (fr > 40) return trim(get('Formular', 'H' + fr));
    return (lang === 'pt' ? LE_NUT.pt[fr - 1] : LE_NUT[lang]?.[fr - 8]) ?? trim(get('Formular', 'H' + fr)).replace(/\s*\((?:kg|g|mg|UI)\)$/, '').replace(/^Vit /, 'Vitamina ');
  },
  total: (get) => num(get('Formular', 'E39')), // as fed
  nutRows: [8, 41], perKgFeed: false, skipCost: [],
  chartRows: [[4, 9], [10, 15], [16, 22], [23, 25], [26, 37]], chartOff: 4, chartMaxRow: null,
  intakeOf: (json, col) => json.sheets.Nutrientes[nextCol(col) + '7'][0], intakeRange: [1, 60], // the table's maximum dry matter intake, kg/day
  costUnit: (daily, L) => L.costDay,
  facts: (cell, L, fmt) => [
    [L.dmIntake, fmt(num(cell('Formular', 'J8')), 2), L.kgDay], [L.fedIntake, fmt(num(cell('Formular', 'E39')), 2), L.kgDay],
    [L.concShare, fmt((num(cell('Formular', 'J40')) / num(cell('Formular', 'J8'))) * 100, 1), '%'], [L.costTon, fmt(num(cell('Formular', 'J2')), 2), ''],
  ],
  defaults: (get) => ({ minerals: [1, 1, 1, 1, 1], maxIntake: get('Nutrientes', 'D7') }), // minerals: no such choice in this workbook
  configure(p, st) {
    p.useRequirementColumn(st.set);
    p.set('Nutrientes', 'D7', st.maxIntake); // the fat maximum (D12) is a share of it, as in the workbook
    p.useIngredients(st.ingredients);
  },
  encode: (st) => ({ x: st.maxIntake }),
  decode: (d) => (okNum(d.x, ...leite.intakeRange) ? { maxIntake: d.x } : false),
};

// ---------- dairy cattle, maximum profit ----------
// A workbook of its own (engine/leitelucro.js), with the Brazilian feeds only and the 19 lactation tables. Its library is the
// other workbook's from row 126 on (index + 125), except for one vitamin premix. The user's inputs: milk price and most milk.
const LL_GROUPS = LE_GROUPS.slice(0, 4), LL_PR = { price: [0, 300], milk: [0, 60] }; // A44's spin 0..30000 cents; the steps add up to 60 kg
const LL_VIT = { pt: 'Vit. A, D e E comercial', en: 'Vitamins A, D and E, commercial', es: 'Vitaminas A, D y E comerciales' }; // index 62
const LL_NDT = { pt: 'NDT', en: 'TDN', es: 'NDT' };
const okMilk = (q) => q && okNum(q.price, ...LL_PR.price) && okNum(q.milk, ...LL_PR.milk);
const leitelucro = {
  ...leite, id: 'leitelucro', Engine: LeiteLucro, book: 'engine/leitelucro.json', hash: 'bl',
  store: 'ppfr-leitelucro-v1', saved: 'ppfr-leitelucro-saved', noCosts: true, profitRange: LL_PR,
  GROUPS: LL_GROUPS, DEFAULT_SET: 'AH', // the saved workbook holds this table (600 kg) with the most milk set to 55 kg
  groupOf: (col) => LL_GROUPS.find((g) => g.cols.includes(col)),
  lib(get) { // drop-down $B$59:$B$201 (index 1 = row 59): the named rows
    const out = [];
    for (let i = 1; i <= 143; i++) if (!BANNED.has(i + 125) && trim(get('Ingredientes', 'B' + (58 + i)))) out.push(i);
    return out;
  },
  maxIngs: FEEDS, isFeed: (i) => i >= 1 && i !== BLANK, blank: BLANK, listIndex: undefined,
  ingName: (get, index, lang) => (index === 62 ? LL_VIT[lang] : feedName(index + 125, lang)) ?? trim(get('Ingredientes', 'B' + (58 + index))),
  libMax: (get, index) => get('Ingredientes', 'E' + (58 + index)) ?? 100,
  // Added feeds: the empty library rows 127..201. The TDN is also written in AF, the column the milk's TDN balance adds up.
  rowOf: (index) => 58 + index, free: [69, 143], nutSlots: [35, 36, 37, 38], minIndex: 1, compSkip: ['AF', 'AG'], alsoIn: { H: 'AF' },
  nutName: (get, fr, lang) => (fr === 33 || fr === 9 ? LL_NDT[lang] : fr > 32 ? trim(get('Formular', 'H' + fr)) : leite.nutName(get, fr, lang)),
  total: (get) => num(get('Formular', 'E48')), // as fed
  // The Solver balances protein, Ca, P and TDN: what the diet gives (Formular M) less what the milk takes must reach the cow's
  // maintenance (I). Shown the usual way round: maintenance + milk is the requirement, and the diet's total what is supplied.
  shown(get, fr) {
    const [I, J, K] = ['I', 'J', 'K'].map((c) => num(get('Formular', c + fr))), milk = [10, 14, 15, 33].includes(fr) ? num(get('Formular', 'M' + fr)) - J : 0;
    return [I + milk, J + milk, K + milk];
  },
  nutList: [8, 33, ...Array.from({ length: 23 }, (_, i) => 10 + i), 35, 36, 37, 38], // rows 9 (the same TDN, without a limit) and 34 (milk = steps) are not shown
  noStars: true, // this workbook has no such column in Formular
  nutRows: [8, 38], chartRows: [[4, 9], [10, 15], [16, 22], [23, 25], [26, 34]], chartLists: { 0: [29, 6, 7, 8, 9], 4: [26, 27, 28, 31, 32, 33, 34] }, // 29 = the TDN, shown with the energy
  curve: { k: 1, step: 5, d: 1, unit: 'kg' },
  costUnit: (daily, L) => L.profitPer1000,
  facts: undefined,
  profitFacts: (pf, cell, L, fmt) => [
    [L.bestMilk, fmt(pf.milk, 1), L.kgDay], [L.milkIncome, fmt(pf.income, 2), L.perCowDay], [L.dietCost, fmt(pf.feedCost, 2), L.perCowDay],
    ...(pf.milk > 0.05 ? [[L.costPerMilk, fmt(pf.feedCost / pf.milk, 3), '']] : []),
    [L.dmIntake, fmt(num(cell('Formular', 'J8')), 2), L.kgDay], [L.fedIntake, fmt(num(cell('Formular', 'E48')), 2), L.kgDay], [L.costTon, fmt(num(cell('Formular', 'C3')), 2), ''],
  ],
  milkOf: (json, col) => json.sheets.Nutrientes[col + '3'][0], // the table's most milk, written by its button
  defaults: (get) => ({ ...leite.defaults(get), profit: { price: MILK_PRICE, milk: get('Nutrientes', 'C3') } }),
  resetPrices(st) { st.profit.price = MILK_PRICE; }, oldPrices: (st) => st.profit.price === 0.7, // 0.7: the workbook's (A44), the example's until 2026-12-27
  configure(p, st) { leite.configure(p, st); p.useMilk(st.profit); },
  encode: (st) => ({ ...leite.encode(st), l: st.profit }),
  decode(d) { const b = leite.decode(d); return b && okMilk(d.l) ? { ...b, profit: { price: d.l.price, milk: d.l.milk } } : false; },
};

// ---------- beef cattle ----------
// Macro1..Macro18 (engine/corte.js). The pairs AT..DY are empty slots for the user's own tables, and rows 59..128 hold older
// tables that no button copies: neither is offered. From EA on: BR-CORTE 2023 and, from FI on, NASEM 2016,
// added by tools/br-corte-2023.mjs and tools/nasem-corte-2016.mjs, not in the workbook.
const CO_GROUPS = [
  { id: 'nelConf23', fam: 'conf', cols: ['EA', 'EC', 'EE'] }, { id: 'nelPast23', fam: 'past', cols: ['EG', 'EI', 'EK'] },
  { id: 'cross23', fam: 'conf', cols: ['EM', 'EO', 'EQ'] }, { id: 'dairyCross23', fam: 'conf', cols: ['ES', 'EU', 'EW'] },
  { id: 'calf23', fam: 'calf', cols: ['FC'] }, { id: 'cows23', fam: 'cow', cols: ['EY', 'FA', 'FE', 'FG'] },
  { id: 'calf16', fam: 'conf', cols: ['FI', 'FK', 'FM'] }, { id: 'year16', fam: 'conf', cols: ['FO', 'FQ', 'FS'] }, { id: 'cows16', fam: 'cow', cols: ['FU', 'FW', 'FY'] },
  { id: 'nelConf', fam: 'conf', cols: ['H', 'J', 'L'] }, { id: 'nelPast', fam: 'past', cols: ['N', 'P', 'R'] },
  { id: 'cross', fam: 'conf', cols: ['T', 'V', 'X'] }, { id: 'dairyCross', fam: 'conf', cols: ['AJ', 'AL', 'AN'] },
  { id: 'calf', fam: 'calf', cols: ['Z'] }, { id: 'cows', fam: 'cow', cols: ['AB', 'AF', 'AH'] },
  { id: 'fixed', fam: 'fixed', cols: ['AP', 'AR'] },
];
const coGroupOf = (col) => CO_GROUPS.find((g) => g.cols.includes(col));
const CO_2023 = (col) => coGroupOf(col).id.endsWith('23'), CO_2016 = (col) => coGroupOf(col).id.endsWith('16'), CO_ADDED = (col) => CO_2023(col) || CO_2016(col);
const CO_LABEL = { EY: 'primi23', FA: 'multi23', FC: 'calves23', FE: 'pregnant23', FG: 'open23', FU: 'lact16', FW: 'dry16', FY: 'heifer16', Z: 'calfAge', AB: 'lactating', AF: 'pregnantCows', AH: 'openCows', AP: 'fixedHeifers', AR: 'fixedBulls' };
// What each table asks for: the sheet's spinners. cell: where the starting value is; to: where it is written (default: the same cell).
const CO_F = {
  weight: (col, min = 100, max = 500) => ({ id: 'bWeight', cell: col + '2', to: 'C2', min, max, unit: 'kg' }), // the table's own weight, then C2's spinner
  gain: (max = 3000) => ({ id: 'bGain', cell: 'E5', min: 1, max, scale: 1000, unit: 'kg' }), // grams in the sheet
  week: { id: 'bWeek', cell: 'E4', min: 1, max: 30, unit: 'week' },
  days: { id: 'bDays', cell: 'AX184', min: 1, max: 295, unit: 'days' }, ecc: { id: 'bEcc', cell: 'AX185', min: 1, max: 9, unit: '' },
  birth: { id: 'bBirth', cell: 'AX186', min: 25, max: 45, unit: 'kg' },
  // NASEM 2016: below each table, in cells of its own (tools/nasem-corte-2016.mjs)
  mature: (col) => ({ id: 'bMature', cell: col + '60', min: 350, max: 1000, unit: 'kg' }),
  breed: (col) => ({ id: 'bBreed', cell: col + '61', wide: true, options: [[0.9, 'bZebu'], [0.95, 'bCross'], [1, 'bTaurine']] }),
  peak: (col) => ({ id: 'bPeak', cell: col + '62', min: 3, max: 15, unit: 'kg' }),
};
const CO_FIELDS16 = (col) => {
  const g = coGroupOf(col).id, grow = g !== 'cows16';
  return [CO_F.weight(col, ...(g === 'calf16' ? [180, 450] : g === 'year16' ? [250, 700] : [300, 700])), ...(col === 'FU' || col === 'FW' ? [] : [{ ...CO_F.gain(grow ? 2000 : 1000), def: grow ? 1000 : 400 }]),
    ...(col === 'FU' ? [CO_F.week, CO_F.peak(col)] : []), ...(col === 'FW' || col === 'FY' ? [CO_F.days, CO_F.birth] : []), ...(col === 'FU' || col === 'FW' ? [] : [CO_F.mature(col)]), CO_F.ecc, CO_F.breed(col)];
};
const CO_RANGE = { cows23: [[300, 650], 1000], calf23: [[50, 250], 1200] }; // 2023: weights and gains near those of the book; growing cattle below
const CO_CALCS = Object.fromEntries(CO_GROUPS.filter((g) => g.id !== 'fixed').flatMap((g) => g.cols).map((col) => {
  if (CO_2016(col)) return [col, { sheet: 'Nutrientes', fields: CO_FIELDS16(col) }];
  const [w, top] = CO_2023(col) ? CO_RANGE[coGroupOf(col).id] ?? [[100, 600], 2000] : [[]];
  return [col, { sheet: 'Nutrientes', fields: [
    CO_F.weight(col, ...w), CO_F.gain(top), ...(['Z', 'AB', 'EY', 'FA', 'FC'].includes(col) ? [CO_F.week] : []),
    ...(col === 'AF' || col === 'FE' ? [CO_F.days, CO_F.ecc, CO_F.birth] : []), ...(col === 'FG' ? [CO_F.ecc] : []),
  ] }];
}));
const CO_NUT = { // Formular rows 8..47, without the units the workbook writes in the names
  pt: ['Matéria seca', 'NDT', 'Proteína bruta', 'Cálcio', 'Fósforo', 'Proteína degradável no rúmen (PDR)', 'FDN', 'Gordura', 'Magnésio', 'Sódio', 'Potássio', 'Enxofre', 'Cobre', 'Zinco', 'Ferro', 'Manganês', 'Iodo', 'Cobalto', 'Selênio', 'Cloro', 'Molibdênio', 'Volumoso', 'PB do NNP', 'Energia digestível', 'FDA', 'Lisina', 'Metionina', 'Tamponante', 'Monensina', 'Vitamina A', 'Matéria mineral', 'Matéria orgânica', 'Carboidratos não fibrosos', 'Energia metabolizável', 'Proteína não degradável no rúmen', 'PB, fração solúvel A', 'PB, fração degradável B', 'Concentrado', 'Proteína metabolizável', 'Lignina'],
  en: ['Dry matter', 'TDN', 'Crude protein', 'Calcium', 'Phosphorus', 'Rumen-degradable protein (RDP)', 'NDF', 'Fat', 'Magnesium', 'Sodium', 'Potassium', 'Sulfur', 'Copper', 'Zinc', 'Iron', 'Manganese', 'Iodine', 'Cobalt', 'Selenium', 'Chlorine', 'Molybdenum', 'Forage', 'Crude protein from NPN', 'Digestible energy', 'ADF', 'Lysine', 'Methionine', 'Buffer', 'Monensin', 'Vitamin A', 'Ash', 'Organic matter', 'Non-fibre carbohydrates', 'Metabolisable energy', 'Rumen-undegradable protein', 'CP, soluble fraction A', 'CP, degradable fraction B', 'Concentrate', 'Metabolisable protein', 'Lignin'],
  es: ['Materia seca', 'NDT', 'Proteína bruta', 'Calcio', 'Fósforo', 'Proteína degradable en el rumen (PDR)', 'FDN', 'Grasa', 'Magnesio', 'Sodio', 'Potasio', 'Azufre', 'Cobre', 'Zinc', 'Hierro', 'Manganeso', 'Yodo', 'Cobalto', 'Selenio', 'Cloro', 'Molibdeno', 'Forraje', 'PB del NNP', 'Energía digestible', 'FDA', 'Lisina', 'Metionina', 'Tampón ruminal', 'Monensina', 'Vitamina A', 'Materia mineral', 'Materia orgánica', 'Carbohidratos no fibrosos', 'Energía metabolizable', 'Proteína no degradable en el rumen', 'PB, fracción soluble A', 'PB, fracción degradable B', 'Concentrado', 'Proteína metabolizable', 'Lignina'],
};
const corte = {
  id: 'corte', Engine: Corte, book: 'engine/corte.json', sheet: null, hash: 'bc',
  store: 'ppfr-corte-v1', saved: 'ppfr-corte-saved',
  GROUPS: CO_GROUPS, CALCS: CO_CALCS, DEFAULT_SET: 'AF', // the saved workbook: pregnant cows, 450 kg
  groupOf: coGroupOf, familyOf: (col) => coGroupOf(col).fam, isDaily: () => true,
  setLabel: (col, get, L) => L[CO_LABEL[col]] ?? L.sexes[coGroupOf(col).cols.indexOf(col)],
  groupInLabel: (col) => CO_ADDED(col) || coGroupOf(col).cols.length === 3 && col !== 'AB' && col !== 'AF' && col !== 'AH', // 'Nellore · feedlot · Bulls' in the closed list
  savedName: (label, get, L, fmt) => `${label} · ${fmt(num(get('Nutrientes', 'C2')), 0)} kg · ${L.gainShort.replace('{v}', fmt(num(get('Nutrientes', 'C5')), 3))}`,
  famTag: { conf: 'orange', past: 'green', calf: 'pink', cow: 'blue', fixed: 'yellow' },
  source: (get, col) => (CO_2016(col) ? 'NASEM, 2016' : CO_2023(col) ? 'Valadares Filho et al., 2023 (BR-CORTE)' : 'Valadares Filho et al., 2016 (BR-Corte)'), // Nutrientes H130 says 2010, but the equations are those of the 2016 edition
  notInExcel: CO_ADDED, setNote: (col, L) => (CO_2016(col) ? (coGroupOf(col).id === 'cows16' ? L.note16cow : L.note16) : CO_2023(col) ? (col === 'FE' || col === 'FG' ? L.note23cow : L.note23) : ''),
  unit: 'kg', defMax: 100, priceScale: 1, nutOff: 1, atMean: ['G'], limitsFollowDiet: true, noSettings: true, noIntake: true, herd: true, maxIngs: 25,
  milk: MILK, milkSet: ['Z', CALF23], // the calf's own milk: on the list with the nursing calves' tables only (the workbook's slot 25)
  extra: { index: 63, cost: 100, with: CO_ADDED }, // sodium selenite, at an example price (the library has none)
  isFeed: (i) => i > 1 && i !== MILK,
  lib(get) { // drop-down $B$40:$B$541 (index 1 = row 40, blank): the named rows
    const out = [];
    for (let i = 2; i <= 401; i++) if (!BEEF.BANNED.has(i) && trim(get('Ingredientes', 'B' + (39 + i)))) out.push(i);
    return out;
  },
  ingName: (get, index, lang) => BEEF.feedName(index, lang) ?? trim(get('Ingredientes', 'B' + (39 + index))),
  libMax: (get, index) => (index === MILK ? 100 : get('Ingredientes', 'E' + (39 + index)) ?? 100),
  rowOf: (index) => 39 + index, free: [402, 502], nutSlots: [49, 50, 51, 52, 53], nutMax: true, // the empty library rows 441..541; this workbook has no spare nutrient, so the site adds five rows below its last one (in corte.json)
  nutName: (get, fr, lang) => CO_NUT[lang][fr - 8],
  total: (get) => num(get('Formular', 'E34')), // as fed
  nutRows: [8, 53], perKgFeed: false, skipCost: [],
  chartRows: [[4, 43], [4, 43], [4, 43], [4, 43]], chartOff: 4, chartMaxRow: null, chartByList: true, // Gráficos has them in the sheet's order; here by subject
  chartLists: [[4, 5, 27, 37, 6, 9, 38, 42, 26, 10, 28, 43, 36, 11], [7, 8, 12, 13, 14, 15, 23], [16, 17, 18, 19, 20, 21, 22, 24], [25, 41, 29, 30, 33, 31, 32, 34, 35, 39, 40]],
  costUnit: (daily, L) => L.costDay,
  facts(cell, L, fmt) {
    const J8 = num(cell('Formular', 'J8'));
    return [
      [L.bWeight, fmt(num(cell('Nutrientes', 'C2')), 0), 'kg'], [L.bGain, fmt(num(cell('Nutrientes', 'C5')), 3), 'kg'],
      [L.dmIntake, fmt(J8, 2), L.kgDay], [L.fedIntake, fmt(num(cell('Formular', 'E34')), 2), L.kgDay],
      [L.concShare, fmt((num(cell('Formular', 'J45')) / J8) * 100, 1), '%'], [L.costTon, fmt(num(cell('Formular', 'H2')), 2), ''],
    ];
  },
  defaults: () => ({ minerals: [1, 1, 1, 1, 1] }), // no such choice in this workbook
  configure(p, st) {
    p.useRequirementColumn(st.set);
    for (const f of CO_CALCS[st.set]?.fields ?? []) p.set('Nutrientes', f.to ?? f.cell, st.calc[st.set][f.id]);
    p.set('Nutrientes', 'E40', 'Mcal'); // the workbook says Mcal/kg, but this row, like the others, is the day's total
    p.useIngredients(st.ingredients);
  },
  encode: () => ({}),
  decode: () => ({}),
};
// ---------- dogs and cats ----------
// One workbook (PPFR Dogcat) and two pages: Macro1..Macro55 copy a requirement column into C with its animal (dog or cat), which also sets the
// energy of the foods. The blank columns for the user's own tables (AW, AX, BL, BM, BP..BT, BV..BZ) are not offered.
const PET_W = (scale, def) => ({ id: 'pWeight', cell: 'D4', min: 1, max: 1500, scale, unit: 'kg', def }); // the spins D4, D5: 1..1500 (÷ 10 dogs, ÷ 100 cats)
const petAdult = (scale) => ({ id: 'pAdult', cell: 'D5', min: 1, max: 1500, scale, unit: 'kg' });
const petBasis = (cell) => ({ id: 'pBasis', cell, wide: true, options: [[2, 'pPerME'], [1, 'pPerBW']] }); // NRC tables: C269..C278 dogs, C280..C287 cats
const petOne = (id, cell, min, max, unit = '', scale) => ({ id, cell, min, max, unit, scale });
const petCalcs = (o) => Object.fromEntries(Object.entries(o).map(([col, fields]) => [col, { sheet: 'Nutrientes', fields }]));
const DW = PET_W(10), KW = PET_W(100), CW4 = PET_W(100, 400); // adult cats start at 4 kg, the workbook's reference cat (BI331, BK331)
const DOG_CALCS = petCalcs({
  I: [DW, petAdult(10), petBasis('C269')], J: [DW, petAdult(10), petBasis('C270')],
  AK: [DW, { id: 'pStage', cell: 'AH337', wide: true, select: true, options: [[1, 'pNewborn'], [2, 'pTo50'], [3, 'pTo80'], [4, 'pTo100']] }],
  ...Object.fromEntries(['K', 'L', 'M', 'N', 'O', 'P', 'Q'].map((c, i) => [c, [DW, petBasis('C' + (271 + i))]])),
  R: [DW, petOne('pPups', 'R262', 1, 8), petOne('pWeek', 'R263', 1, 4, 'week'), petBasis('C278')],
  AJ: [DW, { id: 'pLevel', cell: 'AH336', wide: true, options: [[1, 'p95'], [2, 'p110']] }],
  AN: [DW, petOne('pFactor75', 'AN332', 125, 140, 'kcal')], AO: [DW, petOne('pFactor75', 'AO332', 95, 130, 'kcal')], AP: [DW, petOne('pFactor75', 'AP332', 80, 120, 'kcal')],
  AQ: [DW, { id: 'pActivity', cell: 'AQ332', wide: true, select: true, options: [[1, 'pAct1'], [2, 'pAct2'], [3, 'pAct3']] }],
  AR: [DW, petOne('pFactor75', 'AR332', 150, 175, 'kcal')], AS: [DW, petOne('pFactor75', 'AS332', 860, 1240, 'kcal')], AT: [DW, petOne('pFactor75', 'AT332', 20, 90, 'kcal')],
  AU: [DW, petOne('pFactor75', 'AU332', 200, 250, 'kcal')], AV: [DW, petOne('pFactor75', 'AV332', 80, 132, 'kcal')],
  AL: [DW, { id: 'pGest', cell: 'AH338', wide: true, options: [[1, 'pGest1'], [2, 'pGest2']] }],
  AM: [DW, petOne('pPups', 'AH339', 1, 8), petOne('pWeek', 'AM332', 1, 4, 'week')],
});
const CAT_CALCS = petCalcs({
  V: [KW, petAdult(100), petBasis('C280')], W: [CW4, petBasis('C281')], X: [CW4, petBasis('C282')], Y: [CW4, petOne('pFactor75', 'Y102', 55, 260, 'kcal'), petBasis('C283')], Z: [CW4, petBasis('C284')],
  AA: [CW4, petOne('pWeek', 'AA332', 1, 7, 'week'), petBasis('C285')], AB: [CW4, petOne('pWeek', 'AB332', 1, 7, 'week'), petBasis('C286')], AC: [CW4, petOne('pWeek', 'AC332', 1, 7, 'week'), petBasis('C287')],
  BB: [CW4, { id: 'pLevel', cell: 'BB332', wide: true, options: [[1, 'p75'], [2, 'p100']] }],
  BC: [KW, petOne('pMer', 'BC328', 20, 25, '×', 10)], BD: [KW, petOne('pMer', 'BD328', 175, 200, '×', 100)], BE: [KW], BF: [CW4],
  BG: [CW4, { id: 'pLitter', cell: 'BG321', wide: true, options: [[1, 'pLit1'], [2, 'pLit2'], [3, 'pLit3']] }, petOne('pWeek', 'BG332', 1, 7, 'week')],
  BH: [CW4, petOne('pFactor67', 'BH332', 52, 75, 'kcal')], BI: [petOne('pFactorKg', 'BI332', 35, 45, 'kcal')], BJ: [CW4], BK: [petOne('pFactorKg', 'BK332', 60, 65, 'kcal')], // BI, BK: always a 4 kg cat
});
const DOG_GROUPS = [
  { id: 'dGrow', fam: 'grow', cols: ['I', 'J', 'AK'] }, { id: 'dNrc', fam: 'adult', cols: ['K', 'L', 'M', 'N', 'O', 'P'] },
  { id: 'dFed', fam: 'adult', cols: ['AJ', 'AN', 'AO', 'AP', 'AQ', 'AR', 'AS', 'AT', 'AU', 'AV'] }, { id: 'dRep', fam: 'repro', cols: ['Q', 'R', 'AL', 'AM'] },
];
const CAT_GROUPS = [
  { id: 'cGrow', fam: 'grow', cols: ['V', 'BC', 'BD', 'BE'] }, { id: 'cNrc', fam: 'adult', cols: ['W', 'X', 'Y'] },
  { id: 'cFed', fam: 'adult', cols: ['BB', 'BH', 'BI', 'BJ', 'BK'] }, { id: 'cRep', fam: 'repro', cols: ['Z', 'AA', 'AB', 'AC', 'BF', 'BG'] },
];
const PET_NUT = { // Formular rows 8..71: the workbook abbreviates, and its English and Spanish have gaps
  pt: ['Consumo', 'Energia metabolizável', 'Proteína bruta', 'Cálcio', 'Fósforo total', 'Fósforo disponível', 'Potássio', 'Sódio', 'Cloro', 'Lisina total', 'Metionina total', 'Metionina + cistina total', 'Triptofano total', 'Treonina total', 'Arginina total', 'Glicina + serina total', 'Valina total', 'Isoleucina total', 'Leucina total', 'Histidina total', 'Fenilalanina total', 'Fenilalanina + tirosina total', 'Matéria seca', 'Extrato etéreo', 'Ácido linoleico C18:2 (ω6)', 'Ácido linolênico C18:3 (ω3)', 'Ácido araquidônico C20:4 (ω6)', 'EPA + DHA (ω3)', 'Fósforo fítico', 'Fósforo liberado pela fitase', 'Fitase', 'Matéria orgânica', 'Matéria mineral', 'Energia bruta', 'Balanço eletrolítico (K + Na − Cl)', 'Lactose', 'Magnésio', 'Manganês', 'Ferro', 'Cobre', 'Zinco', 'Selênio', 'Enxofre', 'Iodo', 'Relação Ca/P', 'Amido', 'Fibra bruta', 'FDN', 'FDA', 'Extrato não nitrogenado', 'Vitamina A', 'Vitamina D3', 'Vitamina E', 'Vitamina K3', 'Vitamina B1', 'Vitamina B2', 'Ácido nicotínico', 'Ácido pantotênico', 'Vitamina B6', 'Vitamina B12', 'Ácido fólico', 'Biotina', 'Colina', 'Taurina'],
  en: ['Intake', 'Metabolizable energy', 'Crude protein', 'Calcium', 'Total phosphorus', 'Available phosphorus', 'Potassium', 'Sodium', 'Chlorine', 'Total lysine', 'Total methionine', 'Total methionine + cystine', 'Total tryptophan', 'Total threonine', 'Total arginine', 'Total glycine + serine', 'Total valine', 'Total isoleucine', 'Total leucine', 'Total histidine', 'Total phenylalanine', 'Total phenylalanine + tyrosine', 'Dry matter', 'Ether extract', 'Linoleic acid C18:2 (ω6)', 'Linolenic acid C18:3 (ω3)', 'Arachidonic acid C20:4 (ω6)', 'EPA + DHA (ω3)', 'Phytate phosphorus', 'Phosphorus released by phytase', 'Phytase', 'Organic matter', 'Ash', 'Gross energy', 'Electrolyte balance (K + Na − Cl)', 'Lactose', 'Magnesium', 'Manganese', 'Iron', 'Copper', 'Zinc', 'Selenium', 'Sulfur', 'Iodine', 'Ca/P ratio', 'Starch', 'Crude fibre', 'NDF', 'ADF', 'Nitrogen-free extract', 'Vitamin A', 'Vitamin D3', 'Vitamin E', 'Vitamin K3', 'Vitamin B1', 'Vitamin B2', 'Nicotinic acid', 'Pantothenic acid', 'Vitamin B6', 'Vitamin B12', 'Folic acid', 'Biotin', 'Choline', 'Taurine'],
  es: ['Consumo', 'Energía metabolizable', 'Proteína bruta', 'Calcio', 'Fósforo total', 'Fósforo disponible', 'Potasio', 'Sodio', 'Cloro', 'Lisina total', 'Metionina total', 'Metionina + cistina total', 'Triptófano total', 'Treonina total', 'Arginina total', 'Glicina + serina total', 'Valina total', 'Isoleucina total', 'Leucina total', 'Histidina total', 'Fenilalanina total', 'Fenilalanina + tirosina total', 'Materia seca', 'Extracto etéreo', 'Ácido linoleico C18:2 (ω6)', 'Ácido linolénico C18:3 (ω3)', 'Ácido araquidónico C20:4 (ω6)', 'EPA + DHA (ω3)', 'Fósforo fítico', 'Fósforo liberado por la fitasa', 'Fitasa', 'Materia orgánica', 'Materia mineral', 'Energía bruta', 'Balance electrolítico (K + Na − Cl)', 'Lactosa', 'Magnesio', 'Manganeso', 'Hierro', 'Cobre', 'Zinc', 'Selenio', 'Azufre', 'Yodo', 'Relación Ca/P', 'Almidón', 'Fibra bruta', 'FDN', 'FDA', 'Extracto no nitrogenado', 'Vitamina A', 'Vitamina D3', 'Vitamina E', 'Vitamina K3', 'Vitamina B1', 'Vitamina B2', 'Ácido nicotínico', 'Ácido pantoténico', 'Vitamina B6', 'Vitamina B12', 'Ácido fólico', 'Biotina', 'Colina', 'Taurina'],
};
const petSource = (col) => (colNum(col) >= colNum('AJ') ? 'FEDIAF, 2018' : 'NRC, 2006');
// own: the page's animal; other: the premixes made for the other one, left off its list
const pet = ({ id, hash, Engine, GROUPS, CALCS, DEFAULT_SET, other, intake, intakeRange, perIntake }) => {
  const groupOf = (col) => GROUPS.find((g) => g.cols.includes(col)), off = new Set([...PET.BANNED, ...other]);
  return {
    id, Engine, book: 'engine/pet.json', sheet: null, hash, store: `ppfr-${id}-v1`, saved: `ppfr-${id}-saved`,
    GROUPS, CALCS, DEFAULT_SET, groupOf, familyOf: (col) => groupOf(col).fam, isDaily: () => true,
    setLabel: (col, get, L) => L.sets[col] + (/^[dc](Grow|Rep)$/.test(groupOf(col).id) ? ' · ' + petSource(col) : ''), // the adult groups are already split by source
    savedName: (label, get, L, fmt) => `${label} · ${fmt(num(get('Nutrientes', 'C4')), 1)} kg`,
    famTag: { grow: 'pink', adult: 'blue', repro: 'purple' }, source: (get, col) => petSource(col),
    unit: 'g', defMax: 10000, priceScale: 1000, nutOff: 1, noSettings: true, costDec: 3, minIndex: 1,
    fatLeast: true, blank: PET_BLANK, isFeed: (i) => i >= 1 && i <= 895 && i !== PET_BLANK && !off.has(i) && i !== 229,
    lib(get) { // drop-down from row 54 (index 1): the named rows
      const out = [];
      for (let i = 1; i <= 895; i++) if (!off.has(i) && trim(get('Ingredientes', 'B' + (53 + i)))) out.push(i);
      return out;
    },
    ingName: (get, index, lang) => PET.petName(index, lang, get('Ingredientes', 'B' + (53 + index)), lang === 'pt' ? '' : get('Ingredientes', (lang === 'en' ? 'DC' : 'DB') + (53 + index))),
    libMax: (get, index) => get('Ingredientes', 'E' + (53 + index)) ?? 10000,
    // The empty library rows 949..1099, where a blank energy (H) is worked out from the composition; and the "Nutriente" rows Formular 72..76
    rowOf: (index) => 53 + index, free: [896, 1046], compOver: ['H'], nutSlots: [72, 73, 74, 75, 76], nutMax: true, // (the saved Solver holds 72:73 with a minimum only)
    nutName: (get, fr, lang) => PET_NUT[lang][fr - 8],
    noMax: (get, fr) => fr > 8 && fr < 72 && num(get('Nutrientes', 'D' + (fr - 1))) === (fr === 58 ? 100000 : 10000), // the sheet's figure for "no maximum"
    total: (get) => num(get('Formular', 'J8')),
    nutRows: [8, 76], perKgFeed: true, skipCost: [],
    chartRows: [[4, 72], [4, 72], [4, 72], [4, 72], [4, 72]], chartOff: 4, chartMaxRow: null, chartByList: true,
    chartLists: [[4, 5, 6, 27, 28, 29, 30, 31], [7, 8, 9, 48, 10, 11, 12, 40, 46, 42, 43, 41, 44, 47, 45], [13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 67], [54, 55, 56, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66], [26, 35, 36, 37, 38, 39, 49, 50, 51, 52, 53, 32, 33, 34]],
    intakeRef: intake, intakeRange, costUnit: (daily, L) => L.costDay,
    facts(cell, L, fmt, set) {
      const J8 = num(cell('Formular', 'J8')), fixed = set === 'BI' || set === 'BK';
      return [
        [L.pWeight, fmt(fixed ? 4 : num(cell('Nutrientes', 'C4')), id === 'gatos' ? 2 : 1), 'kg'], [L.pEnergy, fmt(num(cell('Formular', 'I9')), 0), L.kcalDay],
        [L.intake, fmt(J8, J8 < 100 ? 1 : 0), L.amountUnitDay], [L.pDensity, fmt((num(cell('Formular', 'J9')) / J8) * 1000, 0), 'kcal/kg'],
        [L.pProtein, fmt((num(cell('Formular', 'J10')) / J8) * 100, 1), '%'], [L.costPer100, fmt(num(cell('Formular', 'E1')), 2), ''],
      ];
    },
    defaults: () => ({ minerals: [1, 1, 1, 1, 1], maxIntake: intake }), // no mineral choice in this workbook
    configure(p, st) {
      p.useRequirementColumn(st.set);
      for (const f of CALCS[st.set].fields) p.set('Nutrientes', f.cell, st.calc[st.set][f.id]);
      p.set('Nutrientes', 'E7', st.maxIntake * perIntake); // D7 = E7 for dogs, E7 / 10 for cats
      p.useIngredients(st.ingredients);
    },
    encode: (st) => ({ x: st.maxIntake }),
    decode: (d) => (okNum(d.x, ...intakeRange) ? { maxIntake: d.x } : false),
  };
};
const caes = pet({ id: 'caes', hash: 'ca', Engine: Pet, GROUPS: DOG_GROUPS, CALCS: DOG_CALCS, DEFAULT_SET: 'J', other: [237, 238, 284], intake: 680, intakeRange: [1, 3000], perIntake: 1 }); // the saved workbook
const gatos = pet({ id: 'gatos', hash: 'ga', Engine: Gato, GROUPS: CAT_GROUPS, CALCS: CAT_CALCS, DEFAULT_SET: 'W', other: [262, 282], intake: 100, intakeRange: [1, 300], perIntake: 10 }); // E7's spin: 1..3000
// ---------- horses ----------
// A table is named by its first minimum in Nutrientes: H7, J7 and L7 are the three complete examples (NRC, 2007). The others, further down
// the sheet and without a button, are the NRC's 1989 tables (maintenance energy 1.4 + 0.03 × weight), one block per adult weight.
// From column IM on, the NRC's 2007 tables, 18 per adult weight, which are not in the workbook (tools/nrc-equinos-2007.mjs).
const EQ_BLOCKS = [[200, 'T', 'BD', 93], [400, 'T', 'BB', 58], [500, 'BD', 'CN', 58], [600, 'CP', 'DZ', 58], [700, 'EB', 'FL', 58], [800, 'FN', 'GX', 58], [900, 'GZ', 'IJ', 58]];
const EQ_07 = [200, 400, 500, 600, 900].map((kg, i) => ({ id: `w${kg}n`, cols: Array.from({ length: 18 }, (_, k) => colStr(colNum('IM') + 36 * i + 2 * k) + 58) }));
const EQ_GROUPS = [{ id: 'ex', cols: ['H7', 'J7', 'L7'] }, ...EQ_07, ...EQ_BLOCKS.map(([kg, a, b, row]) => ({ id: 'w' + kg, cols: span(a, b).filter((_, i) => i % 2 === 0).map((c) => c + row) }))];
const eqGroupOf = (set) => EQ_GROUPS.find((g) => g.cols.includes(set)), eq07 = (set) => EQ_07.some((g) => g.cols.includes(set));
const eqCat = (set) => { const { id, cols } = eqGroupOf(set); return cols.indexOf(set) + (id === 'w400' ? 1 : 0); }; // 0..18 (L.cats) or 0..17 (L.cats07); the 400 kg block has no maintenance table
const EQ_EX_FAM = ['adult', 'mare', 'grow'];
const EQ_SHARE = { sheet: 'Nutrientes', fields: [{ id: 'fShare', cell: 'A200', min: 1, max: 99, unit: '%' }] }; // the sheet's spinner
const EQ_NUT = { // Formular rows 8..33: the workbook mixes Portuguese and English
  pt: ['Matéria seca', 'Energia digestível', 'Proteína bruta', 'Lisina', 'Cálcio', 'Fósforo', 'Sódio', 'Cloro', 'Potássio', 'Magnésio', 'Enxofre', 'Cobalto', 'Cobre', 'Iodo', 'Ferro', 'Manganês', 'Zinco', 'Selênio', 'Vitamina A', 'Vitamina D', 'Vitamina E', 'Vitamina B1 (tiamina)', 'Vitamina B2 (riboflavina)', 'Volumoso', 'Concentrado', 'Relação volumoso/concentrado'],
  en: ['Dry matter', 'Digestible energy', 'Crude protein', 'Lysine', 'Calcium', 'Phosphorus', 'Sodium', 'Chlorine', 'Potassium', 'Magnesium', 'Sulfur', 'Cobalt', 'Copper', 'Iodine', 'Iron', 'Manganese', 'Zinc', 'Selenium', 'Vitamin A', 'Vitamin D', 'Vitamin E', 'Vitamin B1 (thiamin)', 'Vitamin B2 (riboflavin)', 'Forage', 'Concentrate', 'Forage to concentrate ratio'],
  es: ['Materia seca', 'Energía digestible', 'Proteína bruta', 'Lisina', 'Calcio', 'Fósforo', 'Sodio', 'Cloro', 'Potasio', 'Magnesio', 'Azufre', 'Cobalto', 'Cobre', 'Yodo', 'Hierro', 'Manganeso', 'Zinc', 'Selenio', 'Vitamina A', 'Vitamina D', 'Vitamina E', 'Vitamina B1 (tiamina)', 'Vitamina B2 (riboflavina)', 'Forraje', 'Concentrado', 'Relación forraje/concentrado'],
};
const equinos = {
  id: 'equinos', Engine: Equinos, book: 'engine/equinos.json', sheet: null, hash: 'eq',
  store: 'ppfr-equinos-v1', saved: 'ppfr-equinos-saved',
  GROUPS: EQ_GROUPS, CALCS: Object.fromEntries(EQ_GROUPS.flatMap((g) => g.cols).map((set) => [set, EQ_SHARE])), keepCalc: true,
  DEFAULT_SET: 'L7', // the saved workbook: example 3
  groupOf: eqGroupOf, isDaily: () => true,
  familyOf(set) { const k = eqCat(set); return eqGroupOf(set).id === 'ex' ? EQ_EX_FAM[k] : k < 2 ? 'adult' : k < 7 ? 'mare' : k < (eq07(set) ? 11 : 10) ? 'work' : 'grow'; },
  setLabel(set, get, L, locale) { // growing horses: with their present weight, which stands three rows above the table
    const k = eqCat(set), { col, row } = split(set);
    return eqGroupOf(set).id === 'ex' ? L.examples[k] : (eq07(set) ? L.cats07 : L.cats)[k] + (k > (eq07(set) ? 10 : 9) && get ? ` · ${num(get(col + (row - 3))).toLocaleString(locale)} kg` : '');
  },
  groupInLabel: (set) => eqGroupOf(set).id !== 'ex',
  savedName: (label, get, L, fmt) => `${label} · ${fmt(num(get('Nutrientes', 'C4')), 0)} kg`,
  famTag: { adult: 'orange', mare: 'pink', work: 'blue', grow: 'green' },
  source: (get, set) => (eqGroupOf(set).id === 'ex' || eq07(set) ? 'NRC, 2007' : 'NRC, 1989'),
  notInExcel: eq07,
  setNote(set, L) { // what the reprint of the 2007 tables does not give, and where the figure is an approximation
    const k = eqCat(set);
    return eq07(set) ? L.note07 + (L.approx07[k === 1 ? 'stallion' : k > 1 && k < 5 ? 'pregnant' : k === 6 ? 'late' : k === 9 && eqGroupOf(set).id !== 'w500n' ? 'heavy' : ''] ?? '') : eqGroupOf(set).id === 'ex' ? '' : L.fewMinerals;
  },
  unit: 'kg', defMax: 100, priceScale: 1, nutOff: 1, atMean: ['G'], limitsFollowDiet: true, noSettings: true, noIntake: true, herd: true, maxIngs: 39, batchCell: 'E5',
  blank: EQ_BLANK, isFeed: (i) => i > 2 && !HORSE.LEFT_OUT.has(i),
  lib(get) { // drop-down $B$53:$B$622 (index 1 = row 53): the named rows
    const out = [];
    for (let i = 3; i <= 377; i++) if (!HORSE.LEFT_OUT.has(i) && trim(get('Ingredientes', 'B' + (52 + i)))) out.push(i);
    return out;
  },
  ingName: (get, index, lang) => HORSE.feedName(index, lang) ?? trim(get('Ingredientes', 'B' + (52 + index))),
  libMax: (get, index) => get('Ingredientes', 'E' + (52 + index)) ?? 100,
  rowOf: (index) => 52 + index, free: [378, 570], nutSlots: Array.from({ length: 14 }, (_, i) => 34 + i), nutMax: true, // (the saved Solver holds the spare rows with a minimum only)
  nutName: (get, fr, lang) => EQ_NUT[lang][fr - 8],
  shown(get, fr) { // the ratio itself, instead of the kg of forage beyond it (see useForage)
    if (fr !== 33) return undefined;
    const V = num(get('Formular', 'J31')), C = num(get('Formular', 'J32'));
    return [num(get('Nutrientes', 'C32')), C > 1e-9 ? V / C : '—', 0];
  },
  noMax: (get, fr) => fr > 28 && fr < 34, // the workbook shows a figure there, but its Solver does not hold it
  total: (get) => num(get('Formular', 'E48')), // as fed
  nutRows: [8, 47], perKgFeed: false, skipCost: [],
  chartRows: [[4, 29], [4, 29], [4, 29], [4, 29]], chartOff: 4, chartMaxRow: null, chartByList: true,
  chartLists: [[4, 5, 6, 7, 27, 28, 29], [8, 9, 10, 11, 12, 13, 14], [15, 16, 17, 18, 19, 20, 21], [22, 23, 24, 25, 26]],
  costUnit: (daily, L) => L.costDay,
  facts(cell, L, fmt) {
    const V = num(cell('Formular', 'J31')), C = num(cell('Formular', 'J32'));
    return [
      [L.bWeight, fmt(num(cell('Nutrientes', 'C4')), 0), 'kg'], [L.bGain, fmt(num(cell('Nutrientes', 'C3')), 2), 'kg'],
      [L.dmIntake, fmt(num(cell('Formular', 'J8')), 2), L.kgDay], [L.fedIntake, fmt(num(cell('Formular', 'E48')), 2), L.kgDay],
      [L.forageShare, fmt((V / (V + C)) * 100, 1), '%'], [L.costPer100, fmt(num(cell('Formular', 'E1')), 2), ''],
    ];
  },
  defaults: () => ({ minerals: [1, 1, 1, 1, 1] }), // no such choice in this workbook
  configure(p, st) {
    p.useRequirementColumn(st.set);
    p.useForage(st.calc[st.set].fShare);
    p.useIngredients(st.ingredients);
  },
  encode: () => ({}),
  decode: () => ({}),
};
// ---------- fish ----------
// Amounts in % of the feed, like the broilers'. 14 tables: Tabelas Brasileiras (2010), NRC (2011) and the older NRC ones.
const FI_GROUPS = [{ id: 'tb', cols: ['L', 'M', 'N'] }, { id: 'n11', cols: ['Q', 'P', 'R', 'S', 'O', 'T'] }, { id: 'n93', cols: ['G', 'J', 'K', 'H', 'I'] }];
const fiGroupOf = (col) => FI_GROUPS.find((g) => g.cols.includes(col));
const FI_FAM = { L: 'tilapia', M: 'tilapia', N: 'tilapia', Q: 'tilapia', G: 'tilapia', P: 'carp', J: 'carp', R: 'catfish', K: 'catfish', S: 'trout', H: 'trout', O: 'salmon', I: 'salmon', T: 'salmon' };
const listTo = (n, a = 0) => Array.from({ length: n }, (_, i) => a + i);
const peixes = {
  id: 'peixes', Engine: Peixes, book: 'engine/peixes.json', sheet: null, hash: 'px',
  store: 'ppfr-peixes-v1', saved: 'ppfr-peixes-saved',
  GROUPS: FI_GROUPS, CALCS: {}, DEFAULT_SET: 'N', // the saved workbook: tilapia from 100 g, Tabelas Brasileiras
  groupOf: fiGroupOf, familyOf: (col) => FI_FAM[col], isDaily: () => false,
  setLabel: (col, get, L) => L.sets[col],
  famTag: { tilapia: 'teal', carp: 'orange', catfish: 'green', trout: 'yellow', salmon: 'pink' },
  source: (get, col, L) => L.sources[fiGroupOf(col).id],
  setNote: (col, L) => (fiGroupOf(col).id === 'n11' ? L.noteFatty : ''), // the saved Solver leaves the fatty acid rows out
  unit: '%', defMax: 100, priceScale: 1, unitCol: 'F', noSettings: true, maxIngs: 25,
  isFeed: (i) => i > 1 && !FISH.LEFT_OUT.has(i),
  lib: (get) => listTo(141, 2).filter((i) => !FISH.LEFT_OUT.has(i) && trim(get('Ingredientes', 'B' + (38 + i)))),
  ingName: (get, index, lang) => FISH.feedName(index, lang) ?? trim(get('Ingredientes', 'B' + (38 + index))),
  libMax: (get, index) => get('Ingredientes', 'E' + (38 + index)) ?? 100,
  // What the workbook does not give for a feed, among what the table asks for: it counts as zero. Energy (H..L, one column per species), digestible protein (N), lysine (V).
  gaps(get, index, col, L) {
    if (index > 142 || FISH.ADDITIVES.has(index)) return []; // (an added feed is the user's own)
    const v = (c) => num(get('Ingredientes', c + (38 + index))), need = (row) => num(get('Nutrientes', col + row)) > 0, protein = v('M') > 1;
    const energy = ['H', 'I', 'J', 'K', 'L'].find((c, i) => need(7 + i));
    return [energy && !v(energy) && L.gapEnergy, need(13) && protein && !v('N') && L.gapProtein, protein && !v('V') && L.gapAmino].filter(Boolean);
  },
  rowOf: (index) => 38 + index, free: [143, 263], nutSlots: listTo(13, 80), nutMax: false, // the saved Solver holds the spare rows with a minimum only
  nutName: (get, fr, lang) => FISH.NUTRIENTS[lang][fr - 8],
  shown(get, fr) { // the workbook adds the feeds' own ratios up; the ratio of the feed is n-3 over n-6
    if (fr !== 77) return undefined;
    const n6 = num(get('Formular', 'J75'));
    return [num(get('Formular', 'I77')), n6 > 1e-9 ? num(get('Formular', 'J76')) / n6 : '—', 0];
  },
  noMax: () => true, // every maximum in the workbook is a placeholder (100%, 10,000)
  total: () => 100,
  nutRows: [8, 92], perKgFeed: false, skipCost: [],
  chartRows: Array(5).fill([4, 88]), chartOff: 4, chartMaxRow: null, chartByList: true,
  chartLists: [listTo(11, 4), listTo(14, 15), [...listTo(13, 29), 75], listTo(15, 42), listTo(18, 57)],
  defaults: () => ({ minerals: [1, 1, 1, 1, 1] }), // no such choice in this workbook
  configure(p, st) { p.useRequirementColumn(st.set); p.useIngredients(st.ingredients); },
  encode: () => ({}),
  decode: () => ({}),
};

// ---------- rabbits ----------
// the last three groups are not in the workbook (tools/coelhos-avestruz.mjs)
const RA_GROUPS = [{ id: 'all', cols: ['G', 'H', 'I', 'J'] }, { id: 'br19', cols: ['AB', 'AC'] }, { id: 'int10', cols: ['AD', 'AE', 'AF'] }, { id: 'pet10', cols: ['AG'] }];
const raGroupOf = (col) => RA_GROUPS.find((g) => g.cols.includes(col));
// what an added table does not ask for, by name; rows: the Formular rows to look at
const lacking = (rows, get, col, names) => rows.filter((fr) => !num(get('Nutrientes', col + (fr - 2)))).map((fr) => names[fr - 8].replace(/^Total | total$/, '').toLowerCase().replace(/(?<=^vitamina? ).*/, (v) => v.toUpperCase())).join(', ');
const NO_LIMIT = [100, 1000, 10000, 100000], placeholder = (get, fr) => NO_LIMIT.includes(num(get('Nutrientes', 'D' + (fr - 2)))); // the workbooks' figures for "no maximum"
const coelhos = {
  ...peixes, id: 'coelhos', Engine: Coelhos, book: 'engine/coelhos.json', hash: 'co',
  store: 'ppfr-coelhos-v1', saved: 'ppfr-coelhos-saved',
  GROUPS: RA_GROUPS, DEFAULT_SET: 'J', // the saved workbook: lactation
  groupOf: raGroupOf, familyOf: (col) => ({ G: 'grow', H: 'keep', I: 'gest', J: 'lac', AB: 'grow', AC: 'breed', AD: 'breed', AE: 'grow', AF: 'mixed', AG: 'keep' })[col], notInExcel: (col) => raGroupOf(col).id !== 'all',
  famTag: { grow: 'green', keep: 'blue', gest: 'orange', lac: 'pink', breed: 'pink', mixed: 'yellow' },
  source: (get, col, L) => L.sources[raGroupOf(col).id], gaps: undefined,
  setNote: (col, L, get, lang) => (raGroupOf(col).id === 'all' ? '' : `${L.notes[raGroupOf(col).id]} ${L.noteNoneNew.replace('{x}', lacking([12, 14, 17, 19, 20, 21, 23, 24, 25, 26, 28, 30, 40], get, col, RABBIT.NUTRIENTS[lang]))}`),
  unitCol: 'E', maxIngs: 24,
  fatLeast: true, isFeed: (i) => i > 1 && !RABBIT.LEFT_OUT.has(i),
  lib: (get) => listTo(185, 2).filter((i) => !RABBIT.LEFT_OUT.has(i) && get('Ingredientes', 'G' + (51 + i)) !== '?' && trim(get('Ingredientes', 'B' + (51 + i)))),
  ingName: (get, index, lang) => RABBIT.feedName(index, lang) ?? trim(get('Ingredientes', 'B' + (51 + index))),
  libMax: (get, index) => get('Ingredientes', 'E' + (51 + index)) ?? 100,
  rowOf: (index) => 51 + index, free: [187, 350], nutSlots: [78, 79, 80],
  nutName: (get, fr, lang) => RABBIT.NUTRIENTS[lang][fr - 8],
  shown: undefined, noMax: placeholder, // the workbook holds starch and copper only
  batchCell: 'D5', nutRows: [8, 80],
  chartOff: 3, chartLists: [[5, 6, 26, 27, ...listTo(8, 29)], listTo(13, 13), [...listTo(5, 7), ...listTo(8, 37)], listTo(5, 45), listTo(13, 50), [12, 28, ...listTo(12, 63)]],
  chartRows: Array(6).fill([5, 77]),
};

// ---------- ostrich and exotic birds (PPFR Avestruz and PPFR Aves) ----------
// top: the last nutrient row; off: Ingredientes row less the drop-down index; chart: Formular row less the Gráficos row.
const bird = ({ id, top, off, chart, extras, ...own }) => ({
  ...peixes, id, book: `engine/${id}.json`, store: `ppfr-${id}-v1`, saved: `ppfr-${id}-saved`,
  setNote(col, L, get, lang) { // what the table does not ask for: the formula has no minimum of it
    const asks = [11, 12, 15, ...listTo(13, 28), 60, 61, 62, 63, 64, 65, 67, ...listTo(13, 74)]; // available P, K, linoleic acid, total amino acids, minerals, vitamins
    const none = lacking(num(get('Nutrientes', col + 55)) ? asks.slice(1) : asks, get, col, BIRD.NUTRIENTS[lang]); // (55: a table in total phosphorus)
    return [none && (own.notInExcel?.(col) ? L.noteNone26 ?? L.noteNoneNew : L.noteNone).replace('{x}', none), own.noteFor?.(col, L)].filter(Boolean).join(' ');
  },
  isFeed: (i) => i > 1 && !BIRD.LEFT_OUT[id].has(i),
  lib: (get) => listTo(own.free[0] - 2, 2).filter((i) => !BIRD.LEFT_OUT[id].has(i) && trim(get('Ingredientes', 'B' + (off + i)))),
  ingName: (get, index, lang) => BIRD.feedName(id, index, lang) ?? trim(get('Ingredientes', 'B' + (off + index))),
  libMax: (get, index) => get('Ingredientes', 'E' + (off + index)) ?? 100,
  gaps(get, index, col, L) { // energy (G) and total lysine (AA) the workbook does not give: they count as zero
    if (index < 3 || index > 81) return [];
    const v = (c) => num(get('Ingredientes', c + (off + index)));
    return [!v('G') && L.gapEnergy, v('H') > 3 && !v('AA') && L.gapAmino].filter(Boolean);
  },
  rowOf: (index) => off + index,
  nutName: (get, fr, lang) => BIRD.NUTRIENTS[lang][fr - 8],
  shown(get, fr) { // the workbook's row adds up K + Cl; the ratio itself
    if (fr !== 73) return undefined;
    const Na = num(get('Formular', 'J72'));
    return [num(get('Formular', 'I73')), Na > 1e-9 ? num(get('Formular', 'J71')) / Na : '—', 0];
  },
  chartOff: chart, chartRows: Array(6).fill([8 - chart, top - chart]),
  chartLists: [[8, 9, ...listTo(6, 41), ...listTo(9, 48), 58, 59], listTo(25, 16), [...listTo(5, 10), 57, ...listTo(8, 60)], listTo(6, 68), listTo(13, 74), [15, 47, ...listTo(top - 86, 87)]].map((l) => l.map((fr) => fr - chart)),
  ...own,
});
// the last two groups are not in the workbook (tools/coelhos-avestruz.mjs)
const OS_GROUPS = [{ id: 'all', cols: ['G', 'H', 'I', 'J'] }, { id: 'za14', cols: ['BF', 'BG', 'BH', 'BI', 'BJ', 'BK', 'BL'] }, { id: 'ia97', cols: ['BM', 'BN', 'BO', 'BP', 'BQ'] }];
const osGroupOf = (col) => OS_GROUPS.find((g) => g.cols.includes(col));
const avestruz = bird({
  id: 'avestruz', hash: 'av', fatLeast: true, Engine: Avestruz, top: 97, off: 49, chart: 3,
  GROUPS: OS_GROUPS, DEFAULT_SET: 'I', // the saved workbook: finishing and maintenance
  groupOf: osGroupOf, familyOf: (col) => ({ G: 'start', H: 'grow', I: 'finish', J: 'breed', BF: 'start', BG: 'start', BH: 'grow', BI: 'finish', BJ: 'finish', BK: 'keep', BL: 'breed', BM: 'start', BN: 'grow', BO: 'finish', BP: 'keep', BQ: 'breed' })[col],
  notInExcel: (col) => osGroupOf(col).id !== 'all', noteFor: (col, L) => L.notes[osGroupOf(col).id],
  famTag: { start: 'yellow', grow: 'green', finish: 'orange', keep: 'blue', breed: 'pink' }, source: (get, col, L) => L.sources[osGroupOf(col).id],
  unitCol: 'E', maxIngs: 30, free: [183, 251], nutSlots: listTo(7, 98), nutRows: [8, 104],
  noMax: (get, fr) => fr !== 44 && placeholder(get, fr), // fat, 10%
});
const EX_GROUPS = Object.entries({ peru: 'G H J K L M O P Q R T U', japonesa: 'W X', bobwhite: 'Z AA AB', marreco: 'AD AE AF', pato: 'AH AI AJ', angola: 'AL AM AN', ganso: 'AP AQ AR', faisao: 'AT AU AV AW',
  // the NRC's 2026 tables, which are not in the workbook (tools/nrc-aves-2026.mjs)
  peru26: 'AZ BA BB BC BD BE BF BG', japonesa26: 'BH BI BJ', bobwhite26: 'BK BL BM', marreco26: 'BN BO BP', ganso26: 'BQ BR BS', faisao26: 'BT BU BV BW' }).map(([id, c]) => ({ id, cols: c.split(' ') }));
const ex26 = (col) => exGroupOf(col).id.endsWith('26');
const exGroupOf = (col) => EX_GROUPS.find((g) => g.cols.includes(col));
const exoticas = bird({
  id: 'exoticas', hash: 'ex', Engine: Exoticas, top: 92, off: 34, chart: 4,
  GROUPS: EX_GROUPS, DEFAULT_SET: 'G', // the saved workbook: turkeys, 0 to 4 weeks
  groupOf: exGroupOf, familyOf: (col) => exGroupOf(col).id.replace('26', ''), setLabel: (col, get, L) => `${L.g[exGroupOf(col).id]}, ${L.sets[col]}`, notInExcel: ex26,
  famTag: { peru: 'pink', japonesa: 'yellow', bobwhite: 'orange', marreco: 'teal', pato: 'blue', angola: 'purple', ganso: 'green', faisao: 'orange' },
  source: (get, col, L) => L.sources[ex26(col) ? 'nrc26' : exGroupOf(col).id === 'angola' ? 'own' : 'nrc'],
  noteFor: (col, L) => (exGroupOf(col).id === 'angola' ? L.noteCholine : ex26(col) ? L.noteNrc : ''),
  unitCol: 'F', maxIngs: 25, free: [163, 317], nutSlots: listTo(5, 93), nutRows: [8, 97], // this workbook has no spare nutrient: five rows added below its last one, as for beef
});

// ---------- mineral and vitamin supplements ----------
// Amounts in kg per kg of product, limits in %. The tables: the workbook's examples (Nutrientes, levels per kg of product), the user's own levels
// ("C", the column the workbook has for them) and, "a" + column, those of "Aves e Suínos" (levels per kg of feed, at the inclusion entered).
// off: Ingredientes row less the drop-down index; top: the last named nutrient row; own: the Nutrientes rows of the user's levels.
const supplement = ({ id, off, top, examples, birds, pigs, own: [a, b], ownRows = listTo(b - a + 1, a), units, ...rest }) => {
  const GROUPS = [{ id: 'ex', cols: examples }, { id: 'own', cols: ['C'] }, { id: 'aves', cols: span(...birds).map((c) => 'a' + c) }, { id: 'suinos', cols: span(...pigs).map((c) => 'a' + c) }];
  const groupOf = (set) => GROUPS.find((g) => g.cols.includes(set)), feed = (set) => set[0] === 'a';
  const incl = { sheet: 'Aves e Suínos', fields: [{ id: 'f_incl', cell: 'C6', min: 5, max: 1000, scale: 100, unit: '%' }] };
  const levels = { sheet: 'Nutrientes', fields: ownRows.map((r) => ({ id: 'n' + r, cell: 'C' + r, name: (lang) => SUPP.NUTRIENTS[id][lang][r - 7], min: 0, max: units[r - a] === 'g' ? 1000 : rest.most, exact: true, unit: units[r - a] })) };
  return {
    ...peixes, id, Engine: Suplemento, book: `engine/${id}.json`, store: `ppfr-${id}-v1`, saved: `ppfr-${id}-saved`,
    GROUPS, groupOf, CALCS: { C: levels, ...Object.fromEntries(GROUPS.slice(2).flatMap((g) => g.cols).map((c) => [c, incl])) },
    keepCalc: (from, to) => feed(from) && feed(to), calcTitle: (set, L) => (feed(set) ? L.inclTitle : L.ownTitle),
    familyOf: (set) => ({ ex: rest.exampleFam, own: 'own' })[groupOf(set).id] ?? groupOf(set).id,
    famTag: { bov: 'green', aves: 'pink', suinos: 'yellow', own: 'blue' },
    setLabel: (set, get, L) => L.sets[set] ?? L.phases[groupOf(set).id][groupOf(set).cols.indexOf(set)],
    source: (get, set, L) => L.sources[groupOf(set).id], excelRef: (set) => (feed(set) ? `Aves e Suínos!${set.slice(1)}` : null),
    setNote: (set, L) => (feed(set) ? L.noteFeed : ''),
    unit: 'kg', limitUnit: '%', limitScale: 100, unitCol: 'E', maxIngs: 25,
    isFeed: (i) => i > 1 && !SUPP.LEFT_OUT[id].has(i),
    lib: (get) => listTo(rest.free[0] - 2, 2).filter((i) => !SUPP.LEFT_OUT[id].has(i) && trim(get('Ingredientes', 'B' + (off + i)))),
    ingName: (get, index, lang) => SUPP.feedName(id, index, lang) ?? trim(get('Ingredientes', 'B' + (off + index))),
    libMax: () => 100, rowOf: (index) => off + index, gaps: undefined, shown: undefined,
    nutSlots: listTo(41 - top, top + 1), nutMax: true, nutRows: [9, 41], skipCost: [8], // row 8: the kg of product, always 1
    nutName: (get, fr, lang) => SUPP.NUTRIENTS[id][lang][fr - 9],
    noMax: (get, fr) => fr <= top, // placeholders, 100 kg of an element per kg
    total: () => 1, chartOff: 4,
    facts(cell, L, fmt, set) {
      const kg = num(cell('Formular', 'K1')), pct = num(cell('Aves e Suínos', 'D6'));
      return [[L.costPerKg, fmt(kg, 4), ''], ...(feed(set) ? [[L.f_incl, fmt(pct, 2), '%'], [L.costFeed, fmt(kg * 10 * pct, 2), '']] : [])];
    },
    configure(p, st) {
      const c = st.calc[st.set];
      p.useRequirement(st.set, c?.f_incl);
      if (st.set === 'C') for (const f of levels.fields) p.set('Nutrientes', f.cell, c[f.id]);
      p.useIngredients(st.ingredients);
    },
    ...rest,
  };
};
const mineral = supplement({
  id: 'mineral', hash: 'mi', off: 45, top: 29, examples: ['R', 'Q'], birds: ['L', 'R'], pigs: ['W', 'AC'], exampleFam: 'bov',
  own: [8, 27], units: [...Array(7).fill('g'), ...Array(9).fill('mg'), 'UI', 'UI', 'mg', 'mg'], most: 1e6,
  DEFAULT_SET: 'R', free: [112, 205], // the saved workbook: example 2, cattle
  gaps: (get, i, set, L, lang) => (SUPP.GAPS[i] ? [SUPP.NUTRIENTS.mineral[lang][SUPP.GAPS[i]].toLowerCase()] : []),
  noMax: (get, fr) => fr <= 29 && fr !== 26 && fr !== 27, // vitamins A and D3: 1,000,000 IU per kg can be reached
  chartLists: [listTo(7, 6), listTo(8, 13), [21, 22, 23, 24, 25, 5]], chartRows: Array(3).fill([5, 25]),
});
const vitaminico = supplement({
  id: 'vitaminico', hash: 'vi', off: 43, top: 25, examples: ['Q'], birds: ['K', 'Q'], pigs: ['V', 'AB'], exampleFam: 'aves',
  own: [8, 22], units: ['UI', 'UI', 'UI', 'mg', 'mcg', ...Array(9).fill('mg'), 'g'], most: 1e9,
  DEFAULT_SET: 'Q', free: [60, 159], // the saved workbook: example 1, pre-starter broilers
  chartLists: [listTo(4, 6), listTo(9, 10), [19, 20, 21, 5]], chartRows: Array(3).fill([5, 21]),
});
// Both in one product: engine/minvit.json, written by tools/suplemento-completo.mjs from the two workbooks. Rows 9-29 as in the mineral one, 30-39 the
// vitamins it lacks; shown in the vitamin workbook's order: A, D3, E, K3, B12, biotin, B5, choline, folic acid, B6, niacin, B2, B1, C, antioxidant.
const VIT_ROWS = [26, 27, 28, ...listTo(7, 30), 25, 37, 38, 39, 29];
const minvit = supplement({
  id: 'minvit', Engine: SuplementoCompleto, hash: 'mv', off: 45, top: 39, examples: ['R'], birds: ['L', 'R'], pigs: ['W', 'AC'], exampleFam: 'bov', maxIngs: 40,
  own: [8, 37], ownRows: [...listTo(15, 8), ...VIT_ROWS.map((r) => r - 2)], units: [...Array(7).fill('g'), ...Array(9).fill('mg'), 'UI', 'UI', 'UI', 'mg', 'mg', 'mcg', ...Array(8).fill('mg')], most: 1e9,
  DEFAULT_SET: 'aL', notInExcel: () => true, setNote: (set, L) => `${L.noteMix}\n${set[0] === 'a' ? L.noteFeed : ''}`, free: [164, 205], gaps: mineral.gaps, nutList: [...listTo(16, 9), ...VIT_ROWS, 40, 41],
  chartLists: [listTo(7, 6), listTo(8, 13), [22, 23, 24, 26], [27, 28, 29, 30, 31, 32, 21, 33, 34], [35, 25, 5]], chartRows: Array(5).fill([5, 35]),
});
// ---------- Z-score feeds ----------
// Corn, soybean meal and corn gluten meal at a chosen probability of meeting the composition, as in the broiler workbook: tools/zscore.mjs writes
// them in the last empty rows of the other libraries. By species, the feeds they start from (library index). The fish are given the rows that have
// an energy for every species; rabbits (no energy for the gluten) and dairy profit (no gluten in the library) have two.
export const Z_FEEDS = {
  suinos: [56, 81, 62], poedeiras: [56, 81, 62], leite: [148, 170, 26], leitelucro: [23, 45], corte: [25, 47, 105], caes: [55, 80, 61], gatos: [55, 80, 61],
  equinos: [208, 230, 289], peixes: [3, 4, 2], coelhos: [43, 65], avestruz: [43, 65, 47], exoticas: [43, 65, 47],
};
const Z_ENERGY = { poedeiras: 'sd', avestruz: 'sd', exoticas: 'sd', caes: 'calc', gatos: 'calc' }; // the deviation is of the birds' energy; the pets' is worked out from the composition; the others' stays at the mean
// The supplements have the three ways of formulating too, with coefficients of variation instead of those feeds (js/zscore.js).
const withCv = (S) => {
  const cv = (st) => (st.risk.cv === undefined ? { ...st, risk: { ...st.risk, cv: RISK_CV } } : st);
  return {
    ...S, zFeeds: [], cvs: S.id === 'vitaminico' ? {} : SUPP.CVS, sdRows: listTo(S.nutSlots[0] - (S.id === 'vitaminico' ? 11 : 10), 10), // the named nutrients, less the dry matter and the inert carrier
    defaults: (get) => cv({ ...S.defaults(get), risk: { ...RISK } }), upgrade: (st) => cv(withRisk(st)),
    encode: (st) => ({ ...S.encode(st), ...riskLink(st) }),
    decode(d) { const s = S.decode(d), risk = linkRisk(d); return s && risk && cv({ ...s, risk }); },
  };
};
const withZ = (S) => {
  const feeds = Z_FEEDS[S.id];
  if (S.Engine.prototype instanceof Suplemento || S.Engine === Suplemento) return withCv(S);
  if (!feeds) return S;
  const first = S.free[1] - feeds.length + 1, from = (i) => feeds[i - first], cell = (k) => 'B' + (2 + k), probs = (get) => feeds.map((_, k) => get('Z-score', cell(k)));
  const orBase = (f) => f && ((get, index, ...a) => f(get, from(index) ?? index, ...a));
  return {
    ...S, probRange: [1, 99], zEnergy: Z_ENERGY[S.id] ?? 'mean', zFeeds: feeds.map((f, k) => [f, first + k]),
    lib: (get) => [...S.lib(get).filter((i) => i < first), ...feeds.map((_, k) => first + k)],
    ingName: (get, index, lang) => (from(index) ? `${S.ingName(get, from(index), lang).trim()} · Z-score` : S.ingName(get, index, lang)),
    libMax: orBase(S.libMax), gaps: orBase(S.gaps),
    defaults: (get) => ({ ...S.defaults(get), prob: probs(get), risk: { ...RISK } }), upgrade: withRisk,
    configure(p, st) { S.configure(p, st); st.prob?.forEach((v, k) => p.set('Z-score', cell(k), v)); },
    encode: (st) => ({ ...S.encode(st), ...(st.prob ? { z: st.prob } : {}), ...riskLink(st) }),
    decode(d) { // links made before the Z-score have none: the page keeps its own
      const s = S.decode(d), risk = linkRisk(d), b = s && risk && { ...s, risk };
      if (!b || d.z == null) return b;
      return Array.isArray(d.z) && d.z.length === feeds.length && d.z.every((v) => okNum(v, 1, 99)) ? { ...b, prob: d.z } : false;
    },
  };
};
export const SPECIES = Object.fromEntries(Object.entries({ suinos, frango, lucro, poedeiras, leite, leitelucro, corte, caes, gatos, equinos, peixes, coelhos, avestruz, exoticas, mineral, vitaminico, minvit }).map(([id, S]) => [id, { ...withZ(S), examplePrices: EXAMPLE_PRICES[id] }]));
export { okNum, okCalc, okProfit };
