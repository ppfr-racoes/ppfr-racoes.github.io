// The workbooks as the site downloads them: node tools/planilhas.mjs (tools/paginas.mjs runs it too)
// Each cell of engine/*.json is [formula or value, value saved by Excel]. The site works everything out from the first and never reads the second,
// which is there for the tests: engine/leve/*.json are the same workbooks without it, up to 28% smaller. tests/test_load.mjs checks that they match.
import fs from 'node:fs';
import { SPECIES } from '../js/species.js';

const at = (f) => new URL('../' + f, import.meta.url);
const light = (cells) => { for (const a in cells) cells[a] = [cells[a][0]]; };
export const FILES = [...new Set(Object.values(SPECIES).flatMap((S) => [S.book, S.patch]).filter(Boolean))];
export function slim(file) {
  const j = JSON.parse(fs.readFileSync(at(file)));
  if (j.sheets) Object.values(j.sheets).forEach(light); else light(j.cells); // the profit layer is one list of cells
  return JSON.stringify(j);
}
export function write() { fs.mkdirSync(at('engine/leve/'), { recursive: true }); for (const f of FILES) fs.writeFileSync(at(f.replace('engine/', 'engine/leve/')), slim(f)); }
if (process.argv[1] === new URL(import.meta.url).pathname) write();
