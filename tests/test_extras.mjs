// The words of js/extras.js: the same keys, with the same blanks to fill, in the three languages, and every key asked for exists.
import { X } from '../js/extras-textos.js'; import { readFileSync } from 'fs'; import { load, T } from '../js/i18n.js'; import assert from 'node:assert/strict';
const shape = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join() : shape(v)]));
for (const l of ['en', 'es']) assert.deepEqual(shape(X[l]), shape(X.pt), l);
const read = (f) => readFileSync(new URL('../js/' + f, import.meta.url), 'utf8'), code = read('extras.js'), used = [...new Set([...code.matchAll(/(?:\bT|\bx\(\))\.(\w+)/g)].map((m) => m[1]))], missing = used.filter((k) => !(k in X.pt)); assert.deepEqual(missing, []);
for (const l of ['pt', 'en', 'es']) await load(l);
const page = [...new Set([...code.matchAll(/\bL\(\)\.(\w+)/g)].map((m) => m[1]))], all = (l) => new Set([T[l], ...Object.values(T[l]).filter((v) => v && typeof v === 'object')].flatMap((o) => Object.keys(o)));
for (const l of ['pt', 'en', 'es']) { const has = all(l); assert.deepEqual(page.filter((k) => !has.has(k)), [], l); for (const k of ['tabCurves', 'tabPhases', 'excelHint', 'prOpen', 'useIng', 'useNote', 'extraFail', 'mixCap', 'mixStep', 'mixNoStep', 'mixBatches', 'mixEach', 'mixAll', 'mixOff', 'mixZero', 'mixNote', 'mixAnimals', 'mixN', 'mixKg', 'mixDays', 'mixUse']) assert(typeof T[l][k] === 'string', `${l} ${k}`); }
console.log('ok   words of the curves, phases, price list and spreadsheet:', used.length, 'keys;', Object.keys(X.pt).filter((k) => !used.includes(k) && typeof X.pt[k] === 'string').join(', ') || 'none', 'unused');
