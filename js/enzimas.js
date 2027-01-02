// Enzymes on the market, ready to add to the list (js/rendimentos.js, "market"): what the makers' tables, or the published trials, say that each releases in the feed.
// Only figures read in the source itself are here. Each becomes an ingredient of the person's own with a response curve { mk: key }; the part of the key before the
// hyphen is the kind, and a formula takes one of each kind at most (js/run.js). g: what is released per kg of feed, in g (energy in kcal): a figure holds for the
// dose d alone; a text is an equation in the dose, which then goes from d to top. act: units per g, where the source gives it.
// from: 'maker' (the maker's own table, as cited by src), 'sum' (the makers' data put together by src), 'trial' (a trial), 'use' (usual in the industry).
export const SRC = {
  ksu: ['Kansas State University, Phytase in Swine Diets (KSU Phytase Calculator)', 'https://www.asi.k-state.edu/extension/swine/swinenutritionguide/pdf/GN12factsheetPhytase.pdf'],
  sun: ['Kim et al., Translational Animal Science, 2024', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10787351/'],
  mic: ['Navales et al., Translational Animal Science, 2026', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12874884/'],
  wen: ['Wensley et al., Translational Animal Science, 2020', 'https://doi.org/10.1093/tas/txaa034'],
  qbb: ['Freitas, UFMS, 2021', 'https://posgraduacao.ufms.br/portal/trabalho-arquivos/download/9388'],
  nat: ['Saccomani, USP, 2018', 'https://teses.usp.br/teses/disponiveis/74/74131/tde-23112018-103210/publico/DO8464465COR.pdf'],
  iff: ['Applied Sciences, 2026, 16, 2862', 'https://www.mdpi.com/2076-3417/16/6/2862'],
  gol: ['Park et al., Poultry Science, 2024', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11234048/'],
  uft: ['Silva, UFT, 2019', 'https://repositorio.uft.edu.br/bitstream/11612/6055/1/Valqu%C3%ADria%20Sousa%20Silva%20-%20Disserta%C3%A7%C3%A3o.pdf'],
  pro: ['Gomides, UFG, 2018', 'https://repositorio.bc.ufg.br/tedeserver/api/core/bitstreams/c648d55a-5578-4d06-8ce0-2ddf1fdfa19b/content'],
  cib: ['Carneiro, UFG, 2017', 'https://repositorio.bc.ufg.br/tedeserver/api/core/bitstreams/9678b5fa-e6dd-4a46-846f-0636acca4dfa/content'],
  hon: ['Hong et al., Journal of Animal Science and Technology, 2025', 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12159696/'],
  man: ['Hickmann et al., Frontiers in Veterinary Science, 2021', 'https://www.frontiersin.org/journals/veterinary-science/articles/10.3389/fvets.2021.732253/full'],
};
// Swine: the makers' data give the FTU for each 0.01% of digestible P released; A·x/(B + x) goes through them within 0.0011 points. Available P = digestible / 0.88, as in the same table.
const ksu = (key, name, a, b, d, top, act) => ({ key, name, u: 'act', un: key === 'fit-hip' ? 'FYT' : 'FTU', act, d, top, from: 'sum', src: 'ksu', g: { pd: `${a}*x/(${b}+x)`, p: `${+(a / 0.88).toPrecision(4)}*x/(${b}+x)` } });
const trial = (key, name, src, a, b, share) => ({ key, name, u: 'act', un: 'FTU', d: 250, top: 2000, from: 'trial', src, g: { p: `${a}*x/(${b}+x)`, pd: `${+(a * share).toPrecision(4)}*x/(${b}+x)` } });
const AA = ['lys', 'met', 'mc', 'thr', 'trp', 'arg', 'val', 'ile', 'leu'], aas = (v, k = 1) => Object.fromEntries(AA.flatMap((a, i) => (v[i] ? [[a, +(v[i] * k).toPrecision(6)]] : [])));
const PHASES = [['a', [1, 10]], ['b', [11, 21]], ['c', [22, 35]], ['d', [36, 42]]];
const gold = [[90, 6.6, [0.31, 0.19, 0.37, 0.33, 0.06, 0.35, 0.33, 0.3, 0.56]], [80, 6.32, [0.3, 0.18, 0.35, 0.31, 0.06, 0.35, 0.32, 0.28, 0.54]], [76, 5.89, [0.27, 0.16, 0.32, 0.29, 0.05, 0.33, 0.28, 0.26, 0.5]], [76, 6.06, [0.3, 0.17, 0.34, 0.21, 0.05, 0.34, 0.29, 0.27, 0.52]]];
const xap = [[98, [0.35, 0.09, 0.25, 0.32, 0.1]], [98.9, [0.35, 0.09, 0.25, 0.31, 0.09]], [102.9, [0.34, 0.09, 0.24, 0.29, 0.09]], [98.3, [0.34, 0.09, 0.25, 0.3, 0.09]]];
const proact = [[4405, [192, 105, 273, 299, 17, 236, 196, 164, 96]], [3890, [176, 90, 242, 275, 15, 191, 179, 144, 89]], [3124, [146, 75, 173, 197, 8, 142, 124, 108, 67]]]; // % of the product, used at 200 g/t
const BROILER = [
  { key: 'fit-qbl', name: 'Quantum Blue', u: 'act', un: 'FTU', act: 5000, d: 500, top: 1500, from: 'maker', src: 'qbb', g: { p: '-3e-7*x^2 + 0.00135*x + 0.9', ca: '-4e-7*x^2 + 0.0016*x + 0.95', na: '-4e-8*x^2 + 0.00026*x + 0.23' } },
  ...PHASES.map(([k, days], i) => ({ key: 'fit-gold' + k, name: 'Axtra PHY GOLD', days, u: 'act', un: 'FTU', d: 1000, from: 'maker', src: 'iff', g: { me: gold[i][0], cp: gold[i][1], p: 2.19, ca: 2.11, ...aas(gold[i][2]) } })),
  { key: 'fit-nate', name: 'Natuphos E', u: 'act', un: 'FTU', act: 10000, d: 750, from: 'maker', src: 'nat', g: { me: 84.8, cp: 3.6, p: 1.84, ca: 2.06, na: 0.02, lys: 0.06, mc: 0.19 } },
  { key: 'xil-eco', name: 'Econase XT', u: 'act', un: 'BXU', act: 160000, d: 16000, from: 'maker', src: 'qbb', g: { me: 75 } },
  { key: 'xil-hong', name: null, u: 'act', un: 'U', d: 1500, top: 4000, from: 'trial', src: 'hon', g: { me: '-1.58222e-6*x^2 + 0.02926*x + 25.78' } },
  ...PHASES.map(([k, days], i) => ({ key: 'mix-xap' + k, name: 'Axtra XAP', days, u: 'gt', d: 100, from: 'maker', src: 'iff', g: { me: xap[i][0], ...aas(xap[i][1]) } })),
  ...proact.map(([cp, v], i) => ({ key: 'pro-act' + 'abc'[i], name: 'Ronozyme ProAct', phase: i, u: 'gt', d: 200, from: 'maker', src: 'pro', g: { cp: cp / 500, ...aas(v, 1 / 500) } })),
  { key: 'pro-cib', name: 'Cibenza DP100', u: 'gt', d: 250, from: 'maker', src: 'cib', g: { me: 24.32325, cp: 6.68, ...aas([133, 36, 88, 113, 40, 184, 103, 103, 215], 1 / 400) } },
  { key: 'man-hemb', name: 'Hemicell HT', u: 'gt', d: 300, from: 'use', src: 'man', g: { me: 45 } },
];
const LIST = {
  suinos: [
    ksu('fit-gold', 'Axtra PHY GOLD', 3.06, 532.7, 130, 590), ksu('fit-gra', 'GraINzyme', 2.4, 1498.3, 500, 3000), ksu('fit-nate', 'Natuphos E', 2.896, 710, 190, 880, 10000), ksu('fit-opt', 'OptiPhos Plus', 2.104, 442.1, 180, 1410),
    ksu('fit-qbl', 'Quantum Blue', 2.408, 415.6, 140, 830, 5000), ksu('fit-hip', 'Ronozyme HiPhos', 1.849, 420.1, 200, 1820), ksu('fit-smi', 'Smizyme TS G5', 1.535, 249.2, 160, 1380, 2500),
    { key: 'fit-hipm', name: 'Ronozyme HiPhos', u: 'act', un: 'FYT', act: 2500, d: 1500, from: 'maker', src: 'wen', g: { ne: 8.6, pd: 1.46, p: 1.659, ca: 1.02, lys: 0.217, met: 0.003, mc: 0.086, thr: 0.224, trp: 0.056, ile: 0.122, val: 0.163 } },
    trial('fit-sun', 'Sunphase HT', 'sun', 3.6, 2330.25, 0.88), trial('fit-mic', 'Microtech', 'mic', 8.68, 9599.511, 0.935),
    { key: 'man-hema', name: 'Hemicell HT', stage: 'nursery', u: 'gt', d: 300, from: 'use', src: 'man', g: { me: 90 } }, { key: 'man-hemc', name: 'Hemicell HT', stage: 'finish', u: 'gt', d: 300, from: 'use', src: 'man', g: { me: 45 } },
  ],
  frango: BROILER,
  poedeiras: [
    { key: 'fit-gold', name: 'Axtra PHY GOLD', u: 'act', un: 'FTU', d: 500, from: 'maker', src: 'gol', g: { me: 61.46, cp: 5.33, p: 1.86, ca: 1.98, na: 0.18, lys: 0.23, mc: 0.24, thr: 0.2, trp: 0.03, val: 0.27 } },
    { key: 'fit-qbl', name: 'Quantum Blue', u: 'act', un: 'FTU', act: 10000, d: 1500, from: 'maker', src: 'uft', g: { me: 100, p: 1.5, ca: 1.6, na: 0.3, lys: 0.2 } },
  ],
};
// The library columns of each nutrient, as the workbook fills them for its own phytases (the digestible amino acids in the total ones too), and its unit: g/kg, or % in the broilers'.
const COLS = {
  suinos: { me: 'H', ne: 'BH', cp: 'I Q', ca: 'J', p: 'K', pd: 'L', na: 'O', lys: 'R CQ', met: 'S CR', mc: 'T CS', thr: 'U CT', trp: 'V CU', arg: 'W CV', val: 'Y CX', ile: 'Z CY', leu: 'AA CZ' },
  frango: { me: 'G', cp: 'H', ca: 'I', p: 'J CH', na: 'M', lys: 'Q DC', met: 'R DD', mc: 'S DE', thr: 'T DF', trp: 'U DG', arg: 'V DH', val: 'X DJ', ile: 'Y DK', leu: 'Z DL' },
  poedeiras: { me: 'H', cp: 'I', ca: 'J', p: 'K', na: 'M', lys: 'Q CW', met: 'R CX', mc: 'S CY', thr: 'T CZ', trp: 'U DA', arg: 'V DB', val: 'X DD', ile: 'Y DE', leu: 'Z DF' },
};
const kin = (S) => S.kin ?? S.id;
export const KINDS = ['fit', 'xil', 'man', 'pro', 'mix'], kindOf = (e) => e.key.split('-')[0];
export const enzymes = (S) => LIST[kin(S)] ?? [];
export const fixed = (c) => Object.values(c.eq).every((e) => !/x(?!p)/.test(e.t)); // the same release at any dose: the source gives one dose alone
// The response curve of one of them. act: units per g of the product at hand. A matrix for one dose holds from that dose on: more of it releases nothing more.
export function curveOf(S, e, index, act) {
  const k = kin(S), eq = {}; for (const [n, v] of Object.entries(e.g)) { const tenth = k === 'frango' && n !== 'me' && n !== 'ne', t = typeof v === 'number' ? String(+(tenth ? v / 10 : v).toPrecision(8)) : tenth ? `0.1*(${v})` : v; for (const col of COLS[k][n].split(' ')) eq[col] = { t, r: 1 }; }
  return { index, mk: e.key, u: e.u, ...(e.u === 'act' ? { act, un: e.un } : {}), min: e.d, max: e.top ?? 2 * e.d, eq };
}
