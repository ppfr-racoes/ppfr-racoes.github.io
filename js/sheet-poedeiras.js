// Reads the author's Google Sheet "PPFR Poedeiras e codornas - Base de dados" and maps it onto the hens workbook (poedeiras.json).
// As for swine (sheet.js): only literal cells are replaced; the workbook's formulas always stay as the author wrote them.
import { colNum, colStr } from '../engine/xl.js?v=20261225m';
import { gviz, csv } from './sheet.js?v=20261225m';

export const SHEET_ID = '1_jTdkU53dsFKXVThnN4E6cxlwc4L74giyMb2THlO-80';
const base = `https://docs.google.com/spreadsheets/d/${SHEET_ID}`;
const GID = { micro: 71492190, yolk: 1664262920 };

export async function readSheet(fetchFn = fetch) {
  const [ih, id, eh, e6, ed, mi, yo] = await Promise.all([ // row 6 ("Minimum" over numbers) read apart, like the headers
    gviz('Ingredientes', 'A1:FT3', 1, fetchFn, base), gviz('Ingredientes', 'A4:FT505', 4, fetchFn, base),
    gviz('Exigências', 'A1:CQ5', 1, fetchFn, base), gviz('Exigências', 'A6:CQ6', 6, fetchFn, base), gviz('Exigências', 'A7:CQ171', 7, fetchFn, base),
    csv(GID.micro, fetchFn, base), csv(GID.yolk, fetchFn, base),
  ]);
  return { ing: { ...ih, ...id }, req: { ...eh, ...e6, ...ed }, micro: mi, yolk: yo };
}

// Sheet cells -> workbook cells: [[sheet, address, value]]. Throws if the layout is not the one the app was built for.
export function mapToWorkbook({ ing, req, micro, yolk }) {
  const out = [];
  // Ingredientes: sheet row = Excel row - 41 (Excel 45..546); row 3 = Excel column. ES and EN names (C, D) and the two
  // energy sets (G, H, code "G+509") sit 509 rows lower, for library rows up to 339 (energies: rows 47..155 only).
  // H47:H155 is what EMAves / EMGalinhas paste, so it is not read from the sheet.
  const lineKey = Object.keys(ing).find((a) => /^[A-Z]+1$/.test(a) && ing[a] === 'Linha no Excel');
  if (!lineKey || ing.B1 !== 'Ingrediente') throw new Error('Ingredientes: layout changed');
  const lineCol = lineKey.slice(0, -1), lastCol = colNum(lineCol);
  for (let sr = 4; sr <= 505; sr++) {
    const r = ing[lineCol + sr];
    if (r !== sr + 41) throw new Error(`Ingredientes row ${sr}: expected Excel row ${sr + 41}, found ${r}`);
    for (let c = 1; c < lastCol; c++) {
      const L = colStr(c), v = ing[L + sr] ?? null, head = ing[L + '1'], code = ing[L + '3'] ?? '', low = /^([GH])\+509$/.exec(code);
      if (head === 'Ingredient (EN)' || head === 'Ingrediente (ES)') { if (r <= 339) out.push(['Ingredientes', (head === 'Ingredient (EN)' ? 'D' : 'C') + (r + 509), v]); }
      else if (low) { if (r >= 47 && r <= 155) out.push(['Ingredientes', low[1] + (r + 509), v]); }
      else if (code === 'H' && r >= 47 && r <= 155) continue;
      else if (/^[A-Z]{1,3}$/.test(code)) out.push(['Ingredientes', code + r, v]);
    }
  }
  // Exigências: sheet row = Nutrientes row from 6 on; A row, B name, C EN and D ES names (Ingredientes rows 3 and 2, column =
  // row + 305), E unit, F maximum. Requirement columns from G: row 4 holds the Nutrientes column; rows 1..3 = Nutrientes 3..5.
  if (req.B5 !== 'Nutriente' || req.F5 !== 'Máximo') throw new Error('Exigências: layout changed');
  for (let r = 6; r <= 171; r++) {
    if (req['A' + r] !== r) throw new Error(`Exigências row ${r}: column A says ${req['A' + r]}`);
    const tc = colStr(r + 305);
    out.push(['Nutrientes', 'B' + r, req['B' + r] ?? null], ['Ingredientes', tc + 3, req['C' + r] ?? null], ['Ingredientes', tc + 2, req['D' + r] ?? null],
      ['Nutrientes', 'E' + r, req['E' + r] ?? null], ['Nutrientes', 'D' + r, req['F' + r] ?? null]);
  }
  for (let c = colNum('G'); c <= colNum('CQ'); c++) {
    const code = req[colStr(c) + '4'];
    if (!code) throw new Error(`Exigências column ${colStr(c)}: no Excel column code`);
    for (let r = 1; r <= 171; r++) if (r !== 4 && r !== 5) out.push(['Nutrientes', code + (r <= 3 ? r + 2 : r), req[colStr(c) + r] ?? null]);
  }
  // Microminerais: Nutrientes DT57:EE71 placed at A1. Cor da gema: CorGema B84:C89 at A1:B6.
  for (let i = 1; i <= 15; i++) for (let k = 1; k <= 12; k++) out.push(['Nutrientes', colStr(colNum('DT') + k - 1) + (56 + i), micro[colStr(k) + i] ?? null]);
  for (let i = 1; i <= 6; i++) out.push(['CorGema', 'B' + (83 + i), yolk['A' + i] ?? null], ['CorGema', 'C' + (83 + i), yolk['B' + i] ?? null]);
  return out;
}
