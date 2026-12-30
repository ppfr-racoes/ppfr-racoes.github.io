// A price list from outside (a spreadsheet, or text pasted from anywhere): which column has the names, which has the prices, and which
// ingredient of the page each line is. No page here: tests/test_lista.mjs runs it in Node.
const NEUTRAL = new Set('de do da dos das del la el los las e y and of the em en in com con with para for a o as os grao graos grain grano moido moida ground molido molida comum comun nacional kg ton tonelada t saca sc saco fob cif preco price precio'.split(' '));
const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export function words(s) { // { w: the words that count, n: the figures, such as the 45 of a 45% soybean meal }
  const all = fold(s).replace(/(\d)[.,](\d)/g, '$1.$2').split(/[^a-z0-9.]+/).map((x) => x.replace(/^\.+|\.+$/g, '')).filter(Boolean);
  return { w: [...new Set(all.filter((x) => !/^\d/.test(x) && !NEUTRAL.has(x)))], n: all.filter((x) => /^\d+(\.\d+)?$/.test(x)).map(Number) };
}
const same = (a, b) => { if (a === b) return true; const n = Math.min(a.length, b.length); return n >= 4 && Math.abs(a.length - b.length) <= 2 && a.slice(0, Math.max(4, n - 1)) === b.slice(0, Math.max(4, n - 1)); }; // soja, sojas; fosfato, fosfatos
export function likeness(a, b) { // 0 to 1
  if (!a.w.length || !b.w.length) return 0;
  const hit = a.w.filter((x) => b.w.some((y) => same(x, y))).length, v = (2 * hit) / (a.w.length + b.w.length);
  if (!a.n.length || !b.n.length) return v * (a.n.length || b.n.length ? 0.98 : 1);
  return a.n.some((x) => b.n.some((y) => Math.abs(x - y) < 0.6)) ? v : v * 0.8; // both with figures, and none in common: another product, perhaps
}
// lines: the names in the list; wanted: [{ i, names: [the ingredient's name in each language] }]. -> [{ i, line, score, sure }], one for each ingredient found.
export function match(lines, wanted) {
  const L = lines.map(words), out = [], pairs = [];
  for (const { i, names } of wanted) { const N = names.map(words); L.forEach((x, line) => { const score = Math.max(...N.map((n) => likeness(x, n))); if (score >= 0.5) pairs.push({ i, line, score }); }); }
  pairs.sort((a, b) => b.score - a.score || a.line - b.line);
  for (const p of pairs) if (!out.some((q) => q.i === p.i || q.line === p.line)) out.push({ ...p, sure: p.score >= 0.65 && !pairs.some((q) => q !== p && (q.i === p.i) !== (q.line === p.line) && q.score > p.score - 0.03 && !out.some((o) => o.i === q.i || o.line === q.line)) });
  return out;
}
const HINT = /pre[cç]o|price|precio|custo|cost|valor|r\$|\$|€/i;
// rows: the lines of a sheet; number: text -> number or NaN. -> { name, price, columns: [{ i, text }], head }, the columns by their place.
export function columnsOf(rows, wanted, number) {
  const w = Math.max(0, ...rows.map((r) => r.length)), N = wanted.flatMap((x) => x.names.map(words)), cols = [];
  for (let i = 0; i < w; i++) {
    const vals = rows.map((r) => r[i]), nums = vals.filter((v) => !Number.isNaN(number(v))).length, texts = vals.filter((v) => typeof v === 'string' && v.trim() && Number.isNaN(number(v)));
    if (!nums && !texts.length) continue;
    const first = rows.findIndex((r) => !Number.isNaN(number(r[i]))); let head = '';
    if (nums) for (let k = first - 1; k >= 0 && !head; k--) if (typeof rows[k][i] === 'string') head = rows[k][i].trim();
    cols.push({ i, nums, head: nums ? head : '', text: head || String(texts[0] ?? ''), like: texts.reduce((t, v) => { const q = words(v); return t + Math.max(0, ...N.map((n) => { const s = likeness(q, n); return s >= 0.5 ? s : 0; })); }, 0) });
  }
  const name = cols.reduce((a, b) => (b.like > (a?.like ?? 0) ? b : a), null), num = cols.filter((c) => c !== name && c.nums), hinted = num.filter((c) => HINT.test(c.head));
  const price = hinted.find((c) => /kg/i.test(c.head)) ?? hinted[0] ?? num[0] ?? null;
  return { name: name?.i ?? null, price: price?.i ?? null, columns: cols.map(({ i, text, nums }) => ({ i, text, nums })), head: price?.head ?? '' };
}
// What the price is for: 'kg', 't' or 'saca' (60 kg). From the column's title, else from how the prices compare with those of the page.
export function unitOf(head, ratios) {
  const h = fold(head); if (/\bkg\b/.test(h) && !/60/.test(h)) return 'kg'; if (/\bton|tonel|\/t\b|\bt\b/.test(h)) return 't'; if (/saca|\bsc\b|60 ?kg|\bbag\b|saco/.test(h)) return 'saca';
  const r = ratios.filter((x) => x > 0).sort((a, b) => a - b), m = r[Math.floor(r.length / 2)] ?? 1;
  return m > 250 ? 't' : m > 15 ? 'saca' : 'kg';
}
export const KG = { kg: 1, t: 1000, saca: 60 };
