// The stock: balances, alerts, links between animals, and the reading of a link (js/estoque-dados.js); the words of js/estoque.js.
import * as S from '../js/estoque-dados.js'; import { X } from '../js/estoque-textos.js'; import { PRICE_KEYS } from '../js/precos.js'; import { readFileSync } from 'fs'; import assert from 'node:assert/strict';
const bin = (id, o = {}) => ({ id, name: id, cap: null, alert: null, only: null, links: {}, no: {}, ...o }), eq = assert.deepEqual;
const q = (d, id) => S.balances(d).get(id).qty, st = (d, id) => { const b = d.bins.find((x) => x.id === id); return S.status(d, b, S.balances(d).get(id)); };
let t = 1; const put = (d, k, kgs) => S.add(d, { id: S.newId(), t: t++, k, d: kgs });
{ // a 30 t silo, alert at 80% used
  const d = S.empty(); d.bins.push(bin('milho', { cap: 30000 }), bin('sal'));
  put(d, 'count', { milho: 30000 }); put(d, 'count', { sal: 500 });
  const m = S.mixture(d, new Map([['milho', 23999], ['sal', 100]]), { sp: 'suinos' }); assert.equal(st(d, 'milho').state, 'ok');
  put(d, 'mix', { milho: 1 }); assert.equal(st(d, 'milho').state, 'low'); assert.equal(st(d, 'milho').used, 80); // exactly 80%
  d.alert = 90; assert.equal(st(d, 'milho').state, 'ok'); d.bins[0].alert = 70; assert.equal(st(d, 'milho').state, 'low'); // its own limit goes first
  assert.equal(st(d, 'sal').used, 20); put(d, 'in', { sal: 600 }); eq([q(d, 'sal'), st(d, 'sal').used], [1000, 0]); // bags: full is what there was after the purchase
  put(d, 'mix', { sal: 1000 }); assert.equal(st(d, 'sal').state, 'out'); put(d, 'mix', { sal: 1 }); assert.equal(st(d, 'sal').state, 'neg');
  d.log = d.log.filter((e) => e !== m); eq([q(d, 'milho'), q(d, 'sal')], [29999, 99]); // a mixture taken back
  put(d, 'count', { milho: 20000 }); d.log = d.log.filter((e) => e.k !== 'mix'); assert.equal(q(d, 'milho'), 20000); // what came before a count does not matter
  put(d, 'in', { milho: 15000 }); assert.equal(st(d, 'milho').state, 'over');
  S.dropBin(d, 'sal'); assert(d.log.every((e) => !('sal' in e.d) && Object.keys(e.d).length));
}
{ // many lines: the oldest go into the starting balance and nothing changes
  const d = S.empty(); d.bins.push(bin('a')); put(d, 'count', { a: 1e6 }); for (let i = 0; i < 2500; i++) put(d, 'mix', { a: 0.1 });
  assert.equal(d.log.length, S.LOG); assert(Math.abs(q(d, 'a') - (1e6 - 250)) < 1e-6); assert.equal(S.balances(d).get('a').ref, 1e6);
}
{ // how many mixtures, what ends first, what is missing
  const all = new Map([['a', { qty: 1000 }], ['b', { qty: 90 }]]); eq(S.reach(all, new Map([['a', 300], ['b', 30]])), { n: 3, id: 'b', short: [] }); eq(S.reach(all, new Map([['a', 300], ['b', 100]])), { n: 0, id: 'b', short: [['b', 10]] }); assert.equal(S.reach(all, new Map([['z', 1]])), null);
}
{ // the same corn for pigs and hens; another one for pigs only
  const d = S.empty(); d.bins.push(bin('m', { name: 'Milho, Grão 7,86%PB', pk: 'milho' })); S.link(d, d.bins[0], 'suinos', '56', 'Milho');
  const pig = () => S.binFor(d, 'suinos', 'suinos', '56')?.id, hen = () => S.binFor(d, 'poedeiras', 'poedeiras', '56')?.id;
  eq([pig(), hen()], ['m', undefined]); // never by itself
  const sug = (key, names, pk, sp = 'poedeiras') => S.suggest(d, sp, sp, key, names, pk)?.id;
  assert.equal(sug('56', ['Milho, Grão 7,81% PB'], PRICE_KEYS.poedeiras[56]), 'm'); assert.equal(sug('62', ['Milho, Glúten 60% PB'], PRICE_KEYS.poedeiras[62]), undefined); assert.equal(sug('81', ['Soja, Farelo 45,6% PB'], 'fareloSoja'), undefined);
  S.link(d, d.bins[0], 'poedeiras', '56', 'Milho'); assert.equal(hen(), 'm');
  d.bins.push(bin('p', { only: 'suinos' })); S.link(d, d.bins[1], 'suinos', '56', 'Milho'); eq([pig(), hen()], ['p', 'm']); // one stock for each ingredient of an animal
  d.bins[0].only = 'suinos'; assert.equal(hen(), undefined);
  const e = S.empty(); e.bins.push(bin('c', { name: 'Calcário Calcítico', pk: 'calcario' })); assert.equal(S.suggest(e, 'mineral', 'mineral', '4', ['Calcário dolomítico'], 'calcario'), null); assert.equal(S.suggest(e, 'mineral', 'mineral', '3', ['Calcário calcítico'], 'calcario').id, 'c');
  S.refuse(e.bins[0], 'mineral', '3'); assert.equal(S.suggest(e, 'mineral', 'mineral', '3', ['Calcário calcítico'], 'calcario'), null);
}
{ // the addresses
  const id = '1Akdu47L_n8nq4_z7n4GW9hgTZZgR1aoHb6U4tRFpVbw', g = (u) => S.address(u)?.url;
  assert.equal(g(`https://docs.google.com/spreadsheets/d/${id}/edit?usp=sharing#gid=12`), `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&gid=12`); assert.equal(g(`https://docs.google.com/spreadsheets/u/1/d/${id}/edit`), `https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json`);
  assert.equal(g('https://docs.google.com/spreadsheets/d/e/2PACX-1vQ/pubhtml?gid=5&single=true'), 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQ/pub?output=csv&single=true&gid=5');
  for (const bad of ['', 'milho', 'http://silo.com/a', 'javascript:alert(1)', 'https://a:b@silo.com/', 'file:///etc/passwd']) assert.equal(S.address(bad), null, bad);
}
const read = (text, home = ',', kind = 'text') => { const r = S.parse(text, kind), dec = r.typed ? '.' : S.decimalOf(r.rows.flat(), home), c = S.columnsIn(r.rows, dec); return S.linesOf(r.rows, { name: c.name.i, qty: c.qty.i, cap: c.cap?.i }, dec).map((l) => [l.name, l.qty, l.cap]); };
{ // figures: 12.400 must never be 12.4 kg
  eq(read('Ingrediente;Estoque (kg)\nMilho;12.400\nSal;250'), [['Milho', 12400, null], ['Sal', 250, null]]); eq(read('Ingredient,Stock\nCorn,"12,400"\nSalt,250', '.'), [['Corn', 12400, null], ['Salt', 250, null]]);
  eq(read('Ingrediente,Saldo\nMilho,"12.400,5"\nSal,"80,25"'), [['Milho', 12400.5, null], ['Sal', 80.25, null]]); eq(read('Nome\tPreço\tCapacidade\tSaldo\nMilho\t1,10\t30.000\t12.400 kg'), [['Milho', 12400, 30000]]);
  eq(read('Item,kg\nMilho,12400.5\nSal,980'), [['Milho', 12400.5, null], ['Sal', 980, null]]); assert(Number.isNaN(S.figure('980.5', ','))); assert(Number.isNaN(S.figure('12.40', ','))); assert.equal(S.figure('−3', ','), -3); assert.equal(S.figure('0,5 t', ','), 0.5);
  eq(read('Milho;100\nMilho;50\nSal;7'), [['Milho', 150, null], ['Sal', 7, null]]); // two silos, no titles
}
eq(read('Item;Data;Saldo\nMilho;01.01.2027;12.400\nSal;02.01.2027;250'), [['Milho', 12400, null], ['Sal', 250, null]]); // a date says nothing of the decimals
{ // a program's answer
  eq(read('[{"name":"Corn","kg":12400},{"name":"Salt","kg":1.5}]'), [['Corn', 12400, null], ['Salt', 1.5, null]]); eq(read('{"ok":true,"data":{"silos":[{"id":7,"silo":"Milho","level":{"kg":900},"capacity":1000}]}}'), [['Milho', 900, 1000]]);
  eq(read('{"Milho":12400,"Sal":"250"}'), [['Milho', 12400, null], ['Sal', 250, null]]); eq(read('{"stock":{"Milho":12400,"Sal":250}}'), [['Milho', 12400, null], ['Sal', 250, null]]); eq(read('{"Milho":{"kg":5},"Sal":{"kg":6}}'), [['Milho', 5, null], ['Sal', 6, null]]);
  eq(read('google.visualization.Query.setResponse({"status":"ok","table":{"cols":[{"label":"Ingrediente"},{"label":"Quantidade"}],"rows":[{"c":[{"v":"Milho"},{"v":12400.0,"f":"12.400"}]},{"c":[{"v":"Sal"},null]}]}});', ',', 'google'), [['Milho', 12400, null]]);
  assert.throws(() => S.parse('<!DOCTYPE html><html>', 'text'), /html/); assert.throws(() => S.parse('<html>login</html>', 'google'), /denied/); assert.throws(() => S.parse('x({"status":"error"})', 'google'), /denied/); assert.throws(() => S.parse('', 'text'), /empty/);
}
{ // readings: the link tells the balance, a mixture is only noted; a column put in between is followed; a lost line keeps the last quantity
  const d = S.empty(); d.feed = { url: 'https://x.com/a', unit: 't', dec: '.', name: { i: 0, head: 'Item' }, qty: { i: 1, head: 'Saldo' }, t: null }; d.bins.push(bin('m', { cap: 30000, live: { line: 'Milho', qty: 0, ref: 0, t: null } }), bin('s', { live: { line: 'Sal', qty: 0, ref: 0, t: null } }), bin('x')); put(d, 'count', { x: 10 });
  eq(S.take(d, [{ name: 'MILHO ', qty: 6 }, { name: 'Sal', qty: 1 }], 50), []); eq([q(d, 'm'), st(d, 'm').state, d.feed.t], [6000, 'low', 50]);
  const e = S.mixture(d, new Map([['m', 500], ['x', 4]]), {}); eq([q(d, 'm'), q(d, 'x'), e.v], [6000, 6, { m: 500 }]);
  S.take(d, [{ name: 'Sal', qty: 0.2 }], 60); eq([q(d, 's'), st(d, 's').used, d.bins[0].live.t], [200, 80, 50]); eq(S.take(d, [{ name: 'Sal', qty: 0.9 }], 70).map((b) => b.id), ['m']); assert.equal(st(d, 's').used, 0); // bought again
  eq(S.take(d, [], 80).length, 2); assert.equal(d.feed.t, 70);
  S.unlive(d, d.bins[0]); S.mixture(d, new Map([['m', 500]]), {}); assert.equal(q(d, 'm'), 5500); // the link is off: by hand again
  const rows = [['Item', 'Preço', 'Saldo'], ['Milho', 1, 9]]; assert.equal(S.findCol(rows, { i: 1, head: 'Saldo' }), 2); assert.equal(S.findCol(rows, { i: 1, head: 'Estoque' }), -1); assert.equal(S.inKg(50, 'pct', 30000), 15000); assert.equal(S.inKg(50, 'pct', null), null);
  eq(S.check(JSON.parse(JSON.stringify(d))), JSON.parse(JSON.stringify(d))); // kept and read again
}
{ // the chart: the balance after each entry, and how much leaves a day
  const d = S.empty(), D = 864e5; d.bins.push(bin('a', { h: [[9 * D, 50]] }), bin('b')); for (const [day, k, m] of [[0, 'count', { a: 1000 }], [2, 'mix', { a: 100, b: 5 }], [4, 'in', { a: 500 }], [6, 'mix', { a: 300 }], [7, 'in', { b: 9 }]]) S.add(d, { id: S.newId(), t: day * D, k, d: m });
  eq(S.series(d, 'a').map((p) => [p.t / D, p.qty, p.k]), [[0, 1000, 'count'], [2, 900, 'mix'], [4, 1400, 'in'], [6, 1100, 'mix'], [9, 50, 'read']]);
  const s = S.series(d, 'a').slice(0, 4); eq(S.series(d, 'a').map((p) => p.full), [1000, 1000, 1400, 1400, 50]); assert.equal(S.pace(s, 10 * D), 40); assert.equal(S.pace(s, 2 * D), null); assert.equal(S.pace(s, 60 * D), null); assert.equal(S.pace([], 5), null); assert.equal(S.pace(s, 34 * D), 10);
  const e = S.empty(); e.feed = { unit: 'kg' }; e.bins.push(bin('m', { live: { line: 'M', qty: 0, ref: 0, t: null } })); for (let i = 0; i < 1500; i++) S.take(e, [{ name: 'M', qty: 5000 - i }], i * 18e5); assert.equal(e.bins[0].h.length, S.READS); eq(e.bins[0].h.at(-1), [1499 * 18e5, 3501]);
}
{ // what is not a stock is refused
  const ok = () => { const d = S.empty(); d.bins.push(bin('a')); put(d, 'count', { a: 5 }); return JSON.parse(JSON.stringify(d)); }; assert(S.check(ok()));
  for (const f of [(d) => { d.v = 2; }, (d) => { d.alert = 0; }, (d) => { d.bins[0].id = '<b>'; }, (d) => { d.bins[0].cap = -1; }, (d) => { d.log[0].d.a = '5'; }, (d) => { d.log[0].k = 'x'; }, (d) => { d.feed = { url: 'javascript:1' }; }, (d) => { d.bins.push(d.bins[0]); }]) { const d = ok(); f(d); assert.equal(S.check(d), null, f); } assert.equal(S.check(null), null);
}
const shape = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'string' ? [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join() : shape(v)])); for (const l of ['en', 'es']) eq(shape(X[l]), shape(X.pt), l);
const code = readFileSync(new URL('../js/estoque.js', import.meta.url), 'utf8'), used = new Set([...code.matchAll(/(?:\bT|\bx\(\))\.(\w+)/g)].map((m) => m[1])); eq([...used].filter((k) => !(k in X.pt)), []); eq(Object.keys(X.pt).filter((k) => !used.has(k)), []);
console.log('ok   stock: balances, alerts, links between animals, readings of a link;', used.size, 'keys of text');
