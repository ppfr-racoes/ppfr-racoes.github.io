// Z-score corn, soybean meal and corn gluten meal for every animal: node tools/zscore.mjs (safe to run again)
// The broiler workbook has them (Ingredientes 343:348): each figure is the table's mean less z times its standard deviation, z = NORM.S.INV of
// the probability chosen. The other workbooks do not, so this writes the same three feeds in the last empty rows of their libraries (engine/*.json).
// The standard deviations are read from engine/frango.json; none is typed here. Only what that workbook gives has one: its energy is the poultry's
// metabolizable energy, so it is used for the birds only, and the amino acids have none. What has no deviation stays at the table's mean.
import fs from 'node:fs';
import { Book, colStr, colNum } from '../engine/xl.js?v=20261225q';
import { Z_FEEDS, SPECIES } from '../js/species.js?v=20261225q';

const read = (f) => JSON.parse(fs.readFileSync(new URL('../' + f, import.meta.url)));
const FR = read('engine/frango.json').sheets.Ingredientes, SD = [344, 346, 348], MEAN = [100, 125, 106];
// Broiler columns: metabolizable energy, crude protein, Ca, K, Na, Cl, dry matter, fat, starch, fibre, NDF, ADF, ash, P, Mg, S, gross energy, phytate P
const C = { me: 'G', cp: 'H', ca: 'I', k: 'L', na: 'M', cl: 'N', dm: 'AQ', ee: 'AR', st: 'AV', cf: 'AW', ndf: 'AX', adf: 'AY', ash: 'BD', p: 'BE', mg: 'BH', s: 'BI', ge: 'CI', phy: 'CX' };
// Where each stands in the other libraries, and how many of their units make one of the broilers' (% → g/kg 10, → kg/kg 0.01, → mg/kg 10,000)
const cattle = 'dm:G:.01 ndf:K:.01 ee:L:10 ca:M:10 p:N:10 mg:O:10 na:P:10 k:Q:10 s:R:10 cl:AD:10 cp:I:.01';
const bird = 'me:G:1 cp:H:1 ca:I:1 k:K:1 na:L:1 cl:M:1 dm:AN:1 ee:AQ:1 st:AU:1 cf:AV:1 ndf:AW:1 adf:AX:1 ash:BC:1 p:BD:1 ge:BE:1';
export const COLS = {
  suinos: 'cp:I:10 ca:J:10 k:N:10 na:O:10 cl:P:10 dm:AQ:10 ee:AR:10 st:AV:10 cf:AW:10 ndf:AX:10 adf:AY:10 ash:BD:10 p:BE:10 ge:BF:1 s:BN:10 mg:BO:10 phy:BW:10',
  poedeiras: 'me:H:1 cp:I:10 ca:J:10 k:L:10 na:M:10 cl:N:10 dm:AQ:10 ee:AR:10 st:AV:10 cf:AW:10 ndf:AX:10 adf:AY:10 p:BE:10 mg:BF:10 s:BG:10 ge:BU:1 phy:CQ:10',
  leite: cattle + ' adf:AG:.01', leitelucro: cattle,
  corte: 'dm:G:.01 cp:I:10 ca:J:10 p:K:10 ndf:M:.01 ee:N:10 mg:O:10 na:P:10 k:Q:10 s:R:10 cl:Z:10 adf:AE:.01 ash:AK:10',
  caes: 'cp:I:10 ca:J:10 p:K:10 k:M:10 na:N:10 cl:O:10 dm:AC:10 ee:AD:10 phy:AI:10 ash:AM:10 ge:AN:1 mg:AQ:10 s:AW:10 st:AZ:10 cf:BA:10 ndf:BB:10 adf:BC:10', // (its metabolizable energy is a formula of these)
  equinos: 'dm:G:.01 cp:I:10 ca:K:10 p:L:10 na:M:10 cl:N:10 k:O:10 mg:P:10 s:Q:10',
  peixes: 'dm:G:1 cp:M:1 ee:O:1 cf:P:1 ash:Q:1 ca:AF:1 p:AG:1 k:AH:1 cl:AI:1 mg:AJ:1 na:AK:1 s:AL:1',
  coelhos: 'cp:H:1 ca:I:1 p:J:1 k:K:1 na:L:1 cl:M:1 dm:AB:1 ee:AC:1 st:AE:1 cf:AF:1 ndf:AG:1 adf:AH:1 ash:AK:1 ge:AL:1 mg:AM:1',
  avestruz: bird + ' mg:BG:1', exoticas: bird + ' mg:BG:10000',
};
export const SHEET = 'Z-score', NAMES = ['Milho', 'Farelo de soja', 'Glúten de milho'];

