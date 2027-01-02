// The stock of ingredients: its balances, alerts and history, and the reading of a link that tells the quantities. No page here:
// tests/test_estoque.mjs runs it in Node. Kept in this browser (js/estoque.js), one stock for all animals.
// data: { v, alert, bins, base, log, feed }
//   bins: [{ id, name, cap, alert, only, links, no, pk, live }]. cap: the silo's capacity in kg (null: bags, measured from the last purchase); alert: % used
//     (null: the general one); only: the program it is kept for (null: all); links: { program: { key: name } }, the ingredients that come out of it;
//     h: [[t, qty]], the readings of the link, one an hour at most, for the chart; no: { program: [keys] }, links the user refused; pk: what it is in js/precos.js; live: { line, qty, ref, t }, when its balance comes from the link
//   log: [{ id, t, k: 'in' | 'mix' | 'count', d: { bin: kg }, v, sp, what, kg }], in the order they happened; v: what a mixture took from stocks read by the link
//   base: { bin: { qty, ref } }, the balance before the first line of the log
//   feed: { url, unit, dec, name, qty, t }, the link: the titles and places of its two columns and when it was last read
import { words, likeness } from './lista.js?v=20270102b';

export const empty = () => ({ v: 1, alert: 80, bins: [], base: {}, log: [], feed: null });
export const ALERT = [1, 100], MAX_KG = 1e9, LOG = 2000, READS = 700;
export const newId = (t = Date.now()) => t.toString(36) + Math.random().toString(36).slice(2, 6);

const clean = (v) => +v.toPrecision(12); // no 0.30000000000000004
function step(all, e) {
  for (const [id, kg] of Object.entries(e.d)) {
    const b = all.get(id); if (!b) continue;
    if (e.k === 'in') { b.qty = clean(b.qty + kg); b.ref = Math.max(0, b.qty); } // without a silo, full is what there was after the last purchase
    else if (e.k === 'mix') b.qty = clean(b.qty - kg);
    else { b.qty = kg; b.ref = Math.max(b.ref, kg); } // a count: what came before it no longer matters
  }
}
export function balances(d, each) { // Map: bin -> { qty, ref, live }; each(entry, balances so far): for the history
  const all = new Map(d.bins.map((b) => [b.id, { qty: d.base[b.id]?.qty ?? 0, ref: d.base[b.id]?.ref ?? 0 }]));
  for (const e of d.log) { step(all, e); each?.(e, all); }
  for (const b of d.bins) if (b.live) all.set(b.id, { qty: b.live.qty, ref: b.live.ref, live: true });
  return all;
}
export const limitOf = (d, bin) => bin.alert ?? d.alert;
export function status(d, bin, bal) { // { used: % of the capacity already used, or null; state: 'ok' | 'low' | 'out' | 'neg' | 'over' }
  const full = bin.cap ?? bal.ref, used = full > 0 ? ((full - bal.qty) / full) * 100 : null;
  const state = bal.qty < -1e-6 ? 'neg' : bal.qty <= 1e-6 ? 'out' : used != null && used >= limitOf(d, bin) - 1e-9 ? 'low' : bin.cap && bal.qty > bin.cap * (1 + 1e-9) ? 'over' : 'ok';
  return { used: used == null ? null : Math.max(0, used), full, state };
}
export const alarming = (state) => state === 'low' || state === 'out' || state === 'neg';
export const fits = (bin, prog) => bin.only == null || prog == null || bin.only === prog;

