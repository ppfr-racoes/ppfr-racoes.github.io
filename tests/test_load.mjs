// The files index.html starts early must be exactly the ones the app asks for: same list, same version.
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert/strict';
import { SPECIES } from '../js/species.js';
const root = new URL('..', import.meta.url).pathname, read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const html = read('index.html'), V = /const V = '(\w+)'/.exec(read('sw.js'))[1], mods = new Set();
(function walk(f) {
  if (mods.has(f)) return; mods.add(f);
  for (const m of read(f).matchAll(/^import .*?from '([^']+)'/gm)) { const [p, v] = m[1].split('?v='); assert.equal(v, V, f); walk(path.normalize(path.join(path.dirname(f), p))); }
})('js/app.js');
assert.deepEqual([...html.matchAll(/modulepreload" href="([^"?]+)\?v=(\w+)"/g)].map((m) => { assert.equal(m[2], V); return m[1]; }).sort(), [...mods].sort());
const data = new Function(`return ${/var data = (\{.*?\});/.exec(html)[1]}`)();
assert.deepEqual(Object.keys(data).sort(), Object.keys(SPECIES).sort());
for (const [id, S] of Object.entries(SPECIES)) assert.deepEqual(data[id].map((f) => `engine/${f}.json`), [S.book, S.patch].filter(Boolean), id);
assert.ok(html.includes(`v = '?v=${V}'`));
const wasm = (f) => /highs\.wasm(\?v=\w+)/.exec(read(f))[1]; assert.equal(wasm('js/app.js'), wasm('js/solver-worker.js'));
console.log('load ok', mods.size, 'modules');
