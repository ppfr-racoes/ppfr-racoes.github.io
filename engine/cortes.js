// How a broiler divides into carcass and cuts, by strain, sex and live weight: each yield, in % of the live weight, is a
// polynomial of the live weight in kg (highest power first).
// Ross 308 AP and Cobb 500: the equations of the author's workbook "Objetivos de Desempenho Frangos de corte.xlsx" (sheets
// Objetivos, rows 11, 13 and 15), Cobb's rewritten from grams to kg. One correction: the drumstick of the Cobb female (K13) has
// its x^4 coefficient rounded to 0.00000000000002, which adds up to 0.54 points at 4.3 kg; here it is 0.0184401, fitted to
// the table of the sheet Equações COBB, like the other coefficients.
// The other strains: the same kind of equation (cubic, least squares), fitted to the 2022 Broiler Performance Objectives of each.
// The published tables are in tests/fixtures/rendimento-frango.json; every equation is within 0.1 point of them (Hubbard has none: see below).
// Carcass: eviscerated, before the chiller. Breast: without skin and bone. Thigh, drumstick and wing: with skin and bone.
export const CUTS = ['breast', 'thigh', 'drum', 'wing']; // + the rest of the carcass (back, skin and bones of the breast): the difference
const AVIAGEN = { m: [1.6, 4.86], f: [1.6, 4.04], a: [1.6, 4.04] }; // kg; the limits the workbook gives Ross (its table ends at 4.8 and 4.0)

// Trial figures: carcass in % of the live weight, cuts in % of the carcass (breast: fillet + tender). The ratio of each in % of the live weight.
function trialRatio(a, b) { return Object.fromEntries(Object.keys(a).map((k) => [k, (a[k] / b[k]) * (k === 'carcass' ? 1 : a.carcass / b.carcass)])); }