// ---------- what is registered ----------
export function add(d, e) { d.log.push(e); while (d.log.length > LOG) fold(d); return e; }
function fold(d) { // the oldest line goes into the starting balance
  const all = new Map(d.bins.map((b) => [b.id, { qty: d.base[b.id]?.qty ?? 0, ref: d.base[b.id]?.ref ?? 0 }])); step(all, d.log.shift()); d.base = Object.fromEntries(all);
}
export function mixture(d, needs, info, t = Date.now()) { // needs: Map bin -> kg
  const e = { id: newId(t), t, k: 'mix', d: {}, ...info }, v = {};
  for (const [id, kg] of needs) { const b = d.bins.find((x) => x.id === id); if (b) (b.live ? v : e.d)[id] = clean(kg); } // the link already tells what is left
  if (Object.keys(v).length) e.v = v;
  return add(d, e);
}
export function dropBin(d, id) {
  d.bins = d.bins.filter((b) => b.id !== id); delete d.base[id];
  for (const e of d.log) { delete e.d[id]; if (e.v) delete e.v[id]; }
  d.log = d.log.filter((e) => Object.keys(e.d).length || Object.keys(e.v ?? {}).length);
}
// How many mixtures like this one the stock allows: { n, id: the stock that ends first, short: [[bin, kg missing]] }; null when none is tracked.
export function reach(all, needs) {
  let n = Infinity, id = null; const short = [];
  for (const [b, kg] of needs) { const q = all.get(b)?.qty; if (q == null || !(kg > 0)) continue; const k = q / kg; if (k < n) { n = k; id = b; } if (q < kg * (1 - 1e-9)) short.push([b, kg - q]); }
  return id == null ? null : { n: Math.max(0, Math.floor(n + 1e-9)), id, short };
}

// ---------- which stock an ingredient comes out of ----------
export const binFor = (d, prog, kin, key) => d.bins.find((b) => fits(b, prog) && b.links[kin]?.[key] != null);
export function link(d, bin, kin, key, name) { for (const b of d.bins) if (b.links[kin]) { delete b.links[kin][key]; if (!Object.keys(b.links[kin]).length) delete b.links[kin]; } if (bin) (bin.links[kin] ??= {})[key] = name; }
export function refuse(bin, kin, key) { const l = (bin.no ??= {})[kin] ??= []; if (!l.includes(key)) l.push(key); }
const DOLO = /dolom/i;
// A stock that looks like the same product, for the user to confirm: never linked by itself. names: the ingredient's, in each language.
export function suggest(d, prog, kin, key, names, pk) {
  const ok = d.bins.filter((b) => fits(b, prog) && !b.links[kin] && !b.no?.[kin]?.includes(key) && DOLO.test(b.name) === names.some((n) => DOLO.test(n)));
  const same = pk && ok.find((b) => b.pk === pk); if (same) return same;
  let best = null, top = 0.6; for (const b of ok) { if (pk && b.pk) continue; const q = words(b.name), s = Math.max(...names.map((n) => likeness(q, words(n)))); if (s >= top + 1e-9 || (!best && s >= top)) { best = b; top = s; } }
  return best;
}

