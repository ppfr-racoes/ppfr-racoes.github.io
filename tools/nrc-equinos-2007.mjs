// Writes the NRC 2007 horse tables into engine/equinos.json, beside the workbook's own (run again after any change here):
//   node tools/nrc-equinos-2007.mjs
// Energy, protein, lysine, calcium and phosphorus: as printed (tests/fixtures/nrc-equinos-2007.json), with the misprints below corrected.
// The other minerals and the vitamins are not in that reprint. They come from the NRC's own factors, as quoted by the open sources named at
// each line, and reproduce the tables those sources print for 500 kg horses and the workbook's three complete examples (test part 23).
import { readFileSync, writeFileSync } from 'fs';
import { colNum, colStr } from '../engine/xl.js';

const file = new URL('../engine/equinos.json', import.meta.url), json = JSON.parse(readFileSync(file)), N = json.sheets.Nutrientes;
const { tables, heavy500 } = JSON.parse(readFileSync(new URL('../tests/fixtures/nrc-equinos-2007.json', import.meta.url)));
const FIRST = 'IM', ROW = 58; // the workbook's sheet ends at IK; same rows as its own blocks: title, gain and weight above, then 23 minima and maxima

// Each of these departs from the four other adult weights, whose figures are proportional to weight: [weight, category, column, value]
export const FIXES = [
  [200, 'maintenance', 3, 252], [200, 'maintenance', 4, 11], // 216 and 9: 1.08 g of protein per kg, the others 1.26
  [200, 'lactation3', 6, 15], // 12
  [200, 'lactation4', 3, 532], [200, 'lactation4', 5, 16], // 506 and 15: the figures of the sixth month
  [400, 'moderate', 5, 28], // 26: 6.5 g of calcium per 100 kg, the four others 7
  [600, 'grow12', 1, 0.54], // 22.5, the energy repeated
];
// title; dry matter that sets the trace minerals, and the most the horse eats, % of body weight
const CATS = {
  maintenance: ['Cavalo adulto em Mantença', 2, 2.5], stallion: ['Garanhão em cobertura', 2, 2.5],
  pregnant9: ['Éguas gestantes com 9 meses', 2, 2.5], pregnant10: ['Éguas gestantes com 10 meses', 2, 2.5], pregnant11: ['Éguas gestantes com 11 meses', 2, 2.5],
  lactation3: ['Éguas lactantes até 3 meses', 2.5, 3], lactation4: ['Éguas lactantes com mais de 3 meses', 2.5, 3],
  light: ['Trabalho leve', 2, 2.5], moderate: ['Trabalho moderado', 2.25, 2.5], heavy: ['Trabalho intenso', 2.5, 3], veryHeavy: ['Trabalho muito intenso', 2.5, 3],
  grow4: ['Potros de 4 meses', 2.5, 3.5], grow6: ['Potros de 6 meses', 2.5, 3.5], grow12: ['Potros de 12 meses', 2.5, 3],
  grow18: ['Potros de 18 meses, sem treino', 2.5, 3], train18: ['Potros de 18 meses, em treino', 2.5, 3], grow24: ['Potros de 24 meses, sem treino', 2.5, 3], train24: ['Potros de 24 meses, em treino', 2.5, 3],
};
const SWEAT = { stallion: 0.0025, light: 0.0025, moderate: 0.005, heavy: 0.01, veryHeavy: 0.02, train18: 0.005, train24: 0.005 }; // kg per kg of weight; stallions as light work, whose calcium and phosphorus they share
const sig = (x) => +x.toPrecision(3);