function write(id) {
  const S = SPECIES[id], json = read(S.book), I = json.sheets.Ingredientes, feeds = Z_FEEDS[id], first = S.free[1] - feeds.length + 1;
  const Z = (json.sheets[SHEET] = { A1: ['Ingrediente'], B1: ['Probabilidade, %'], C1: ['Z × (−1)'] }), made = [];
  const cols = Object.fromEntries(COLS[id].split(' ').map((x) => { const [k, c, f] = x.split(':'); return [c, { from: C[k], f: +f }]; }));
  const picked = Object.keys(I).filter((a) => /^[A-Z]+5$/.test(a) && /^=OFFSET\(/.test(I[a][0])).map((a) => a.slice(0, -1)).filter((c) => colNum(c) >= colNum('G'));
  const put = (sheet, a, f) => { json.sheets[sheet][a] = [f, null]; made.push([sheet, a]); };
  feeds.forEach((index, i) => {
    const from = S.rowOf(index), to = S.rowOf(first + i), z = `'${SHEET}'!$C$${2 + i}`;
    Z['A' + (2 + i)] = [NAMES[i]];
    Z['B' + (2 + i)] = [FR[['J563', 'R563', 'Z563'][i]][0]]; // the probabilities saved in the broiler workbook
    put(SHEET, 'C' + (2 + i), `=-NORM.S.INV(B${2 + i}/100)`);
    put('Ingredientes', 'B' + to, `=B${from}&"_Z_Score"`);
    const todo = [...picked], done = new Set();
    while (todo.length) {
      const c = todo.pop(), own = I[c + from]?.[0];
      if (done.has(c)) continue;
      done.add(c);
      if (own == null || own === '') { delete I[c + to]; continue; }
      const sd = cols[c] && FR[cols[c].from + SD[i]]?.[1];
      if (sd && Number(I[c + from][1] ?? own)) { // the mean less z standard deviations, never below zero
        const d = +(sd * cols[c].f).toPrecision(12);
        put('Ingredientes', c + to, `=MAX(0,${c}${from}${d < 0 ? '-' : '+'}${z}*${Math.abs(d)})`);
      } else if (typeof own === 'string' && own[0] === '=' && new RegExp(`[A-Z]${from}\\b`).test(own)) { // worked out from this feed's own figures
        const f = own.replace(new RegExp(`(?<![\\w!$'])([A-Z]{1,3})${from}\\b`, 'g'), (_, x) => { todo.push(x); return x + to; });
        put('Ingredientes', c + to, f);
      } else put('Ingredientes', c + to, `=${c}${from}`);
    }
  });
  // formulas those rows already had (the cattle's concentrate): their saved values change with the rest
  const rows = feeds.map((_, i) => S.rowOf(first + i));
  for (const [a, [f]] of Object.entries(I)) if (rows.includes(+a.replace(/\D+/, '')) && String(f)[0] === '=' && !made.some(([s, x]) => s === 'Ingredientes' && x === a)) made.push(['Ingredientes', a]);
  const book = new Book(json);
  for (const [s, a] of made) { const v = book.get(s, a); if (v == null || typeof v === 'object') throw new Error(`${id} ${s}!${a}: ${JSON.stringify(v)}`); json.sheets[s][a][1] = v; }
  // each column holds the broilers' nutrient, in the unit given: the two tables' means are close (or both next to nothing)
  for (const [c, { from, f }] of Object.entries(cols)) feeds.forEach((index, i) => {
    const a = book.get('Ingredientes', c + S.rowOf(index)), b = FR[from + MEAN[i]]?.[1] * f;
    if (a && b && (a / b > 3 || a / b < 1 / 3)) console.log(`check ${id} ${NAMES[i]} ${c}: ${a}, broilers ${b}`);
  });
  fs.writeFileSync(new URL('../' + S.book, import.meta.url), JSON.stringify(json));
  console.log(id, feeds.length, 'feeds,', made.length, 'cells');
}
if (process.argv[1]?.endsWith('zscore.mjs')) for (const id of Object.keys(COLS)) write(id);
