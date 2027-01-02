// Safety limits: how much of a nutrient, or of an ingredient, the feed may have before it harms the animal, and how little of some
// (fibre, above all) keeps it healthy. They are not the requirements: those stay in the tables of the workbooks.
// Every figure has its source, of two kinds: what the animal tolerates, or needs to stay healthy; and an official or recommended figure (OFFICIAL), more
// careful. The feed is at level 2 (out of the limit) when it is past all the figures there are and one of them is of the first kind; past any, at level 1.
//   basis: 'dm' the limit is of the dry matter; 88: of a feed with 88% of dry matter. Everything is compared, and shown, on the basis of the
//   species (BASIS): cattle, horses, dogs and cats on the dry matter, the others on a feed with 88%.
export const SRC = {
  nrc05: { y: 'NRC, 2005', t: 'National Research Council. Mineral Tolerance of Animals. 2nd rev. ed. Washington: National Academies Press, 2005. Table 2-1.', u: 'https://doi.org/10.17226/11309' },
  cfia: { y: 'CFIA, 2024', t: 'Canadian Food Inspection Agency. Tables of Maximum Nutrient Values for Feeds (Feeds Regulations, 2024).', u: 'https://inspection.canada.ca/en/animal-health/livestock-feeds/documents-incorporated-reference/tables-maximum-nutrient-values-feeds' },
  eu: { y: 'UE, 2002/32', t: 'European Union. Directive 2002/32/EC on undesirable substances in animal feed, Annex I (consolidated 28 Nov. 2019).', u: 'https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:02002L0032-20191128' },
  fediaf: { y: 'FEDIAF, 2025', t: 'FEDIAF. Nutritional Guidelines for Complete and Complementary Pet Food for Cats and Dogs. Brussels, 2025.', u: 'https://europeanpetfood.org/wp-content/uploads/2025/09/FEDIAF-Nutritional-Guidelines_2025-ONLINE.pdf' },
  fediafL: { y: 'UE (FEDIAF, 2025)', t: 'European Union legal maximum, as listed by FEDIAF. Nutritional Guidelines for Complete and Complementary Pet Food for Cats and Dogs. Brussels, 2025.', u: 'https://europeanpetfood.org/wp-content/uploads/2025/09/FEDIAF-Nutritional-Guidelines_2025-ONLINE.pdf' },
  fedrab: { y: 'FEDIAF, 2024', t: 'FEDIAF. Nutritional Guidelines for Feeding Pet Rabbits. Brussels, 2024.', u: 'https://europeanpetfood.org/wp-content/uploads/2024/11/FEDIAF-Nutritional-Guidelines-for-Feeding-Pet-Rabbits_NEW.pdf' },
  lebas04: { y: 'Lebas, 2004', t: 'Lebas F. Reflections on rabbit nutrition with a special emphasis on feed ingredients utilization. 8th World Rabbit Congress, Puebla, 2004, p. 686-736.', u: 'https://www.researchgate.net/publication/287407223_Reflections_on_rabbit_nutrition_with_a_special_emphasis_on_feed_ingredients_utilization' },
  lebas80: { y: 'PPFR (Lebas, 1980)', t: 'Lebas F., 1979/1980, in the original PPFR workbook for rabbits, sheet "Recomendações".' },
  nasem21: { y: 'NASEM, 2021', t: 'National Academies of Sciences, Engineering, and Medicine. Nutrient Requirements of Dairy Cattle. 8th rev. ed. 2021 (MSD Veterinary Manual).', u: 'https://www.msdvetmanual.com/multimedia/table/recommended-minimum-ndf-concentrations-based-on-proportion-of-ndf-coming-from-forage-sources' },
  msu: { y: 'NRC, 2000 (MSU)', t: 'National Research Council, 2000, in: Mississippi State University Extension. Publication P2489.', u: 'https://extension.msstate.edu/sites/default/files/document/2025-10/P2489_web.pdf' },
  psu: { y: 'Penn State', t: 'Penn State Extension. Ration Formulation for Growing Cattle.', u: 'https://extension.psu.edu/ration-formulation-for-growing-cattle' },
  psuUrea: { y: 'Penn State, 2025', t: 'Penn State Extension. Urea in Beef Cattle Rations. 2025.', u: 'https://extension.psu.edu/urea-in-beef-cattle-rations' },
  merckEq: { y: 'Merck/MSD', t: 'Merck Veterinary Manual. Feeding Practices in Horses and Other Equids.', u: 'https://www.merckvetmanual.com/management-and-nutrition/nutrition-horses/feeding-practices-in-horses-and-other-equids' },
  osu: { y: 'Oklahoma State', t: 'Oklahoma State University Extension. Minerals for Horses: Calcium and Phosphorus (AFS-3934).', u: 'https://extension.okstate.edu/fact-sheets/minerals-for-horses-calcium-and-phosphorus.html' },
  allium: { y: 'Merck/MSD', t: 'Merck Veterinary Manual. Garlic and Onion (Allium spp) Toxicosis in Animals.', u: 'https://www.merckvetmanual.com/toxicology/food-hazards/garlic-and-onion-allium-spp-toxicosis-in-animals' },
  sow: { y: 'Handbuch Tierschutz, 2025', t: 'Handbuch Tierschutzkontrollen (Germany, 2025), cited by EURCAW-Pigs.', u: 'https://edepot.wur.nl/702532' },
  book: { y: 'PPFR', t: 'Original PPFR workbooks, sheets "Níveis Práticos e Máximos" (swine) and "Níveis de inclusão" (poultry).' },
};