export const STRAINS = {
  ross308ap: { name: 'Ross 308 AP', range: AVIAGEN,
    m: { carcass: [0.1693, -2.1252, 9.5908, 59.546], breast: [0.205, -2.574, 11.619, 9.34], thigh: [0.0493, -0.6226, 2.8291, 9.8387], drum: [-0.0068, 0.0873, -0.4017, 10.3974], wing: [-0.0071, 0.0945, -0.4484, 8.5523] },
    f: { carcass: [0.2863, -3.1655, 12.719, 56.974], breast: [0.3766, -4.1552, 16.657, 5.9973], thigh: [0.0452, -0.5031, 2.04, 10.973], drum: [-0.031, 0.3206, -1.2086, 10.768], wing: [-0.0146, 0.1607, -0.6485, 8.7135] } },
  cobb500: { name: 'Cobb 500', range: { m: [1.59, 4.32], f: [1.59, 4.32], a: [1.59, 4.32] },
    m: { carcass: [0.06305, -0.78009844, 4.56081116419, 67.3821883597215], breast: [0.04888, -0.73772933, 4.72906293333, 17.0056339057414], thigh: [0.01518, -0.25425883, 1.76284479164, 10.4266484600639], drum: [0.00792, -0.10090108, 0.56747248265, 8.70525963280771], wing: [0.00059, -0.03421491, 0.33317475019, 6.95030320401411] },
    f: { carcass: [0.05636, -0.72051463, 3.95703263506, 69.2136240475132], breast: [0.02241, -0.54111488, 4.89823192851, 16.8783261739175], thigh: [0.02728, -0.31416543, 1.3766032695, 11.6533705956901], drum: [0.0184401, -0.22592, 1.0118837, -2.03382224395, 10.6124072783889], wing: [-0.00511, 0.06840437, -0.38884770939, 8.19504057568534] },
    a: { carcass: [0.06009, -0.75314475, 4.26427593118, 68.297172192741], breast: [0.0365, -0.64520812, 4.82439980426, 16.9393008876879], thigh: [0.02771, -0.34026146, 1.73531938409, 10.9020261712183], drum: [0.0019, -0.0270686, 0.16197208948, 9.06741698497887], wing: [-0.0004, -0.00075588, 0.02732307545, 7.51844574325399] } },
  ross308: { name: 'Ross 308 / 308 FF', range: AVIAGEN,
    m: { carcass: [0.167215, -2.10304, 9.50913, 59.3433], breast: [0.200647, -2.51916, 11.3631, 9.07155], thigh: [0.0511158, -0.641899, 2.89407, 9.68689], drum: [-0.00644995, 0.0836236, -0.391028, 10.3837], wing: [-0.00741744, 0.0959752, -0.445924, 8.17639] },
    f: { carcass: [0.288826, -3.1835, 12.7525, 56.6671], breast: [0.366769, -4.05089, 16.255, 5.87229], thigh: [0.0477127, -0.524413, 2.09482, 10.8424], drum: [-0.0247669, 0.273976, -1.10006, 10.6674], wing: [-0.0171183, 0.180007, -0.688851, 8.36841] } },
  ross708: { name: 'Ross 708', range: AVIAGEN,
    m: { carcass: [0.171676, -2.15177, 9.68939, 59.8267], breast: [0.214622, -2.69153, 12.1327, 9.71158], thigh: [0.0496646, -0.62371, 2.81788, 9.54734], drum: [-0.00741744, 0.0926535, -0.416944, 10.2367], wing: [-0.0109112, 0.128902, -0.542952, 8.26125] },
    f: { carcass: [0.285912, -3.16452, 12.7347, 57.3313], breast: [0.387165, -4.2864, 17.2353, 6.27747], thigh: [0.0418852, -0.477085, 1.96691, 10.7268], drum: [-0.0247669, 0.273601, -1.09659, 10.5024], wing: [-0.0131119, 0.147852, -0.60537, 8.2949] } },
  arboracres: { name: 'Arbor Acres Plus', range: AVIAGEN,
    m: { carcass: [0.16786, -2.11152, 9.5409, 59.296], breast: [0.196831, -2.47539, 11.1866, 9.03467], thigh: [0.0511696, -0.639899, 2.87806, 9.71583], drum: [-0.0067187, 0.0864938, -0.402027, 10.4004], wing: [-0.00666495, 0.0882998, -0.420476, 8.15168] },
    f: { carcass: [0.284455, -3.14667, 12.6498, 56.7471], breast: [0.358392, -3.96903, 15.9751, 5.92713], thigh: [0.0444347, -0.497128, 2.0213, 10.9118], drum: [-0.0200321, 0.23283, -0.986012, 10.5706], wing: [-0.0145688, 0.159091, -0.632035, 8.31937] } },
  indianriver: { name: 'Indian River', range: AVIAGEN,
    m: { carcass: [0.167215, -2.10304, 9.50913, 59.3133], breast: [0.195648, -2.45878, 11.1026, 8.9153], thigh: [0.0503633, -0.634288, 2.86879, 9.70884], drum: [-0.00779369, 0.0959752, -0.426855, 10.4153], wing: [-0.0109112, 0.128902, -0.542952, 8.26125] },
    f: { carcass: [0.284819, -3.1526, 12.676, 56.6977], breast: [0.357663, -3.95504, 15.8918, 5.81682], thigh: [0.0477127, -0.524413, 2.09482, 10.8424], drum: [-0.02331, 0.263362, -1.07662, 10.6513], wing: [-0.0131119, 0.147852, -0.60537, 8.2949] } },
  // Hubbard publishes no yields. Estimated: Ross 308 AP's equations times Hubbard Flex ÷ Ross AP95 in the one trial that grew and
  // slaughtered both (Nogueira et al., 2019, Rev. Bras. Cienc. Avic., doi 10.1590/1806-9061-2018-0866, Table 5: 42 days, 600 birds of
  // each, means of both sexes, as sex and strain did not interact but for the wing). It shows the difference at one age only.
  hubbardflex: { name: 'Hubbard Flex', range: AVIAGEN, like: 'ross308ap', ratio: trialRatio({ carcass: 78.48, breast: 20.56 + 5.48, thigh: 17.79, drum: 12.77, wing: 11.92 }, { carcass: 79.40, breast: 22.92 + 5.15, thigh: 17.38, drum: 11.97, wing: 11.63 }) },
};
const LOT = { 1: 'm', 2: 'f', 3: 'a' }; // the profit workbook's lot: males, females, as hatched
const poly = (c, x) => c.reduce((s, k) => s * x + k, 0);

export const weightRange = (strain, lot) => STRAINS[strain].range[LOT[lot]]; // kg of live weight
// Grams per bird at a live weight in grams: { carcass, breast, thigh, drum, wing, rest }, or null outside the equations' range.
// As hatched: Cobb's own equations; the other strains, the mean of males and females, as in the workbook (row 15).
export function cutsAt(strain, lot, grams) {
  const { like, ratio, ...own } = STRAINS[strain], S = like ? { ...STRAINS[like], ...own } : own, sex = LOT[lot], x = grams / 1000, [lo, hi] = S.range[sex];
  if (!(x >= lo && x <= hi)) return null;
  const pct = (k) => (S[sex] ? poly(S[sex][k], x) : (poly(S.m[k], x) + poly(S.f[k], x)) / 2) * (ratio ? ratio[k] : 1);
  const out = Object.fromEntries(['carcass', ...CUTS].map((k) => [k, pct(k) * x * 10]));
  out.rest = out.carcass - CUTS.reduce((s, k) => s + out[k], 0);
  return out;
}