// kg: adult weight; w: present weight; g: gain. Amounts per day: g to sulfur, then mg, IU, mg
export function others(cat, kg, w, g) {
  const grow = /^(grow|train)/.test(cat), train = /^train/.test(cat), preg = /^preg/.test(cat), lact = /^lact/.test(cat), work = cat in SWEAT && !grow;
  const bw = grow ? w : kg, dm = bw * CATS[cat][1] / 100, sweat = bw * (SWEAT[cat] ?? 0);
  const lvl = { stallion: 0, light: 0, moderate: 1, heavy: 2, veryHeavy: 3 }[cat];
  return {
    // SLU (stud.epsilon.slu.se/2898), table 7
    Na: bw * (preg ? 0.022 : cat === 'lactation3' ? 0.02 + 0.032 * 0.17 : cat === 'lactation4' ? 0.02 + 0.026 * 0.14 : 0.02) + g + 3.1 * sweat,
    // Lisbon (work); Standlee, 46 g at 500 kg (lactation); dvm360 (foals to 12 months); the workbook's examples 2 and 3 (pregnancy, older foals)
    Cl: bw * (lact ? 0.092 : cat === 'grow4' || cat === 'grow6' ? 0.093 : cat === 'grow12' ? 0.085 : grow ? 0.0825 : 0.08) + 5.3 * sweat,
    // Oklahoma State, third month of lactation; dvm360 (gain); Lisbon (work)
    K: bw * (lact ? 0.092 : 0.05) + 3 * g + 2.8 * sweat,
    // KER (lactation), dvm360 (gain), Lisbon (work), examples 2 and 3 (pregnancy, training)
    Mg: train ? 0.03 * bw : bw * (cat === 'lactation3' ? 0.022 : cat === 'lactation4' ? 0.017 : preg ? 0.0152 : work ? [0.019, 0.023, 0.03, 0.03][lvl] : 0.015) + 1.25 * g,
    S: 1.5 * dm, Co: 0.05 * dm, // Merck and Lisbon, per kg of dry matter, as iodine, iron, manganese, zinc and selenium
    Cu: bw * (grow || lact || preg ? 0.25 : work ? [0.2, 0.225, 0.25, 0.25][lvl] : 0.2), // KER (mares, foals), Lisbon (work)
    I: (preg ? 0.4 : 0.35) * dm, Fe: (grow || preg || lact ? 50 : 40) * dm, Mn: 40 * dm, Zn: 40 * dm, Se: 0.1 * dm,
    A: bw * (preg || lact ? 60 : work || grow ? 45 : 30), // Oklahoma State, and the reprint for 500 to 900 kg (it gives up to 15 % more to some lighter horses, 5 % less to others)
    D: bw * (cat === 'grow4' || cat === 'grow6' ? 20 : grow ? 17.4 : 6.6), // Oklahoma State; to 6 months 800 IU per kg of dry matter (KER)
    E: bw * (preg ? 1.6 : work ? 0.8 * CATS[cat][1] : grow || lact ? 2 : 1), // Oklahoma State; 80 IU per kg of dry matter (KER)
    B1: bw * (work ? [0.06, 0.0926, 0.125, 0.125][lvl] : grow || lact ? 0.075 : 0.06), // Lisbon (work, maintenance), 3 mg per kg of dry matter (Merck)
    B2: bw * (work ? [0.04, 0.045, 0.05, 0.05][lvl] : grow || lact ? 0.05 : 0.04),
  };
}

for (const a in N) if (colNum(a.replace(/\d+/, '')) >= colNum(FIRST)) delete N[a]; // what an earlier run wrote
let c = colNum(FIRST);
for (const kg of [200, 400, 500, 600, 900]) for (const [cat, [title, , most]] of Object.entries(CATS)) {
  // heavy work is printed for 500 kg only; the work tables of the other weights are proportional to it
  const row = cat === 'heavy' ? heavy500.row.map((x, i) => (i === 2 ? Math.round(x * kg / 50) / 10 : i === 1 ? 0 : Math.round(x * kg / 500))) : [...tables[kg][cat]];
  for (const [k, t, i, v] of FIXES) if (k === kg && t === cat) row[i] = v;
  const [w, g, DE, CP, Lys, Ca, P] = row, o = others(cat, kg, w, g), eats = sig(w * most / 100), lo = colStr(c), hi = colStr(c + 1);
  const min = [0, DE, CP, Lys, Ca, P, ...['Na', 'Cl', 'K', 'Mg', 'S', 'Co', 'Cu', 'I', 'Fe', 'Mn', 'Zn', 'Se', 'A', 'D', 'E', 'B1', 'B2'].map((k) => sig(o[k]))];
  // the workbook's maxima, which only mark "no limit": raised where a large horse needs near as much. Iron and manganese: 500 and 400 mg per kg of dry matter (Canadian Food Inspection Agency)
  const max = min.map((m, k) => (k === 0 ? eats : k === 14 ? 500 * eats : k === 15 ? 400 * eats : Math.max({ 2: 10000, 18: 100000, 19: 10000, 20: 10000 }[k] ?? 1000, 2 * m)));
  const put = (a, v) => { N[a] = [v, null]; N[a][1] = v; };
  put(lo + (ROW - 5), title); put(lo + (ROW - 4), g); put(lo + (ROW - 3), w); put(lo + (ROW - 1), 'Mínimo'); put(hi + (ROW - 1), 'Máximo');
  min.forEach((m, k) => { put(lo + (ROW + k), m); put(hi + (ROW + k), max[k]); });
  c += 2;
}
writeFileSync(file, JSON.stringify(json));
console.log((c - colNum(FIRST)) / 2, 'tables,', FIRST, 'to', colStr(c - 1));