const OFFICIAL = new Set(['cfia', 'eu', 'fediafL', 'sow', 'lebas80']), SOFT = new Set(['CaP', 'Vol', 'EE']); // and nutrients whose figures are advice on feeding, not harm

// Where each program has each nutrient (rows of Formular). Units: macro-nutrients, fibre, fat and starch in %, trace elements in mg/kg, vitamins in IU/kg.
const pet = { dm: 30, Ca: 11, P: 12, Mg: 44, Mn: 45, Fe: 46, Cu: 47, Zn: 48, Se: 49, I: 51, A: 58, D: 59, LA: 32, Lys: 17, Arg: 22, Met: 18, Trp: 20 };
const birds = (o = {}) => ({ dm: 41, Ca: 10, P: 57, K: 12, Na: 13, Mg: 60, Mn: 61, Fe: 62, Cu: 63, Zn: 64, Se: 65, Co: 66, I: 67, A: 75, D: 76, E: 77, F: 87, Cr: 88, Pb: 89, Ni: 90, Cd: 91, V: 92, ...o });
export const ROWS = {
  suinos: { dm: 44, Ca: 11, P: 58, K: 15, Na: 16, CF: 50, S: 67, Mg: 68, Cu: 69, Fe: 70, Mn: 71, Se: 72, Zn: 73, I: 74, Co: 75, A: 79, D: 80, E: 81, F: 156, Cr: 158, Pb: 159, Ni: 160, Cd: 161, V: 162 },
  frango: { dm: 44, Ca: 10, P: 58, K: 13, Na: 14, Mg: 61, S: 62, Cu: 63, Fe: 64, Mn: 65, Se: 66, Zn: 67, I: 68, Co: 69, A: 74, D: 75, E: 76, F: 167, Cr: 169, Pb: 170, Ni: 171, Cd: 172, V: 173 },
  poedeiras: { dm: 44, Ca: 11, P: 58, K: 13, Na: 14, Mg: 59, S: 60, Cu: 61, Fe: 62, Mn: 63, Se: 64, Zn: 65, I: 66, Co: 67, A: 75, D: 76, E: 77, F: 161, Cr: 163, Pb: 164, Ni: 165, Cd: 166, V: 167 },
  leite: { dm: 8, CP: 10, NDF: 12, EE: 13, Ca: 14, P: 15, Mg: 16, Na: 17, K: 18, S: 19, Cu: 20, Zn: 21, Fe: 22, Mn: 23, I: 24, Co: 25, Se: 26, A: 27, D: 28, NNP: 32, Mo: 37 },
  leitelucro: { dm: 8, CP: 10, NDF: 12, EE: 13, Ca: 14, P: 15, Mg: 16, Na: 17, K: 18, S: 19, Cu: 20, Zn: 21, Fe: 22, Mn: 23, I: 24, Co: 25, Se: 26, A: 27, D: 28, NNP: 32 },
  corte: { dm: 8, CP: 10, Ca: 11, P: 12, NDF: 14, EE: 15, Mg: 16, Na: 17, K: 18, S: 19, Cu: 20, Zn: 21, Fe: 22, Mn: 23, I: 24, Co: 25, Se: 26, Mo: 28, NNP: 30, A: 37 },
  caes: pet, gatos: pet,
  equinos: { dm: 8, Ca: 12, P: 13, Na: 14, K: 16, Mg: 17, S: 18, Co: 19, Cu: 20, I: 21, Fe: 22, Mn: 23, Zn: 24, Se: 25, A: 26, D: 27, Vol: 31 },
  peixes: { dm: 8, P: 34, Mg: 37, Cu: 40, Fe: 41, Mn: 42, Se: 43, Zn: 44, I: 45, A: 55, D: 56, Co: 79 },
  coelhos: { dm: 29, Ca: 10, P: 11, K: 12, Na: 13, Starch: 32, CF: 33, NDF: 34, ADF: 35, Mg: 40, Mn: 41, Fe: 42, Cu: 43, Zn: 44, Se: 45, Co: 46, I: 47, A: 54, D: 55, E: 56 },
  avestruz: birds(), exoticas: birds(),
};
ROWS.lucro = ROWS.frango;
export const BASIS = (id) => (['leite', 'leitelucro', 'corte', 'equinos', 'caes', 'gatos'].includes(id) ? 100 : 88);
export const UNIT = (k) => (/^(Cu|Fe|Mn|Se|Zn|I|Co|Mo|F|Cr|Pb|Ni|Cd|V)$/.test(k) ? 'mg/kg' : /^(A|D|E)$/.test(k) ? 'UI/kg' : /^(CaP)$/.test(k) ? '' : '%');

