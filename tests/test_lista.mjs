// The price list from outside (js/lista.js) and the mixing sheet by batches (js/ficha.js). Run: node tests/test_lista.mjs
import assert from 'node:assert/strict'; import { match, columnsOf, unitOf, KG } from '../js/lista.js'; import { batches } from '../js/ficha.js'; import { write, open, table } from '../js/planilha.js';
import { readFileSync } from 'fs'; import { SPECIES } from '../js/species.js'; import { withProfit } from '../engine/lucro.js';
const number = (v) => { if (typeof v === 'number') return v; const s = String(v ?? '').replace(/^\s*(R\$|US\$|\$)\s*/, '').trim(); if (!s || !/^-?[\d.,]+$/.test(s)) return NaN; return Number(/,\d+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : /^\d{1,3}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '') : s); };
const W = [['Milho 7,88%', 'Corn 7.88%', 'Maíz 7,88%'], ['Soja, farelo 45%', 'Soybean meal 45%', 'Soja, harina 45%'], ['Milho, glúten 60%', 'Corn gluten meal 60%', 'Maíz, gluten 60%'], ['Óleo de soja', 'Soybean oil', 'Aceite de soja'], ['Fosfato bicálcico', 'Dicalcium phosphate', 'Fosfato bicálcico'], ['Sal comum', 'Salt', 'Sal común'], ['L-Lisina HCl', 'L-Lysine HCl', 'L-Lisina HCl']].map((names, i) => ({ i, names }));
const by = (lines) => Object.fromEntries(match(lines, W).map((m) => [m.i, [m.line, m.sure]]));
assert.deepEqual(by(['Milho em grão', 'Farelo de soja 45%', 'Óleo de soja', 'Sal', 'Glúten de milho 60', 'Fosfato bicalcico', 'Lisina']), { 0: [0, true], 1: [1, true], 2: [4, true], 3: [2, true], 4: [5, true], 5: [3, true], 6: [6, false] }); // which lysine it is, the person confirms
assert.deepEqual(by(['Ground corn', 'Soybean meal', 'Soybean oil']), { 0: [0, true], 1: [1, true], 3: [2, true] });
assert.deepEqual(by(['Calcário', 'Ureia']), {});
const rows = [['Fornecedor X'], ['Item', 'Código', 'Produto', 'Estoque', 'Preço (R$/t)'], [1, 'A1', 'Milho grão', 300, 1150], [2, 'A2', 'Farelo de soja', 40, 'R$ 1.980,00'], [3, 'B7', 'Óleo de soja', 3, 6200]];
const c = columnsOf(rows, W, number); assert.equal(c.name, 2); assert.equal(c.price, 4); assert.equal(unitOf(c.head, []), 't'); assert.equal(number(rows[3][4]), 1980); assert.equal(KG[unitOf('Valor', [61, 58, 60])], 60); assert.equal(unitOf('Preço por kg', [1000]), 'kg'); assert.equal(unitOf('', [1.1, .9]), 'kg');
{ const r = table('Milho;1,20\nFarelo de soja;2,05\nSal;0,90', (s, point) => (point ? Number(s) : number(s))), q = columnsOf(r, W, number); assert.deepEqual([q.name, q.price, r[1][1]], [0, 1, 2.05]); }
// the page's own list, saved and opened again, in every program and language: each line goes back to its ingredient, or is left for the person to confirm
let lost = 0, unsure = 0, all = 0;
for (const [id, S] of Object.entries(SPECIES)) { const read = (f) => JSON.parse(readFileSync(new URL('../' + f, import.meta.url))), json = S.patch ? withProfit(read(S.book), read(S.patch)) : read(S.book), b = new S.Engine(json, null).book, get = b.get.bind(b), lib = [...S.lib(get)].slice(0, 60);
  const wanted = lib.map((i) => ({ i, names: ['pt', 'en', 'es'].map((l) => S.ingName(get, i, l)) }));
  for (const l of [0, 1, 2]) { const m = match(wanted.map((x) => x.names[l]), wanted); all += lib.length; for (const x of m) if (lib[x.line] !== x.i && x.sure && wanted[x.line].names[l] !== wanted[lib.indexOf(x.i)].names[l]) { lost++; console.log('wrong', id, wanted[x.line].names[l], '->', wanted[lib.indexOf(x.i)].names[l]); } unsure += lib.length - m.filter((x) => x.sure).length; } }
assert.equal(lost, 0);
const file = await write([{ name: 'Preços', rows: [['Ingrediente', 'Preço por kg'], ['Milho 7,88%', 1.15], ['Sal comum', .9]] }]), back = await (await open(file, number))[0].rows(); assert.deepEqual(back, [['Ingrediente', 'Preço por kg'], ['Milho 7,88%', 1.15], ['Sal comum', .9]]);
// batches
{ const kgs = [612.34, 287.5, 95.2, 4.31, .65], a = batches(kgs, 300, .1), b = batches(kgs, 0, 0), d = batches(kgs, 1000, 0); assert.equal(a.n, 4); assert(a.rows.every((r, i) => Math.abs(r.kg * 10 - Math.round(r.kg * 10)) < 1e-9 && Math.abs(r.kg - kgs[i] / 4) <= .05 + 1e-12)); assert(Math.abs(a.rows[4].off - (.2 - .1625) / .1625) < 1e-9); assert.equal(b.n, 1); assert(b.rows.every((r, i) => r.kg === kgs[i] && r.off === 0)); assert.equal(d.n, 1); }
console.log(`ok   price lists (${all} names of the libraries: none taken for another one, ${unsure} left to confirm) and batches`);
