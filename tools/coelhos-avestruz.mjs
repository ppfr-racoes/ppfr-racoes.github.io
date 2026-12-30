// Writes the newer rabbit and ostrich tables into engine/coelhos.json and engine/avestruz.json, beside those of the workbooks:
//   node tools/coelhos-avestruz.mjs        (then tools/paginas.mjs, which also writes engine/leve/)
// Source: tests/fixtures/coelhos-avestruz.json, the figures as printed. A range goes in as minimum and maximum, except where noted.
// `own` in the json: per table, the maximums that replace the workbook's (Nutrientes, column D) and the rows its saved Solver leaves out.
// Rabbits: the starch range is only a maximum (the manual asks for a maximum level). Brazilian table: 0.46% methionine + cystine, the low end the
// manual's text gives (page 12), instead of 0.35% (table 02), which is below every other figure in it; lysine, the low end.
// Pet rabbits: the manual prints 0.8% phosphorus beside 0.5 to 1.0% calcium, so it goes in as the maximum, and the minimum is that of growth (0.40%).
// Ostrich, South Africa: the manual gives no energy, sodium, trace minerals or vitamins; those of the Iowa table for the same age go in (energy in poultry
// ME, the basis of the feeds here). Its methionine does not: it goes with the higher protein of that table.
// Ostrich, Iowa: energy, the low end; per lb to per kg. Fibre: crude fibre as minimum and maximum, NDF as minimum.
import { readFileSync, writeFileSync } from 'fs';
import { colNum, colStr } from '../engine/xl.js';

const at = (f) => new URL(f, import.meta.url), { rabbits, ostrich } = JSON.parse(readFileSync(at('../tests/fixtures/coelhos-avestruz.json')));
const lo = (v) => (Array.isArray(v) ? v[0] : v), hi = (v) => (Array.isArray(v) ? v[1] : undefined), round = (x) => Number(x.toPrecision(6));
function edit(name, first, fill) {
  const file = at(`../engine/${name}.json`), json = JSON.parse(readFileSync(file)), N = json.sheets.Nutrientes;
  for (const a in N) if (colNum(a.replace(/\d+/, '')) >= colNum(first)) delete N[a];
  json.own = {}; let c = colNum(first);
  fill((title, phase, min, max, cons) => {
    const col = colStr(c++);
    N[col + 3] = [title]; N[col + 4] = [phase]; N[col + 5] = ['Mínimo'];
    for (const [r, v] of Object.entries(min)) if (v != null) N[col + r] = [round(v)];
    json.own[col] = { max: Object.fromEntries(Object.entries(max).filter(([, v]) => v != null)), cons };
  });
  writeFileSync(file, JSON.stringify(json));
  console.log(`${name}: Nutrientes ${first} to ${colStr(c - 1)}`);
}

edit('coelhos', 'AB', (add) => {
  const R = { Mn: 39, Fe: 40, Cu: 41, Zn: 42, Se: 43, Co: 44, I: 45, choline: 51, A: 52, D3: 53, E: 54, K3: 55, B1: 56, B2: 57, niacin: 58, pantothenic: 59, B6: 60, B12: 61, folic: 62, biotin: 63 };
  for (const t of rabbits.tables) t.cols.forEach((phase, i) => {
    const v = (q) => t.rows[q]?.[i], br = t.id === 'br19', top = (q) => hi(v(q));
    const min = { 6: lo(v('DE')), 7: lo(v('CP')), 8: lo(v('Ca')), 9: t.id === 'pet10' ? rabbits.tables[1].rows.P[1] : v('P'), 10: v('K'), 11: v('Na'), 12: v('Cl'), 14: lo(v('Lys')), 16: br ? t.MetCysText : v('MetCys'), 18: v('Thr'), 28: lo(v('fat')), 33: lo(v('ADF')) };
    for (const [q, x] of Object.entries(rabbits.premix[t.premix[i]])) min[R[q]] = x;
    const max = { 6: top('DE'), 7: top('CP'), 8: top('Ca'), 9: v('Pprinted'), 28: top('fat'), 30: v('starchMax') ?? hi(v('starch')), 33: top('ADF') };
    add(t.id, phase, min, max, max[33] ? [['J35', '<=', 'K35']] : []);
  });
});

edit('avestruz', 'BF', (add) => {
  const { za14: Z, ia97: A } = ostrich, LB = 1 / 0.45359237, P_TOTAL = ['I57', '<=', 'J57'], CF = ['J49', '<=', 'K49'];
  const rest = (i) => { const p = (q) => A.perLb[q][i] * LB; return { 6: lo(A.rows.ME[i]), 11: A.rows.Na[i], 59: p('Mn'), 61: p('Cu'), 62: p('Zn'), 65: p('I'), 72: p('choline'), 73: p('A'), 74: p('D3'), 75: p('E'), 82: p('B12ug') / 1000 }; };
  Z.cols.forEach((phase, i) => {
    const v = (q) => Z.rows[q][i], g = (x) => x / 10; // g per kg to %
    add('za14', phase, { ...rest(A.cols.indexOf(Z.restOf[i])), 7: g(v('CP')), 8: g(v('Ca')[0]), 26: g(v('Lys')), 42: g(v('fat')), 55: g(v('P')) }, { 8: g(v('Ca')[1]), 47: g(v('CFmax')) }, [P_TOTAL, CF]);
  });
  A.cols.forEach((phase, i) => {
    const v = (q) => A.rows[q][i];
    add('ia97', phase, { ...rest(i), 7: lo(v('CP')), 8: lo(v('Ca')), 9: v('aP'), 26: v('Lys'), 27: v('Met'), 28: v('MetCys'), 47: v('CF')[0], 48: v('NDF')[0] }, { 8: hi(v('Ca')), 47: v('CF')[1] }, [CF]);
  });
});