// The maximums. NRC, 2005: of the dry matter. CFIA, 2024: of a feed with 88% of dry matter for swine, poultry and fish; of the dry matter for the others.
const NRC = {
  sw: { Ca: 1, P: 1, Mg: 0.24, S: 0.4, Cu: 250, Fe: 3000, Mn: 1000, Zn: 1000, I: 400, Co: 100, Se: 4, F: 150, Pb: 10, Cd: 10, Ni: 250, V: 10, Cr: 100 },
  grow: { Ca: 1.5, P: 1, Mg: 0.5, S: 0.4, Cu: 250, Fe: 500, Mn: 2000, Zn: 500, I: 300, Co: 25, Se: 3, F: 150, Pb: 10, Cd: 10, Ni: 250, V: 25, Cr: 500 },
  lay: { Ca: 5, P: 0.8, Mg: 0.75, S: 0.4, Cu: 250, Fe: 500, Mn: 2000, Zn: 500, I: 300, Co: 25, Se: 3, F: 150, Pb: 10, Cd: 10, Ni: 250, V: 5, Cr: 500 },
  cat: { Ca: 1.5, P: 0.7, Mg: 0.6, K: 2, S: 0.5, Cu: 40, Fe: 500, Mn: 2000, Zn: 500, I: 50, Co: 25, Se: 5, Mo: 5 },
  hor: { Ca: 2, P: 1, Mg: 0.8, S: 0.5, Cu: 250, Fe: 500, Mn: 400, Zn: 500, I: 5, Co: 25, Se: 5 },
  fish: { P: 1, Mg: 0.3, Cu: 100, Zn: 250, Se: 2 },
};
const sw = { Ca: 2, P: 1, Mg: 0.3, Na: 1.1, K: 3, S: 0.4, Co: 1, Cu: 125, I: 4, Fe: 750, Mn: 1000, Se: 1, Zn: 300, A: 20000, D: 3500, E: 2000 };
const ch = { Ca: 1.5, P: 1.2, Mg: 0.5, Na: 0.65, K: 2, S: 0.6, Co: 1, Cu: 125, I: 5, Fe: 500, Mn: 300, Se: 1, Zn: 250, A: 20000, D: 10000, E: 1000 };
const bf = { Ca: 2, P: 0.7, Mg: 0.6, Na: 1.8, K: 3, S: 0.5, Co: 5, Cu: 40, I: 10, Fe: 500, Mn: 200, Se: 1, Zn: 280, A: 33000, D: 4400 };
const fi = { P: 3.5, Mg: 0.3, Co: 3, Cu: 30, I: 70, Fe: 750, Mn: 150, Se: 4, Zn: 300, A: 25000, D: 10000 };
const CFIA = {
  sw, pig: { ...sw, Cu: 250, Mn: 125, Zn: 3000 }, ch, pre: { ...ch, Ca: 4, A: 25000 }, lay: { ...ch, Ca: 6, Mg: 0.75, I: 3, A: 25000, D: 6500 },
  tk: { ...ch, Ca: 2.5 }, tkl: { ...ch, Ca: 5, Mg: 0.75 }, bf, cow: { ...bf, Na: 1.2 }, calf: { ...bf, A: 65000, D: 7700 },
  lac: { ...bf, Na: 1.2, I: 2.5, Mn: 150, A: 25000 }, dry: { ...bf, K: 2, Mn: 250 }, heif: { ...bf, Mn: 100 },
  hor: { Ca: 3, P: 1, Mg: 0.8, Na: 2.4, K: 5, S: 0.5, Co: 5, Cu: 125, I: 5, Fe: 750, Mn: 300, Se: 1, Zn: 280, A: 16000, D: 4000 },
  fish: fi, trout: { ...fi, A: 100000, D: 60000 },
  rab: { Ca: 2, P: 1, Mg: 0.6, Na: 0.5, K: 2, Co: 1, Cu: 125, I: 10, Fe: 500, Mn: 150, Se: 1, Zn: 280, A: 35000, D: 2200, E: 2000 },
};
// What the original cattle workbooks (sheet "Minerais", NRC 1976 and 1996) give, shown beside the newer figures. % and mg/kg of the dry matter.
export const BOOK = { corte: { Mg: 0.4, Na: 6.5, Ca: 4.4, P: 1, K: 3, S: 0.4, Cu: 100, Zn: 500, Fe: 1000, Mn: 1000, I: 50, Co: 10, Se: 5 }, leite: { Mg: 0.4, K: 3, S: 0.4, Cu: 100, Zn: 500, Fe: 1000, Mn: 1000, I: 50, Co: 10, Se: 2 } };
BOOK.leitelucro = BOOK.leite;

