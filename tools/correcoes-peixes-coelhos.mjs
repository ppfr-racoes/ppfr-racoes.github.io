// Corrections to the ingredient tables of the fish, rabbit, ostrich and exotic-bird workbooks: node tools/correcoes-peixes-coelhos.mjs
// Writes the corrected cells into engine/peixes.json, coelhos.json, avestruz.json and exoticas.json and keeps the workbook's own values in their `workbook` key,
// [cell of Ingredientes, value], which the tests put back to compare the saved case with Excel. Running it again changes nothing.
import fs from 'node:fs';

function correct(name, fixes) {
  const url = new URL(`../engine/${name}.json`, import.meta.url), json = JSON.parse(fs.readFileSync(url)), I = json.sheets.Ingredientes;
  for (const [a, v] of json.workbook ?? []) if (v == null) delete I[a]; else I[a] = [v];
  json.workbook = [];
  fixes(I, (a, v) => { json.workbook.push([a, I[a]?.[0] ?? null]); if (v == null) delete I[a]; else I[a] = [v]; });
  fs.writeFileSync(url, JSON.stringify(json));
  console.log(name, json.workbook.length, 'cells', json.workbook.map(([a, v]) => `${a} ${v} -> ${I[a]?.[0] ?? null}`).join('; '));
}

correct('peixes', (I, set) => {
  // Choline, mg/kg: the NRC's thousands comma was read as a decimal one (soybean meal 2,609 as 2.609; the rabbit workbook has 2731).
  for (let r = 40; r <= 179; r++) { const v = I['AT' + r]?.[0]; if (typeof v === 'number' && v > 0 && v < 10) set('AT' + r, Math.round(v * 1000)); }
  // Herring meal (NRC, 1993): the fat is missing, and fibre and ash stand one column to the left.
  set('O69', 8.4); set('P69', 0.6); set('Q69', 10.4);
});

correct('coelhos', (I, set) => {
  // Digestible energy: five feeds hold the figure per kg of dry matter of the sheet Recomendações. The workbook brings the others to the feed as
  // it is (soybean oil, 8729 x 99.6% = 8694.08), so these are too: mesquite, rice bran, canola, coconut and soybean meal 48%.
  for (const i of [4, 10, 17, 27, 66]) set('G' + (51 + i), +(I['G' + (51 + i)][0] * I['AB' + (51 + i)][0] / 100).toFixed(2));
  // Pure amino acids one column to the left: phenylalanine, histidine, isoleucine, leucine, valine.
  for (const [i, from, to] of [[151, 'Y', 'AA'], [152, 'X', 'Y'], [153, 'V', 'W'], [154, 'W', 'X'], [160, 'U', 'V']]) { const v = I[from + (51 + i)][0]; set(to + (51 + i), v); set(from + (51 + i), null); }
  // Alfalfa hay: iron given in % (0.042% = 420 mg/kg; 404 in the fish workbook); methionine + cystine 1.09% with 0.21% of methionine
  // becomes 0.21 + 0.29, the cystine of the alfalfa meal in the fish workbook (NRC).
  set('AO219', 420); set('Q219', 0.5);
});

// Pure amino acids whose total stands one column to the left, as in the rabbits: phenylalanine + tyrosine, histidine, isoleucine, leucine, valine.
const aminoAcids = (I, set, rows) => [['AK', 'AM'], ['AJ', 'AK'], ['AH', 'AI'], ['AI', 'AJ'], ['AG', 'AH']].forEach(([from, to], k) => { const v = I[from + rows[k]][0]; set(to + rows[k], v); set(from + rows[k], null); });

correct('avestruz', (I, set) => {
  aminoAcids(I, set, [200, 201, 202, 203, 209]);
  set('CE220', 100000); // vitamin B12 10%, mg/kg: the workbook has 100,000,000, more than the product itself
});

correct('exoticas', (I, set) => aminoAcids(I, set, [184, 185, 186, 187, 193]));