// ---------- the link ----------
// A Google Sheet's address, as copied from the browser, becomes the one that gives its data; any other is read as it is. null: not an address that can be read.
export function address(text) {
  let u; try { u = new URL(String(text).trim()); } catch { return null; }
  if (u.protocol !== 'https:' || u.username || u.password) return null;
  const gid = /[#&?]gid=(\d+)/.exec(u.href)?.[1];
  if (u.hostname === 'docs.google.com') {
    const pub = /^\/spreadsheets\/d\/e\/([\w-]+)/.exec(u.pathname), own = /^\/spreadsheets\/(?:u\/\d+\/)?d\/([\w-]{20,})/.exec(u.pathname);
    if (pub) return { kind: 'text', url: `https://docs.google.com/spreadsheets/d/e/${pub[1]}/pub?output=csv${gid ? `&single=true&gid=${gid}` : ''}` };
    if (own) return { kind: 'google', url: `https://docs.google.com/spreadsheets/d/${own[1]}/gviz/tq?tqx=out:json${gid ? `&gid=${gid}` : ''}` }; // figures as they are, whatever the way the sheet shows them
  }
  return { kind: 'text', url: u.href };
}
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
const leaf = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' ? v.trim().slice(0, 200) : '');
function flat(o, pre = '', out = {}) { for (const [k, v] of Object.entries(o)) { if (isObj(v)) { if (!pre) flat(v, k + '.', out); } else if (!Array.isArray(v)) out[pre + k] = leaf(v); } return out; }
function listIn(j, deep = 0) { // the longest list of records in the answer
  if (Array.isArray(j)) return j.some((x) => isObj(x) || Array.isArray(x)) ? j : null;
  if (!isObj(j) || deep > 3) return null;
  return Object.values(j).map((v) => listIn(v, deep + 1)).filter(Boolean).sort((a, b) => b.length - a.length)[0] ?? null;
}
function jsonRows(j) {
  let list = listIn(j);
  if (!list && isObj(j)) { // no list of records: { "Milho": 12400, ... } or { "Milho": { "kg": 12400 }, ... }, perhaps inside another name
    const e = Object.entries(j), recs = e.filter(([, v]) => isObj(v) && !Object.values(v).some(isObj)), plain = e.filter(([, v]) => !Number.isNaN(figure(leaf(v), '.')));
    if (plain.length >= recs.length) return [['', ''], ...plain.map(([k, v]) => [k, leaf(v)])];
    if (recs.length === 1) return jsonRows(recs[0][1]);
    list = recs.map(([k, v]) => ({ name: k, ...v }));
  }
  if (!list) return [];
  list = list.slice(0, 2000); if (Array.isArray(list[0])) return list.map((r) => (Array.isArray(r) ? r.slice(0, 60).map(leaf) : []));
  const recs = list.filter(isObj).map((x) => flat(x)), keys = [...new Set(recs.flatMap(Object.keys))].slice(0, 60);
  return [keys, ...recs.map((r) => keys.map((k) => r[k] ?? ''))];
}
function csvRows(text) {
  const s = text.replace(/^\ufeff/, ''), first = s.split(/\r?\n/).filter((l) => l.trim()).slice(0, 20), many = (c) => first.filter((l) => l.includes(c)).length > first.length / 2, sep = ['\t', ';', ','].find(many) ?? ',';
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < s.length && rows.length < 2000; i++) { const c = s[i]; if (q) { if (c !== '"') f += c; else if (s[i + 1] === '"') { f += '"'; i++; } else q = false; } else if (c === '"' && !f.trim()) { q = true; f = ''; } else if (c === sep) { row.push(f.trim()); f = ''; } else if (c === '\n') { row.push(f.trim()); rows.push(row.slice(0, 60)); row = []; f = ''; } else if (c !== '\r') f += c; }
  if (f.trim() || row.length) { row.push(f.trim()); rows.push(row.slice(0, 60)); }
  return rows.filter((r) => r.some((c) => c !== ''));
}
// -> { rows, typed }: typed, the figures came as figures; otherwise as text, and the decimal mark has to be known. Throws 'html', 'denied' or 'empty'.
export function parse(text, kind) {
  const s = String(text).trim(); let out;
  if (kind === 'google') {
    let j; try { j = JSON.parse(s.slice(s.indexOf('(') + 1, s.lastIndexOf(')'))); } catch { throw Error('denied'); } if (j.status !== 'ok' || !j.table) throw Error('denied');
    out = { typed: true, rows: [j.table.cols.map((c) => String(c?.label ?? '').trim()), ...j.table.rows.map((r) => j.table.cols.map((_, i) => leaf(r.c?.[i]?.v)))] };
  } else if (/^[[{]/.test(s)) { let j; try { j = JSON.parse(s); } catch { throw Error('empty'); } out = { typed: true, rows: jsonRows(j) }; }
  else if (/^<(!doctype|html|\?xml)/i.test(s)) throw Error('html');
  else out = { typed: false, rows: csvRows(s) };
  if (!out.rows.length) throw Error('empty');
  return out;
}
// A cell as a figure: dec, the decimal mark of the text. What does not follow it is no figure: better none than a thousand times less.
export function figure(v, dec) {
  if (typeof v === 'number') return v;
  const s = String(v ?? '').replace(/\u2212/g, '-').replace(/\s*(kg|kgs|ton|tons|t|%)\.?$/i, '').replace(/[\s\u00a0\u202f]/g, ''); if (!s) return NaN;
  const t = dec === ',' ? '\\.' : ',', d = dec === ',' ? ',' : '\\.';
  return new RegExp(`^-?(\\d+|\\d{1,3}(${t}\\d{3})+)(${d}\\d+)?$`).test(s) ? Number(s.replace(new RegExp(t, 'g'), '').replace(dec, '.')) : NaN;
}
export function decimalOf(cells, home) { // the mark the text uses; home: the page's language, when the text does not tell (12.400)
  const s = cells.filter((c) => typeof c === 'string' && /^-?[\d.,\s]+(kg|t|%)?$/i.test(c.trim())).map((c) => c.replace(/[^\d.,]/g, '')).filter((c) => /^\d*[.,]?\d+$|^\d{1,3}([.,]\d{3})+([.,]\d+)?$/.test(c)); // no dates
  for (const x of s) { const c = x.lastIndexOf(','), p = x.lastIndexOf('.'); if (c >= 0 && p >= 0) return c > p ? ',' : '.'; }
  for (const x of s) { if (/,\d{3},|\.\d{3}\./.test(x)) return x.includes(',') ? '.' : ','; const m = /([.,])(\d+)$/.exec(x); if (m && (m[2].length !== 3 || /^0?[.,]/.test(x))) return m[1]; }
  return home;
}
const QTY = /quant|qtd|qty|estoque|saldo|stock|balance|exist|kg|peso|weight|n[ií]vel|level|dispon|amount/i, CAP = /capac/i, NAME = /nome|name|nombre|ingred|produto|product|material|item|silo/i, NOT = /pre[cç]o|price|precio|custo|cost|\bid\b|c[oó]d|data|date|fecha|hora|time|m[ií]n|m[aá]x/i;
export function columnsIn(rows, dec) { // -> { cols: [{ i, head, nums, texts }], name, qty, cap }: the columns, and the ones that look right
  const w = Math.max(0, ...rows.map((r) => r.length)), cols = [];
  for (let i = 0; i < w; i++) {
    const at = rows.map((r) => r[i] ?? ''), num = at.map((c) => !Number.isNaN(figure(c, dec))), nums = num.filter(Boolean).length, texts = at.filter((c, k) => c !== '' && !num[k]).length, first = num.indexOf(true); if (!nums && !texts) continue;
    let head = ''; const numeric = nums >= texts; for (let k = (numeric && first >= 0 ? first : 1) - 1; k >= 0 && !head; k--) if (!num[k]) head = String(at[k]); // the text above the first figure
    cols.push({ i, head, nums, texts, numeric });
  }
  const txt = cols.filter((c) => !c.numeric), num = cols.filter((c) => c.nums), name = txt.find((c) => NAME.test(c.head)) ?? txt.sort((a, b) => b.texts - a.texts || a.i - b.i)[0];
  const rest = num.filter((c) => c !== name && !CAP.test(c.head)), qty = rest.find((c) => QTY.test(c.head) && !NOT.test(c.head)) ?? rest.find((c) => !NOT.test(c.head)) ?? rest[0];
  return { cols: cols.sort((a, b) => a.i - b.i), name, qty, cap: num.find((c) => CAP.test(c.head)) };
}
const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
export const sameLine = (a, b) => norm(a) === norm(b);
// The place of a column chosen before: by its title, so that a column put in between does not change what is read. -1: it is gone.
export function findCol(rows, col) { if (!col.head) return col.i; const top = rows.slice(0, 20); if (top.some((r) => sameLine(r[col.i], col.head))) return col.i; for (const r of top) { const i = r.findIndex((c) => sameLine(c, col.head)); if (i >= 0) return i; } return -1; }
// The lines with a name and a figure; equal names are added up (two silos with the same ingredient). -> [{ name, qty, cap, n }]
export function linesOf(rows, { name, qty, cap }, dec) {
  const out = new Map();
  for (const r of rows) { const n = String(r[name] ?? '').trim().slice(0, 80), q = figure(r[qty], dec), c = cap == null ? NaN : figure(r[cap], dec); if (!n || Number.isNaN(q)) continue; const k = norm(n), o = out.get(k); if (o) { o.qty += q; o.n++; if (c > 0) o.cap = (o.cap ?? 0) + c; } else out.set(k, { name: n, qty: q, cap: c > 0 ? c : null, n: 1 }); }
  return [...out.values()];
}
export const UNITS = { kg: 1, t: 1000, pct: null };
export const inKg = (q, unit, cap) => (unit === 'pct' ? (cap > 0 ? (cap * q) / 100 : null) : q * UNITS[unit]);
// A reading comes in: the linked stocks take the quantities. Returns the stocks whose line was not found.
export function take(d, lines, t = Date.now()) {
  const lost = [];
  for (const b of d.bins) {
    if (!b.live) continue; const l = lines.find((x) => sameLine(x.name, b.live.line)), kg = l && inKg(l.qty, d.feed.unit, b.cap);
    if (kg == null) { lost.push(b); continue; }
    const q = clean(Math.max(0, kg)), was = b.live; b.live = { line: was.line, qty: q, ref: was.t && q <= was.qty * 1.05 ? Math.max(was.ref, q) : q, t }; // more than a scale's trembling: a delivery
    const h = (b.h ??= []), at = h.at(-1); if (at && Math.floor(at[0] / 36e5) === Math.floor(t / 36e5)) h[h.length - 1] = [t, q]; else h.push([t, q]); if (h.length > READS) h.splice(0, h.length - READS);
  }
  if (lost.length < d.bins.filter((b) => b.live).length) d.feed.t = t;
  return lost;
}
export function unlive(d, bin, t = Date.now()) { // back to being kept by hand, from the last reading on
  if (!bin.live) return; const { qty, ref, t: read } = bin.live; delete bin.live; if (read) { add(d, { id: newId(t), t, k: 'count', d: { [bin.id]: qty } }); d.base[bin.id] = { qty: d.base[bin.id]?.qty ?? 0, ref: Math.max(d.base[bin.id]?.ref ?? 0, ref) }; }
}

// ---------- the chart ----------
export function series(d, id) { // [{ t, qty, k, full }], the balance after each entry or reading ('read') of one stock; full: what 100% was then
  const bin = d.bins.find((b) => b.id === id), out = []; balances(d, (e, all) => { if (e.d[id] != null) out.push({ t: e.t, qty: all.get(id).qty, k: e.k, full: bin.cap ?? all.get(id).ref }); });
  for (const [t, qty] of bin?.h ?? []) out.push({ t, qty, k: 'read', full: bin.cap ?? bin.live?.ref ?? qty });
  return out.sort((a, b) => a.t - b.t);
}
const DAY = 864e5;
export function pace(list, now = Date.now(), days = 30) { // kg that leave a day, over the last 30 days; null with less than 3 days of history
  const from = Math.max(now - days * DAY, list[0]?.t ?? now), span = (now - from) / DAY; if (span < 3) return null;
  let gone = 0; for (let i = 1; i < list.length; i++) if (list[i].t > from) gone += Math.max(0, list[i - 1].qty - list[i].qty);
  return gone > 0 ? gone / span : null;
}

// ---------- checks: what is stored, or comes in a file, is not trusted ----------
const fin = (v, a = -MAX_KG, b = MAX_KG) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b, str = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n, okId = (v) => typeof v === 'string' && /^[a-z0-9]{1,20}$/.test(v), okKin = (v) => /^[a-z]{1,12}$/.test(v);
const time = (v) => fin(v, 0, 8.64e15);
export function check(x) { // a clean copy, or null
  if (!isObj(x) || x.v !== 1 || !fin(x.alert, ...ALERT) || !Array.isArray(x.bins) || !Array.isArray(x.log) || x.bins.length > 300 || x.log.length > 1e4) return null;
  const ids = new Set(), d = { ...empty(), alert: x.alert };
  for (const b of x.bins) {
    if (!isObj(b) || !okId(b.id) || ids.has(b.id) || !str(b.name, 80) || !(b.cap == null || fin(b.cap, 1e-6)) || !(b.alert == null || fin(b.alert, ...ALERT)) || !(b.only == null || okKin(b.only))) return null;
    ids.add(b.id); const links = {}, no = {};
    for (const [k, m] of Object.entries(b.links ?? {})) { if (!okKin(k) || !isObj(m) || !Object.entries(m).every(([i, n]) => str(i, 90) && str(n, 200))) return null; links[k] = { ...m }; }
    for (const [k, l] of Object.entries(b.no ?? {})) { if (!okKin(k) || !Array.isArray(l) || !l.every((i) => str(i, 90))) return null; no[k] = [...l]; }
    const o = { id: b.id, name: b.name, cap: b.cap ?? null, alert: b.alert ?? null, only: b.only ?? null, links, no }; if (str(b.pk, 30)) o.pk = b.pk;
    if (b.live) { const l = b.live; if (!str(l.line, 80) || !fin(l.qty) || !fin(l.ref) || !(l.t == null || time(l.t))) return null; o.live = { line: l.line, qty: l.qty, ref: l.ref, t: l.t ?? null }; }
    if (b.h) { if (!Array.isArray(b.h) || b.h.length > READS || !b.h.every((q) => Array.isArray(q) && q.length === 2 && time(q[0]) && fin(q[1]))) return null; o.h = b.h.map((q) => [...q]); }
    d.bins.push(o);
  }
  const kgs = (m) => isObj(m) && Object.entries(m).every(([k, v]) => okId(k) && fin(v)), own = (m) => Object.fromEntries(Object.entries(m).filter(([k]) => ids.has(k)));
  for (const [k, b] of Object.entries(x.base ?? {})) { if (!isObj(b) || !fin(b.qty) || !fin(b.ref)) return null; if (ids.has(k)) d.base[k] = { qty: b.qty, ref: b.ref }; }
  const seen = new Set();
  for (const e of x.log) { if (!isObj(e) || !okId(e.id) || seen.has(e.id) || !time(e.t) || !['in', 'mix', 'count'].includes(e.k) || !kgs(e.d) || (e.v && !kgs(e.v))) return null; seen.add(e.id); const o = { id: e.id, t: e.t, k: e.k, d: own(e.d) }; if (e.v) o.v = own(e.v); if (okKin(e.sp ?? '')) o.sp = e.sp; if (str(e.what, 300)) o.what = e.what; if (fin(e.kg)) o.kg = e.kg; d.log.push(o); }
  const f = x.feed; if (f) { const col = (c) => isObj(c) && Number.isInteger(c.i) && c.i >= 0 && c.i < 60 && typeof c.head === 'string' && c.head.length <= 200; if (!str(f.url, 2000) || !address(f.url) || !(f.unit in UNITS) || !['.', ','].includes(f.dec) || !col(f.name) || !col(f.qty)) return null; d.feed = { url: f.url, unit: f.unit, dec: f.dec, name: { i: f.name.i, head: f.name.head }, qty: { i: f.qty.i, head: f.qty.head }, t: time(f.t) ? f.t : null }; }
  if (!d.feed) for (const b of d.bins) unlive(d, b);
  return d;
}