// The stage of a table: what the limits depend on. It follows the groups of js/species.js.
const inCol = (S, set) => { const g = S.groupOf(set); return [g, g.cols.indexOf(set), g.cols.length]; };
export function stageOf(S, id, set, st = {}) {
  const [g, k, n] = inCol(S, set), G = g.id;
  if (id === 'suinos') {
    if (/^gest/.test(G) || G === 'nrc_g') return 'gest'; if (/^lac/.test(G) || G === 'nrc_lac') return 'lact';
    if (G === 'calc') { if (k >= n - 2) return k === n - 2 ? 'gest' : 'lact'; const w = Number(st.calc?.[set]?.[S.CALCS?.[set]?.fields.find((f) => /w|peso/i.test(f.id))?.id ?? '']); return w > 0 ? (w < 25 ? 'start' : w < 70 ? 'grow' : 'fin') : 'grow'; }
    if (/^leitoes|^nrc_l$/.test(G)) return 'start'; return n === 5 ? ['start', 'grow', 'grow', 'fin', 'fin'][k] : n === 4 ? ['grow', 'grow', 'fin', 'fin'][k] : ['grow', 'fin', 'fin'][k];
  }
  if (id === 'frango' || id === 'lucro') return G === 'calc' ? 'grow' : n === 6 || G === 'nrc' ? (k < 2 ? 'start' : 'grow') : 'grow';
  if (id === 'poedeiras') { const f = g.fam ?? G; return /^(la|lp|lt|sa|sp|st)$/.test(f) ? 'hen' : /^(mp|mt|cp)$/.test(f) ? 'lay' : /^(fl|fs|mr)$/.test(f) && k === n - 1 ? 'pre' : 'grow'; }
  if (id === 'leite' || id === 'leitelucro') return /^heifer/.test(G) ? 'heif' : /^dry/.test(G) || G === 'pre' ? 'dry' : 'lac';
  if (id === 'corte') return /^calf(23)?$/.test(G) ? 'calf' : /^cows/.test(G) && k === 0 || set === 'FA' ? 'cow' : 'beef';
  if (id === 'caes') return g.fam === 'grow' ? (set === 'I' ? 'early' : 'late') : g.fam === 'repro' ? 'early' : 'adult';
  if (id === 'gatos') return g.fam;
  if (id === 'peixes') return 'STOHI'.includes(set) ? 'trout' : 'fish';
  if (id === 'coelhos') return 'G AB AE'.split(' ').includes(set) ? 'grow' : 'H AG'.split(' ').includes(set) ? 'keep' : set === 'AF' ? 'single' : set === 'I' ? 'gest' : 'lact';
  if (id === 'avestruz') return 'J BL BQ'.split(' ').includes(set) ? 'lay' : 'grow';
  if (id === 'exoticas') { const egg = { T: 1, U: 1, X: 1, AB: 1, AF: 1, AJ: 1, AR: 1, AW: 1, BF: 1, BG: 1, BJ: 1, BM: 1, BP: 1, BS: 1, BW: 1 }[set]; return (/^peru/.test(G) ? 'tk' : /^(marreco|pato)/.test(G) ? 'duck' : 'bird') + (egg ? 'lay' : ''); }
  return 'all';
}

