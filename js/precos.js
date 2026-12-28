// The prices each example opens with, R$/kg, Brazil, December 2026, in place of the workbooks' older ones (the workbooks are untouched).
// One table for all animals, so the same ingredient costs the same on every page. What is not here had no quotation found and keeps
// the workbook's price (premixes, enzymes, potassium bicarbonate, magnesium and potassium sulfate, taurine, ready mineral salts, meat and bone meal 60%...).
const P = {
  // Quoted. Corn: ESALQ/B3, 65.92 per 60 kg (Dec 23). Soybean meal: Rio Verde 2,060, Rondonópolis 2,000, RS 2,240 per t. Soybean oil: Cepea, 7,291
  // per t (November). Soybeans: Cepea, Paranaguá, 161-166 per 60 kg. Wheat: feed wheat at Paranaguá, 1,250 per t. Whole cottonseed: Bahia, 983 per t (Dec 22).
  milho: 1.1, fareloSoja: 2.1, oleoSoja: 7.3, sojaGrao: 2.7, trigo: 1.25, caroco: 0.98,
  // Editora Stilo's table of Dec 18, delivered in São Paulo: meat and bone meal 43%, poultry offal, feather and fish meals, lard.
  carneOssos: 2.45, visceras: 3.85, penas: 3.05, peixe: 4.35, banha: 6.45,
  cana: 0.11, // Consecana-PR, 113.66 per t at the mill (Nov 26)
  // Sellers' offers, seldom dated, the middle of the range: wheat bran 1,000-1,200 per t, citrus pulp 1,040-1,240, soybean hulls 1,000-1,170, cottonseed meal
  // 890-1,420, broken rice 1,350, corn gluten 60% 3,500, feed urea 3,000-3,190, alfalfa hay 1.60-1.70 per kg by the truckload (2.60-3.25 by the bale), dicalcium phosphate 4,700-5,500 per t,
  // salt 6.00-6.50 per 25 kg, limestone 0.45 per kg bagged, zinc sulfate (21%) 4.95, magnesium sulfate 2,500 per t.
  fareloTrigo: 1.15, polpa: 1.15, cascaSoja: 1.1, fareloAlgodao: 1.05, quirera: 1.35, gluten: 3.5, ureia: 3.1, alfafa: 1.7, bicalcico: 5, sal: 0.25, calcario: 0.45,
  sulfZn: 4.95, sulfMg: 2.5, metionina: 15.5, // DL-methionine: US$ 2.70-2.75 per kg at 5.65
  sorgo: 0.9, // corn × the sorghum/corn ratio in Goiás (0.82)
  silagem: 0.22, // the cost of growing it, 2025/26 season (150-230 per t); bought silage costs more
  // Amino acids: estimated from the quotations in China of Dec 8 and 23 (boyar.cn) × 0.842 R$ per yuan × 1.5 for freight, duty and trade (1.6-1.7 is what lysine and threonine show).
  lisina: 10, treonina: 10, triptofano: 38, valina: 13.5,
  // Imported minerals, vitamins and additives: the international references of tools/mercado.py on Dec 28 (Brazil's imports, September to November, and quotations in China),
  // the same that the supplements' pages offer in "Atualizar preços de mercado". Selenite: sellers' offers in China, undated.
  sulfCu: 36, sulfFe: 4.3, sulfMn: 5.3, sulfZn34: 7.9, sulfCo: 92, carbCo: 311, iodato: 380, selenito: 450, bht: 26, borico: 8, sulfK: 5.4, enxofre: 7.5,
  vitA650: 85, vitD1000: 176, vitE50: 51, k3: 28.5, b12: 1174, biotina: 34, pantotenato: 17.7, colina50: 6.3, colina70: 8.8, folico: 70, b6: 113, b2: 99, b1: 295, vitC: 24.7, niacina: 22.8,
  saboes: 8.5, // calcium soaps: palm fat, 8.55 (Stilo)
  // No trade quotation, only bags at retail (from 4.10 per kg): the middle of what the workbooks have (2.5, 3 and 4), the same on every page.
  bicarbNa: 3,
  // Gypsum: as bagged limestone (in bulk, for the soil: 273 per t in São Paulo, June 2026). The inert carrier keeps the workbook's 0.10
  // (kaolin is offered at 280-630 per t): dearer than salt, the least-cost supplement would be filled up with salt, 56-70% of it.
  gesso: 0.45,
  // No quotation: the workbook's own ratio to a similar feed is kept (distillery and brewer's yeast to soybean meal; molasses and corn with cob and husk to corn; elephant grass to
  // corn silage; defluorinated rock phosphate to dicalcium). Dried egg: the lowest retail offers of egg powder for food, 52-69 per kg.
  levedura: 2.3, cervejaria: 3.5, melaco: 1.4, mdps: 0.55, capim: 0.03, rocha: 1.7, ovo: 60,
};
// Which ingredient (index in the workbook's drop-down) has which price.
const minerals = (a) => ({ // limestone, dicalcium, Mg, salt... in the order of the cattle and horse workbooks, from the limestone's index
  [a]: 'calcario', [a + 1]: 'bicalcico', [a + 2]: 'sulfMg', [a + 3]: 'sal', [a + 5]: 'enxofre', [a + 6]: 'sulfCu', [a + 7]: 'sulfZn', [a + 8]: 'sulfFe', [a + 9]: 'sulfMn', [a + 10]: 'iodato', [a + 11]: 'sulfCo', [a + 12]: 'selenito',
});
const pet = { 13: 'quirera', 55: 'milho', 80: 'fareloSoja', 99: 'visceras', 66: 'oleoSoja', 235: 'lisina', 256: 'metionina', 246: 'triptofano', 257: 'treonina', 124: 'calcario', 107: 'bicalcico', 134: 'sal', 233: 'colina70', 290: 'ovo', 39: 'banha' };
const birds = { 43: 'milho', 47: 'gluten', 53: 'oleoSoja', 65: 'fareloSoja', 85: 'bicalcico', 103: 'sal', 136: 'lisina', 146: 'metionina', 100: 'calcario', 147: 'triptofano', 134: 'colina70' };
const mineral = {
  3: 'calcario', 4: 'calcario', 10: 'carbCo', 18: 'sal', 24: 'enxofre', 25: 'bicalcico', 76: 'sulfCu', 81: 'sulfFe', 82: 'sulfFe', 68: 'selenito', 75: 'sulfCo', 94: 'sulfZn34', 35: 'rocha', 46: 'iodato', 84: 'sulfMn', 111: 'bht',
  74: 'gesso', 85: 'sulfK', 106: 'borico', 107: 'vitA650', 108: 'vitD1000', 109: 'vitE50', 110: 'niacina',
};
// Broilers: the two Z-score feeds cost what corn and soybean meal do.
const frango = { 56: 'milho', 299: 'milho', 81: 'fareloSoja', 301: 'fareloSoja', 67: 'oleoSoja', 91: 'sorgo', 129: 'bicalcico', 277: 'metionina', 275: 'lisina', 278: 'treonina', 146: 'calcario', 156: 'sal', 157: 'bicarbNa', 298: 'bht' };
export const PRICE_KEYS = {
  frango, lucro: frango,
  suinos: { 14: 'quirera', 56: 'milho', 62: 'gluten', 67: 'oleoSoja', 81: 'fareloSoja', 92: 'fareloTrigo', 146: 'calcario', 156: 'sal', 278: 'metionina', 268: 'triptofano', 257: 'lisina', 48: 'levedura', 279: 'treonina', 129: 'bicalcico', 255: 'colina70', 262: 'bicarbNa' },
  poedeiras: { 56: 'milho', 62: 'gluten', 67: 'oleoSoja', 81: 'fareloSoja', 129: 'bicalcico', 156: 'sal', 25: 'carneOssos', 256: 'lisina', 91: 'sorgo', 266: 'metionina', 280: 'valina', 278: 'treonina', 146: 'calcario', 71: 'peixe', 267: 'triptofano', 254: 'colina70', 157: 'bicarbNa' },
  leite: { 22: 'polpa', 28: 'milho', 36: 'silagem', 38: 'caroco', 107: 'fareloSoja', 109: 'sojaGrao', 119: 'fareloTrigo', 172: 'ureia', 41: 'saboes', ...minerals(174) },
  leitelucro: { 16: 'silagem', 23: 'milho', 26: 'polpa', 28: 'fareloTrigo', 31: 'caroco', 45: 'fareloSoja', 46: 'sojaGrao', 47: 'ureia', 3: 'cana', ...minerals(49) },
  corte: { 34: 'fareloAlgodao', 18: 'silagem', 47: 'fareloSoja', 49: 'ureia', 54: 'sal', 25: 'milho', 28: 'polpa', 5: 'cana', 51: 'calcario', 52: 'bicalcico', 33: 'caroco', 271: 'capim', 56: 'enxofre' },
  caes: pet, gatos: pet,
  equinos: { 279: 'polpa', 281: 'milho', 329: 'melaco', 358: 'fareloSoja', 186: 'alfafa', 57: 'silagem', 109: 'oleoSoja', 99: 'cascaSoja', 250: 'b1', 254: 'b2', ...minerals(234) },
  peixes: { 2: 'gluten', 3: 'milho', 4: 'fareloSoja', 5: 'fareloAlgodao', 6: 'peixe', 7: 'oleoSoja', 8: 'calcario', 9: 'bicalcico', 10: 'sal', 12: 'bht', 13: 'lisina', 14: 'metionina', 58: 'cervejaria', 44: 'penas', 55: 'trigo', 98: 'colina70' },
  coelhos: { 43: 'milho', 53: 'oleoSoja', 65: 'fareloSoja', 85: 'bicalcico', 103: 'sal', 136: 'lisina', 146: 'metionina', 158: 'treonina', 100: 'calcario', 147: 'triptofano', 168: 'alfafa', 63: 'cascaSoja', 179: 'mdps', 134: 'colina70' },
  avestruz: { ...birds, 73: 'fareloTrigo', 5: 'fareloAlgodao', 158: 'treonina', 36: 'levedura', 63: 'cascaSoja' },
  exoticas: { ...birds, 20: 'carneOssos', 72: 'trigo', 156: 'metionina', 56: 'peixe' },
  mineral,
  vitaminico: { 3: 'vitA650', 8: 'vitD1000', 12: 'vitE50', 14: 'k3', 19: 'b12', 27: 'biotina', 34: 'pantotenato', 39: 'colina50', 42: 'folico', 44: 'b6', 49: 'b2', 51: 'b1', 54: 'vitC', 58: 'bht', 47: 'niacina' },
  minvit: { ...mineral, 121: 'k3', 126: 'b12', 134: 'biotina', 141: 'pantotenato', 146: 'colina50', 149: 'folico', 151: 'b6', 155: 'b2', 157: 'b1', 160: 'vitC' },
};
export const EXAMPLE_PRICES = Object.fromEntries(Object.entries(PRICE_KEYS).map(([id, m]) => [id, Object.fromEntries(Object.entries(m).map(([i, k]) => [i, P[k]]))]));
// Milk paid to the producer, R$/kg: Cepea, Brazil, 2.6227 per litre (October, the latest one) at 1.03 kg per litre.
export const MILK_PRICE = 2.55;
