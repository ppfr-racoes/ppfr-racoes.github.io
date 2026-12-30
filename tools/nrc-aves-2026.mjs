// Writes the poultry tables of the NRC (2026) into engine/poedeiras.json and engine/exoticas.json, beside those of the workbooks:
//   node tools/nrc-aves-2026.mjs        (then tools/paginas.mjs, which also writes engine/leve/)
// Source: tests/fixtures/nrc-aves-2026.json, the figures as printed in Nutrient Requirements of Poultry, 10th revised edition (chapters 13 and 15 to 19).
// Laying hens and breeders: digestible amino acids, the "Minimum" columns (not the "Model" ones). Other birds: total amino acids, as printed.
// Laying period: the book gives mg per hen per day. The feed intake is the book's too: energy intake (table 13-6) over the energy of the diet, for layers;
// printed, for breeders. Each laying table is written twice, per bird per day and per 100 g of feed, like the workbook's own.
// Vitamins and trace minerals go in per kg of feed, the unit of those rows. Where the book prints a concentration (`perKg`), it is the one used.
// Breeders, pre-breeder: calcium 1.2 to 1.5% and phosphorus 0.35 to 0.45% go in as the minimum of the range.
import { readFileSync, writeFileSync } from 'fs';
import { colNum, colStr } from '../engine/xl.js';

const at = (f) => new URL(f, import.meta.url), { hens, birds } = JSON.parse(readFileSync(at('../tests/fixtures/nrc-aves-2026.json')));
const round = (x) => Number(x.toPrecision(6)), low = (v) => (typeof v === 'string' ? Number(v.split('-')[0]) : v);
const clear = (N, first) => { for (const a in N) if (colNum(a.replace(/\d+/, '')) >= first) delete N[a]; };

// ---------- hens (Nutrientes, EH onwards) ----------
{
  const file = at('../engine/poedeiras.json'), json = JSON.parse(readFileSync(file)), N = json.sheets.Nutrientes, FIRST = colNum('EH');
  const PCT = { CP: 9, Ca: 10, aP: 11, K: 12, Na: 13, Cl: 14, LA: 15, dLys: 17, dMet: 18, dMetCys: 19, dThr: 20, dTrp: 21, dArg: 22, dVal: 24, dIle: 25, dLeu: 26, dHis: 27, dPhe: 28, dPheTyr: 29 };
  const KG = { Cu: 60, Fe: 61, Mn: 62, Se: 63, Zn: 64, I: 65, A: 74, D3: 75, E: 76, K3: 77, B1: 78, B2: 79, B6: 80, B12: 81, pantothenic: 82, niacin: 83, folic: 84, biotin: 85, choline: 86 };
  clear(N, FIRST);
  for (const k in json.macros) if (k.startsWith('NRC')) delete json.macros[k];
  let c = FIRST;
  for (const t of hens) for (const daily of t.basis === 'day' ? [true, false] : [false]) for (const [i, h] of t.cols.entries()) {
    const col = colStr(c++), day = t.basis === 'day', R = t.rows, put = (r, v) => { if (v !== null && v !== undefined) N[col + r] = [round(v)]; };
    const intake = day ? h.intake ?? (1000 * R.MEI[i]) / R.ME[i] : 100, per = daily ? intake / 100 : 1; // g per bird per day; the amounts are g per bird or per 100 g
    N[col + 3] = [`${t.source} (NRC, 2026) (${daily ? 'g/bird/day' : '%'})`];
    N[col + 4] = [`NRC phase ${h.phase};${h.weeks ? ` Age (Week) ${h.weeks};` : ''}${h.days ? ` Phase (days) (${h.days});` : ''}${h.kg ? ` Average Weight kg ${h.kg};` : ''}${h.egg ? ` Egg Mass g/day ${h.egg};` : ''} Intake. g/day ${daily ? intake.toFixed(1) : ''}`];
    N[col + 5] = [daily ? 'kcal or g/bird/day' : 'Base 100']; N[col + 6] = ['Minimum'];
    if (!daily) N[col + 7] = [100];
    put(8, (R.ME[i] / 10) * per);
    const pct = (v) => (v == null ? v : day ? (low(v) / 1000 / intake) * 100 : low(v)); // % of the feed
    for (const [q, r] of Object.entries(PCT)) { const v = q === 'CP' ? R.CP[i] : q === 'LA' && t.perKg?.LApct ? t.perKg.LApct[i] : pct(R[q]?.[i]); put(r, v == null ? v : v * per); }
    if (R.Mg) put(58, (day ? (R.Mg[i] / 1000 / intake) * 100 : R.Mg[i] / 10000) * per);
    for (const [q, r] of Object.entries(KG)) { const v = t.perKg?.[q]?.[i] ?? (R[q]?.[i] == null ? null : day ? (R[q][i] / intake) * 1000 : R[q][i]); put(r, v); }
    json.macros['NRC ' + col] = { col, intake: Number(intake.toFixed(1)) };
  }
  writeFileSync(file, JSON.stringify(json));
  console.log(`hens: ${c - FIRST} tables, Nutrientes ${colStr(FIRST)} to ${colStr(c - 1)}`);
}

// ---------- turkeys, quails, ducks, geese and pheasants (Nutrientes, AZ onwards) ----------
{
  const file = at('../engine/exoticas.json'), json = JSON.parse(readFileSync(file)), N = json.sheets.Nutrientes, FIRST = colNum('AZ');
  const ROW = { ME: 6, CP: 7, Ca: 8, aP: 9, K: 10, Na: 11, Cl: 12, LA: 13, Lys: 26, Met: 27, MetCys: 28, Trp: 29, Thr: 30, Arg: 31, GlySer: 32, Val: 33, Ile: 34, Leu: 35, His: 36, Phe: 37, PheTyr: 38,
    Mg: 58, Mn: 59, Fe: 60, Cu: 61, Zn: 62, Se: 63, I: 65, choline: 72, A: 73, D3: 74, E: 75, K3: 76, B1: 77, B2: 78, niacin: 79, pantothenic: 80, B6: 81, B12: 82, folic: 83, biotin: 84 };
  clear(N, FIRST);
  let c = FIRST;
  for (const t of birds) {
    for (const [i, h] of t.cols.entries()) {
      const col = colStr(c++);
      N[col + 2] = [`${t.source} (NRC, 2026)`]; N[col + 3] = [t.id]; N[col + 4] = [h.age]; N[col + 5] = ['Mínimo'];
      for (const [q, v] of Object.entries(t.rows)) if (v[i] !== null) N[col + ROW[q]] = [v[i]];
    }
  }
  writeFileSync(file, JSON.stringify(json));
  console.log(`other birds: ${c - FIRST} tables, Nutrientes ${colStr(FIRST)} to ${colStr(c - 1)}: ${birds.map((t) => `${t.id} ${t.cols.length}`).join(', ')}`);
}