// The limits of a table: { key: { max: [[value, source, 1 when it is a careful figure], ...], min: [...] } }, each already on the basis of the species.
export function limitsOf(S, id, set, st) {
  const R = ROWS[id]; if (!R) return null;
  const B = BASIS(id), stage = stageOf(S, id, set, st), out = {};
  const put = (side, k, v, src, basis) => { if (k in R || k === 'CaP' || k === 'NNP') ((out[k] ??= {})[side] ??= []).push([+(v * B / basis).toPrecision(12), src, OFFICIAL.has(src) || SOFT.has(k) || (k === 'NDF' && id === 'coelhos') ? 1 : 0]); };
  const all = (t, src, basis) => { for (const k in t) put('max', k, t[k], src, basis); };
  const fowl = /^(frango|lucro|poedeiras|avestruz|exoticas)$/.test(id), lay = stage === 'hen' || /lay$/.test(stage), duck = /^duck/.test(stage), tk = /^tk/.test(stage);
  const nrc = id === 'suinos' ? 'sw' : fowl ? (lay ? 'lay' : 'grow') : /^(leite|leitelucro|corte)$/.test(id) ? 'cat' : id === 'equinos' ? 'hor' : id === 'peixes' ? 'fish' : null;
  const cf = id === 'suinos' ? (stage === 'start' ? 'pig' : 'sw') : fowl ? (tk ? (lay ? 'tkl' : 'tk') : lay ? 'lay' : stage === 'pre' ? 'pre' : 'ch') : { lac: 'lac', dry: 'dry', heif: 'heif', beef: 'bf', cow: 'cow', calf: 'calf' }[stage] ?? (id === 'equinos' ? 'hor' : id === 'peixes' ? stage : id === 'coelhos' ? 'rab' : null);
  if (nrc) { const t = { ...NRC[nrc], ...(duck ? { Cu: 100 } : {}) }; if (stage === 'pre') delete t.Ca; all(t, 'nrc05', 100); } // the last weeks before laying take more calcium than a growing bird
  if (cf) all(CFIA[cf], 'cfia', /^(suinos|peixes)$/.test(id) || fowl ? 88 : 100);
  if (id === 'suinos' || fowl) { put('max', 'F', id === 'suinos' ? 100 : stage === 'start' ? 250 : 350, 'eu', 88); put('max', 'Pb', 5, 'eu', 88); put('max', 'Cd', 0.5, 'eu', 88); }
  const at = (side, src, basis, t) => { for (const k in t) for (const v of [].concat(t[k])) put(side, k, v, src, basis); };
  if (stage === 'gest' && id === 'suinos') at('min', 'sow', 88, { CF: 8 });
  if (id === 'coelhos') { // Lebas (2004): feeds as they are; after weaning more lignocellulose and less starch than later on
    if (stage === 'grow') { at('min', 'lebas04', 88, { ADF: [19, 17], NDF: 31 }); at('max', 'lebas04', 88, { Starch: [14, 20] }); at('min', 'lebas80', 88, { CF: 14 }); }
    if (stage === 'keep') { at('min', 'fedrab', 88, { ADF: 17, NDF: 30, CF: 14 }); at('max', 'fedrab', 88, { Starch: [20, 25] }); }
    if (stage === 'single') { at('min', 'lebas04', 88, { ADF: 16, NDF: 31 }); at('max', 'lebas04', 88, { Starch: 16 }); at('min', 'lebas80', 88, { CF: 14 }); }
    if (stage === 'gest' || stage === 'lact') { at('min', 'lebas04', 88, { ADF: 13.5, NDF: 30 }); at('max', 'lebas04', 88, { Starch: 20 }); at('min', 'lebas80', 88, { CF: stage === 'gest' ? 14 : 12 }); }
  }
  if (stage === 'lac') at('min', 'nasem21', 100, { NDF: 25 });
  if (id === 'corte' && stage !== 'calf') { at('min', 'msu', 100, { NDF: [20, 8] }); at('max', 'psu', 100, { EE: [6, 7] }); }
  if (nrc === 'cat') at('max', 'psuUrea', B, { NNP: 33.3 }); // share of the crude protein
  if (id === 'equinos') { at('min', 'merckEq', 100, { Vol: 50 }); at('min', 'osu', B, { CaP: 1 }); at('max', 'osu', B, { CaP: 6 }); }
  if (id === 'caes' || id === 'gatos') {
    const grow = stage === 'early' || stage === 'late' || stage === 'grow';
    at('max', 'fediafL', 100, { Cu: 28, I: 11, Fe: 681.8, Mn: 170, Se: 0.568, Zn: 227, D: 2270 }); at('max', 'fediaf', 100, { D: id === 'caes' ? 3200 : 30000, A: stage === 'repro' ? 333330 : 400000 }); at('min', 'fediaf', B, { CaP: 1 });
    if (id === 'caes') { at('max', 'fediaf', 100, { Ca: { adult: 2.5, early: 1.6, late: 1.8 }[stage], ...(stage === 'adult' ? { P: 1.6 } : { Lys: 2.8 }), ...(stage === 'early' ? { LA: 6.5 } : {}) }); at('max', 'fediaf', B, { CaP: { adult: 2, early: 1.6, late: 1.8 }[stage] }); }
    else { if (grow) at('max', 'fediaf', 100, { Arg: 3.5, Met: 1.3, Trp: 1.7 }); at('max', 'fediaf', B, { CaP: grow ? 1.5 : 2 }); }
  }
  return out;
}

// Each limit as a quotient of two rows of Formular: k x (row a) / (row b). unit: that of the amounts ('g', '%' or 'kg').
export function quotient(id, key, unit) {
  const R = ROWS[id], B = BASIS(id); if (key === 'CaP') return { a: R.Ca, b: R.P, k: 1 }; if (key === 'NNP') return { a: R.NNP, b: R.CP, k: 100 };
  const u = UNIT(key), big = u === '%', kg = unit === 'kg'; let f = unit === '%' ? 100 : big ? 100 : 1000; // amounts in % (or g), nutrients in % (or g) and mg
  if (kg) f = big ? (/^(NDF)$/.test(key) ? 100 : 0.1) : 1; // amounts in kg; fibre and forage in kg, minerals in g, trace elements in mg
  if (key === 'F') f = 1e6; // the libraries have fluorine in % and in g/kg
  if (id === 'exoticas' && key === 'Mg') f = 0.01; // and that one has magnesium in mg/kg
  if (key === 'Vol') return { a: R.Vol, b: 'dm', k: 100, dry: true }; // the dry matter of the forage: the library has its amount as it is
  return { a: R[key], b: 'dm', k: (f * B) / 100 };
}
// Reads a formula: the supply of a row of Formular, of the ingredients alone (in the dairy profit program the workbook takes from it what goes out in the milk); its column of coefficients; and the dry matter, where a blank in the library
// (most of the minerals, oils and additives of some of them) is taken as dry.
export const letterOf = (json, fr) => /SUMPRODUCT\(\$?E\$?8:\$?E\$?\d+,\$?([A-Z]+)\$?7:/.exec(String(json.sheets.Formular['J' + fr]?.[0] ?? ''))[1];
export const dryOf = (v) => v.map((x) => (x > 0 ? x : 1));
export function reader(id, p, E) {
  const col = (fr) => { const c = letterOf(p.json, fr); return E.map((_, i) => Number(p.book.get('Formular', c + (7 + i))) || 0); }, dry = dryOf(col(ROWS[id].dm)), sum = (v) => v.reduce((t, c, i) => t + c * E[i], 0);
  return (fr, asDry) => (fr === 'dm' ? sum(dry) : sum(asDry ? col(fr).map((c, i) => c * dry[i]) : col(fr)));
}
export const verdict = (v, { min, max }) => {
  const past = (list, over) => { const on = list.filter(([x]) => over(x)); return !on.length ? 0 : on.length === list.length && on.some(([, , soft]) => !soft) ? 2 : 1; }, tol = 1e-6;
  const hi = max ? past(max, (x) => v > x * (1 + tol)) : 0, lo = min ? past(min, (x) => v < x * (1 - tol)) : 0;
  return hi >= lo ? { level: hi, side: 'max' } : { level: lo, side: 'min' };
};
const ORDER = ['CF', 'NDF', 'ADF', 'Starch', 'Vol', 'EE', 'NNP', 'CaP', 'Ca', 'P', 'Mg', 'Na', 'K', 'S', 'Cu', 'Zn', 'Fe', 'Mn', 'Se', 'I', 'Co', 'Mo', 'F', 'Pb', 'Cd', 'Ni', 'V', 'Cr', 'A', 'D', 'E', 'Lys', 'Met', 'Arg', 'Trp', 'LA'];
// The feed of a formula against its limits. J: see reader().
export function check(S, id, set, st, J) {
  const L = limitsOf(S, id, set, st); if (!L) return [];
  return ORDER.filter((k) => L[k]).flatMap((key) => {
    const q = quotient(id, key, S.unit), b = J(q.b), v = b > 0 ? (q.k * J(q.a, q.dry)) / b : NaN; if (!Number.isFinite(v)) return [];
    return [{ key, v, fr: q.a, ...L[key], ...verdict(v, L[key]) }];
  });
}
// The same limits as rows of the linear model (engine/ppfr.js, addSafe): k·a - limit·b <= 0 (or >= 0). Within every source, or within one (the loosest).
export function rules(S, id, set, st, strict = true) {
  const L = limitsOf(S, id, set, st) ?? {}, pick = (l, low) => (low === strict ? Math.min : Math.max)(...l.map(([x]) => x));
  return Object.keys(L).flatMap((key) => { const q = quotient(id, key, S.unit); return [L[key].max && { ...q, sense: '<=', lim: pick(L[key].max, true) }, L[key].min && { ...q, sense: '>=', lim: pick(L[key].min, false) }].filter(Boolean); });
}

// How much of an ingredient the feed may have, in % of it. The swine, broiler and layer workbooks have their own tables: practical and maximum inclusion
// ('index in the library: practical, maximum' for each stage of STAGES). The soya and babassu rows of the poultry tables have their
// figures beside the wrong names there, in the order of another list, and the swine one is a row off from the soya isolate on: here each is on its own ingredient (the two tables then
// agree, and with usual practice: 35% of soybean meal for broilers, 30% for layers, 15 to 20% of whole soya). Concentrate and isolate have none.
const STAGES = { suinos: ['start', 'grow', 'fin', 'gest', 'lact'], frango: ['start', 'grow'], poedeiras: ['hen'] };
const INCL = {
  suinos: '3:3,10,,10,,10,,10,3,10;6:3,6,5,8,7,10,7,10,5,8;7:2,4,4,7,5,8,5,8,3,6;8:3,5,5,8,6,10,6,10,5,8;9:3,5,5,8,6,10,6,10,5,8;10:4,7,6,10,6,10,6,10,6,10;12:3,8,5,12,7,20,10,20,5,12;13:4,10,7,15,10,20,10,20,5,15;14:30,30,40,40,40,40,40,40,40,40;15:5,8,8,12,10,15,10,20,5,10;16:2,5,4,7,5,8,5,10,4,7;18:2,5,5,10,6,12,6,12,5,8;19:8,15,10,20,15,30,10,20,10,20;21:2,3,2,5,2,5,2,5,2,5;22:1,2,2,3,2,3,2,3,2,3;23:2,4,5,8,10,15,10,20,5,10;24:3,5,4,6,4,7,4,7,4,7;25:3,5,4,6,4,7,4,7,4,7;26:4,6,4,7,4,8,4,8,4,8;27:4,6,4,7,4,8,4,8,4,8;28:4,6,4,7,4,8,4,8,4,8;30:4,8,8,15,8,15,8,15,8,15;31:5,15,10,20,15,25,15,25,10,20;32:,2,3,5,4,6,5,8,2,5;33:2,5,4,7,5,8,5,10,4,7;34:5,10,8,15,10,18,13,20,10,20;35:5,8,7,10,7,10,7,10,7,10;37:2,5,2,5,2,5,,4,2,5;38:2,5,2,5,2,5,,4,2,5;39:2,4,2,5,2,5,,4,2,5;40:2,5,2,5,2,5,,4,2,5;41:12,20;42:2,5,2,5,2,5,,4,2,5;43:7,20;44:7,20;45:10,20;46:10,20;47:2,8,4,10,4,15,4,15,4,10;48:2,6,3,8,4,12,3,10,4,10;49:10,15,15,25,20,30,20,30,20,30;51:10,20,15,30,15,30,15,30,15,30;52:10,20,15,30,15,30,15,30,15,30;54:20,40,30,50,40,60,40,60,30,50;55:60,60,65,65,70,70,65,65,70,70;56:60,60,65,65,70,70,65,65,70,70;57:60,60,65,65,70,70,65,65,70,70;58:50,60,65,65,70,70,50,65,70,70;59:60,60,65,65,70,70,65,65,70,70;60:10,15,20,30,30,40,30,40,20,30;61:3,8,4,10,5,10,5,10,4,8;62:3,8,4,10,5,10,5,12,4,8;64:2,5,2,5,2,5,,4,2,5;65:2,5,2,5,2,5,,4,2,5;66:2,5,2,5,2,5,,4,2,5;67:2,5,2,5,2,5,,4,2,5;68:2,4,4,6,5,8,4,8,3,6;69:12,20,20,40,20,40,25,40,25,40;70:5,10,5,10,5,5,5,10,5,10;71:5,12,5,10,5,5,5,10,5,10;72:1,2,2,4,2,5,2,5,2,4;73:1,2,2,4,2,5,2,5,2,4;74:1,2,2,4,2,5,2,5,2,4;75:1,2,1,3,2,4,2,4,1,3;76:2,4;77:4,8;78:,,,3,,5,5,12,,5;80:30,30,25,25,20,20,15,15,25,25;81:30,30,25,25,20,20,15,15,25,25;82:30,30,25,25,20,20,15,15,25,25;83:30,30,25,25,20,20,15,15,25,25;84:10,25,10,25,10,25,5,25,10,30;85:10,25,10,25,10,25,5,25,10,30;86:5,20,10,20,10,20,5,25,10,30;88:10,25,10,25,10,25,5,25,10,30;89:7,20,10,20,10,20,5,25,10,30;90:15,30,20,35,20,35,20,35,20,35;91:30,60,35,65,35,70,35,65,35,70;92:2,5,5,12,8,15,15,35,5,15;93:20,40,20,40,20,40,20,40,20,40;94:8,15,15,30,15,30,20,40,15,35;95:10,15,20,30,30,40,30,40,20,30;96:3,6;97:10,25,20,35,20,35,20,35,20,35;98:10,20,15,30,15,30,15,30,15,30;99:10,25,20,35,20,35,20,35,20,35;100:3,5,4,7,4,8,4,8,4,8;101:3,5,4,7,4,8,4,8,4,8;102:3,5,4,6,4,7,4,7,4,7',
  frango: '3:,5,,10;6:3,5,4,8;7:2,4,3,5;8:3,7,5,8;9:3,7,5,8;10:3,7,5,10;12:2,6,5,8;13:3,8,6,12;14:30,65,30,65;15:5,8,7,10;16:3,6,4,8;19:5,10,8,15;21:1,1,1,3;22:1,2,1,3;23:1,3,2,5;24:4,7,4,8;25:4,7,4,8;26:5,8,5,10;27:5,8,5,10;28:5,8,5,10;30:4,8,7,15;31:8,15,10,20;33:3,6,4,8;34:5,10,8,15;35:5,8,7,10;37:3,6,3,7;38:3,6,3,7;39:2,4,3,6;40:3,6,3,7;42:3,6,3,7;47:2,3,3,4;48:2,3,3,4;49:10,15,12,20;51:5,20,10,20;52:5,20,10,20;54:15,40,20,45;55:65,65,65,65;56:65,65,65,65;57:65,65,65,65;58:60,65,55,65;59:65,65,65,65;60:5,15,10,20;61:3,8,4,8;62:4,8,4,8;64:3,6,3,7;65:3,6,3,7;66:3,6,3,7;67:3,6,3,7;68:2,4,3,6;69:10,20,15,25;70:3,7,2,5;71:3,7,2,5;72:2,4,2,4;73:1,2,2,4;74:1,2,2,4;75:1,2,2,3;76:1,2;77:1,2;80:35,35,35,35;81:35,35,35,35;82:35,35,35,35;83:35,35,35,35;84:8,15,10,20;85:8,15,10,20;86:5,10,8,20;88:10,20,12,22;89:7,12,10,20;90:15,30,20,30;91:30,65,30,65;92:3,10,5,15;93:20,40,20,40;94:10,20,12,25;95:5,15,8,15;96:3,6;97:6,15,8,15;98:12,20,20,30;99:10,20,15,25;100:3,7,3,8;101:3,7,3,8;102:4,7,4,8',
  poedeiras: '3:,15;6:5,10;7:3,5;8:5,8;9:5,8;10:5,10;12:5,10;13:6,12;14:30,65;15:7,10;16:5,8;19:8,15;21:1,3;22:1,3;23:2,4;24:4,8;25:4,8;26:5,10;27:5,10;28:5,10;30:7,15;31:12,20;33:5,8;34:8,15;35:7,10;37:3,7;38:3,7;39:3,6;40:3,7;42:3,7;47:3,4;48:3,4;49:12,20;51:10,20;52:10,20;54:20,45;55:65,65;56:65,65;57:65,65;58:60,65;59:65,65;60:10,20;61:4,12;62:4,10;64:3,7;65:3,7;66:3,7;67:3,7;68:4,8;69:15,25;70:2,5;71:2,5;72:2,4;73:2,4;74:2,4;75:1,2;78:,5;80:30,30;81:30,30;82:30,30;83:30,30;84:10,20;85:10,20;86:10,20;88:10,20;89:10,20;90:20,30;91:30,65;92:6,15;93:20,40;94:15,30;95:8,15;97:8,20;98:20,30;99:15,30;100:3,8;101:3,8',
};
// Ingredients with something harmful in them: [kind, indexes in the library, largest share in %, source]. Cottonseed: the gossypol allowed in the feed over the most a meal
// (1,200 mg/kg) or the whole seed (5,000) may have, a worst case.
const pets = [['allium', [378, 379, 403], 0, 'allium'], ['cocoa', [303, 305, 310], 0, 'eu'], ['castor', [49], 0, 'eu'], ['cotton', [6, 7, 8], 2 / 1.2, 'eu']];
const other = (cotton) => [['castor', [39], 0, 'eu'], ['cotton', [5, 6], cotton / 12, 'eu']];
const HARM = {
  suinos: [['castor', [50], 0, 'eu']], frango: [['castor', [50], 0, 'eu']], poedeiras: [['castor', [50], 0, 'eu']], caes: pets, gatos: pets,
  coelhos: other(60), avestruz: other(100), exoticas: other(100), peixes: [['cotton', [5, 26, 103, 104, 105, 106], 2 / 1.2, 'eu']],
  equinos: [['cotton', [23, 217, 218, 290, 291, 292], 2 / 1.2, 'eu'], ['cotton', [60, 216, 294], 0.4, 'eu']],
  leite: [['cotton', [40], 50 / 1.2, 'eu'], ['cotton', [38, 156], 10, 'eu']], leitelucro: [['cotton', [31], 10, 'eu']],
  corte: [['castor', [327, 329], 0, 'eu'], ['cotton', [34, 35, 119, 206, 207, 208, 209], 50 / 1.2, 'eu'], ['cotton', [33, 117, 205], 10, 'eu']],
};
INCL.lucro = INCL.frango; STAGES.lucro = STAGES.frango; HARM.lucro = HARM.frango;
const parsed = {};
const table = (id) => (parsed[id] ??= new Map(INCL[id].split(';').map((r) => { const [i, v] = r.split(':'); return [+i, v.split(',').map((x) => (x === '' ? null : +x))]; })));
// The limit of one ingredient in a table: { kind, usual, max, src, warn: 1 when past it is attention, not out of the limit }, or null.
export function inclusion(S, id, set, st, index) {
  index = st?.custom?.ings.find((y) => y.index === index)?.z?.from ?? S.zFeeds?.find(([, z]) => z === index)?.[0] ?? index; // the Z-score of a feed is the same feed
  const stage = stageOf(S, id, set, st), harm = (HARM[id] ?? []).find(([, list]) => list.includes(index));
  if (harm) { const max = harm[2] * (id === 'corte' && stage === 'calf' && harm[2] ? 0.2 : 1); return { kind: harm[0], usual: null, max: +max.toPrecision(3), src: harm[3], warn: /cotton|cocoa/.test(harm[0]) }; } // calves: 100 mg/kg of gossypol, not 500
  const k = STAGES[id]?.indexOf(stage) ?? -1, row = k < 0 ? null : table(id).get(index); if (!row) return null;
  const usual = row[2 * k] ?? null, max = row[2 * k + 1] ?? usual; return max == null ? null : { kind: 'book', usual, max, src: 'book', warn: true };
}
// The ingredients of a formula against their limits. E: the amounts; dry: their dry matter, used for cattle and horses, whose shares are of the dry matter.
export const dryShare = (id) => /^(leite|leitelucro|corte|equinos)$/.test(id);
export function checkIngs(S, id, set, st, list, E, dry) {
  const w = E.map((x, i) => x * (dryShare(id) ? dry[i] : 1)), sum = w.reduce((a, b) => a + b, 0);
  return list.flatMap(({ index }, i) => {
    const L = inclusion(S, id, set, st, index), v = (100 * w[i]) / sum; if (!L || !(v > 1e-6)) return [];
    return [{ i, index, v, ...L, level: v > L.max * (1 + 1e-6) + 1e-6 ? (L.warn ? 1 : 2) : 0 }];
  });
}
export const caps = (S, id, set, st) => st.ingredients.flatMap(({ index }, i) => { const L = inclusion(S, id, set, st, index); return L ? [{ i, hi: L.max / 100, dry: dryShare(id) }] : []; });
// A whole formula, solved: what the screens show. E may have more than the ingredients (the milk of the dairy programs).
export function review(S, st, p, all) {
  const id = S.id, E = all.slice(0, st.ingredients.length), c = letterOf(p.json, ROWS[id].dm), dry = dryOf(E.map((_, i) => Number(p.book.get('Formular', c + (7 + i))) || 0));
  return { nut: check(S, id, st.set, st, reader(id, p, E)), ing: checkIngs(S, id, st.set, st, st.ingredients, E, dry) };
}
