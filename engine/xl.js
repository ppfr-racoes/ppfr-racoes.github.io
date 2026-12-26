// Minimal Excel formula evaluator: runs the workbook's own formulas (IF, AND, SUM, OFFSET, MATCH, arithmetic, &, comparisons).
// ponytail: only the functions this workbook uses; an unknown function throws so it can never fail silently.

const ERR = (e) => ({ err: e });
const isErr = (v) => v && typeof v === 'object' && 'err' in v;

const colNum = (s) => [...s].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0);
const COLS = [];
const colStr = (n) => COLS[n] ??= colName(n);
const colName = (n) => { let s = ''; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = (n - 1 - m) / 26; } return s; };
const addr = (r, c) => colStr(c) + r;
function parseAddr(a) { const m = /^\$?([A-Z]+)\$?(\d+)$/.exec(a); return m && { r: +m[2], c: colNum(m[1]) }; }

// ---------- tokenizer ----------
function tokenize(src) {
  const t = []; let i = 0;
  const re = {
    ws: /^\s+/, num: /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/, str: /^"((?:[^"]|"")*)"/,
    ref: /^(?:('(?:[^']|'')+'|[A-Za-zÀ-ú_][\wÀ-ú.]*)!)?(\$?[A-Z]{1,3}\$?\d+(?::\$?[A-Z]{1,3}\$?\d+)?)(?![\w(])/,
    sheetName: /^('(?:[^']|'')+'|[A-Za-zÀ-ú_][\wÀ-ú.]*)!([A-Za-z_][\w.]*)/,
    ident: /^[A-Za-z_][\w.]*/, op: /^(<>|<=|>=|[-+*/^&=<>%(),:])/,
  };
  while (i < src.length) {
    const s = src.slice(i); let m;
    if ((m = re.ws.exec(s))) { i += m[0].length; continue; }
    if ((m = re.str.exec(s))) { t.push({ k: 'str', v: m[1].replace(/""/g, '"') }); i += m[0].length; continue; }
    if ((m = re.num.exec(s))) { t.push({ k: 'num', v: parseFloat(m[0]) }); i += m[0].length; continue; }
    if ((m = re.ref.exec(s))) {
      let sheet = m[1] || null; if (sheet && sheet[0] === "'") sheet = sheet.slice(1, -1).replace(/''/g, "'");
      t.push({ k: 'ref', sheet, v: m[2] }); i += m[0].length; continue;
    }
    if ((m = re.sheetName.exec(s))) { // 'Sheet'!Name: a sheet-scoped defined name
      const sheet = m[1][0] === "'" ? m[1].slice(1, -1).replace(/''/g, "'") : m[1];
      t.push({ k: 'name', sheet, v: m[2] }); i += m[0].length; continue;
    }
    if ((m = re.ident.exec(s))) {
      const after = s.slice(m[0].length);
      if (/^\s*\(/.test(after)) t.push({ k: 'fn', v: m[0].toUpperCase() });
      else if (/^(TRUE|FALSE)$/i.test(m[0])) t.push({ k: 'bool', v: m[0].toUpperCase() === 'TRUE' });
      else t.push({ k: 'name', v: m[0] });
      i += m[0].length; continue;
    }
    if ((m = re.op.exec(s))) { t.push({ k: 'op', v: m[0] }); i += m[0].length; continue; }
    throw new Error('Cannot tokenize: ' + s.slice(0, 30));
  }
  return t;
}

// ---------- Pratt parser (Excel precedence: unary- > % > ^ > */ > +- > & > comparison) ----------
const CMP = new Set(['=', '<>', '<', '>', '<=', '>=']);
const BIN = { '=': 1, '<>': 1, '<': 1, '>': 1, '<=': 1, '>=': 1, '&': 2, '+': 3, '-': 3, '*': 4, '/': 4, '^': 5 };
function parse(tokens) {
  let p = 0;
  const peek = () => tokens[p], next = () => tokens[p++];
  function primary() {
    const tk = next();
    if (!tk) throw new Error('Unexpected end');
    if (tk.k === 'num' || tk.k === 'str' || tk.k === 'bool') return { t: 'lit', v: tk.v };
    if (tk.k === 'ref') return { t: 'ref', sheet: tk.sheet, a: tk.v };
    if (tk.k === 'name') return { t: 'name', n: tk.v, sheet: tk.sheet };
    if (tk.k === 'fn') {
      next(); const args = [];
      if (!(peek().k === 'op' && peek().v === ')')) {
        for (;;) {
          if (peek().k === 'op' && (peek().v === ',' || peek().v === ')')) args.push({ t: 'missing' });
          else args.push(expr(0));
          if (peek().k === 'op' && peek().v === ',') { next(); continue; }
          break;
        }
      }
      if (next().v !== ')') throw new Error('Expected )');
      return { t: 'fn', f: tk.v, args };
    }
    if (tk.k === 'op' && tk.v === '(') { const e = expr(0); if (next().v !== ')') throw new Error('Expected )'); return e; }
    if (tk.k === 'op' && (tk.v === '-' || tk.v === '+')) { const e = unary(); return tk.v === '-' ? { t: 'neg', e } : e; }
    throw new Error('Unexpected token ' + JSON.stringify(tk));
  }
  function unary() { let e = primary(); while (peek() && peek().k === 'op' && peek().v === '%') { next(); e = { t: 'pct', e }; } return e; }
  function expr(minPrec) {
    let left = unary();
    for (;;) {
      const tk = peek();
      if (!tk || tk.k !== 'op' || !(tk.v in BIN)) break;
      const prec = BIN[tk.v]; if (prec < minPrec) break;
      next();
      const right = expr(prec + 1); // all Excel binary operators are left-associative, ^ included
      left = { t: 'bin', op: tk.v, l: left, r: right };
    }
    return left;
  }
  const e = expr(0);
  if (p !== tokens.length) throw new Error('Trailing tokens');
  return e;
}

// ---------- coercions ----------
function toNum(v) {
  if (isErr(v)) return v;
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'number') return v;
  const n = Number(String(v).trim()); return String(v).trim() !== '' && !isNaN(n) ? n : ERR('#VALUE!');
}
function toBool(v) { if (isErr(v)) return v; if (typeof v === 'string') { if (/^true$/i.test(v)) return true; if (/^false$/i.test(v)) return false; return ERR('#VALUE!'); } return !!toNum(v); }
function toStr(v) {
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (typeof v === 'number') return String(+v.toPrecision(15));
  return String(v);
}
function cmp(a, b) { // Excel ordering: numbers < text < booleans; empty acts as 0 or ""
  if (a === null) a = typeof b === 'string' ? '' : typeof b === 'boolean' ? false : 0;
  if (b === null) b = typeof a === 'string' ? '' : typeof a === 'boolean' ? false : 0;
  const rank = (x) => (typeof x === 'number' ? 0 : typeof x === 'string' ? 1 : 2);
  if (rank(a) !== rank(b)) return rank(a) - rank(b);
  if (typeof a === 'string') { a = a.toLowerCase(); b = b.toLowerCase(); }
  return a < b ? -1 : a > b ? 1 : 0;
}

// ---------- workbook ----------
// Parsed formulas and references depend only on their text, so every copy of the workbook shares them.
const AST = new Map(), REFS = new Map();
export class Book {
  constructor(json) {
    this.sheets = json.sheets; this.names = json.names;
    this.inputs = {}; this.cache = new Map(); this.stack = new Set();
    this.lists = new Map(); // see list()
    this.readers = new Map(); this.cur = null; // cell -> the cells whose cached value read it
  }
  // Like Excel: a new value drops the cached values that (directly or not) read this cell, and only those.
  // Writing or deleting this.inputs directly instead needs clear() afterwards.
  set(sheet, a, v) { const k = sheet + '!' + a; if (k in this.inputs && Object.is(this.inputs[k], v)) return; this.inputs[k] = v; this.drop(k); }
  drop(k) {
    const todo = [k];
    while (todo.length) {
      const x = todo.pop(), rs = this.readers.get(x);
      this.cache.delete(x); if (x.charCodeAt(0) === 35) this.lists.delete(x);
      if (rs) { this.readers.delete(x); for (const y of rs) todo.push(y); }
    }
  }
  unset(sheet, a) { const k = sheet + '!' + a; if (k in this.inputs) { delete this.inputs[k]; this.drop(k); } }
  // Takes exactly these inputs, keeping every worked-out cell that they do not change.
  adopt(inputs) {
    for (const k in this.inputs) if (!(k in inputs)) { delete this.inputs[k]; this.drop(k); }
    for (const k in inputs) if (!(k in this.inputs) || !Object.is(this.inputs[k], inputs[k])) { this.inputs[k] = inputs[k]; this.drop(k); }
  }
  clear() { this.cache.clear(); this.lists.clear(); this.readers.clear(); }
  // What `make` reads from the workbook, kept until one of the cells it read changes, like a cell of its own named #key. Not to be written to.
  list(key, make) {
    let v = this.lists.get(key); if (v) return v;
    const cur = this.cur; this.cur = key;
    try { v = make(); } finally { this.cur = cur; }
    this.lists.set(key, v); return v;
  }
  reset() { this.inputs = {}; this.clear(); }
  raw(sheet, a) { const k = sheet + '!' + a; if (k in this.inputs) return [this.inputs[k]]; return this.sheets[sheet]?.[a]; }
  get(sheet, a) {
    if (a.includes('$')) a = a.replace(/\$/g, '');
    return this.at(sheet, a, sheet + '!' + a);
  }
  at(sheet, a, k) { // k: the cell's key, sheet!address. References keep theirs (see cellsOf), as putting it together costs more than the look-up
    const reader = this.cur;
    if (reader !== null) { const rs = this.readers.get(k); if (rs) rs.add(reader); else this.readers.set(k, new Set([reader])); }
    const hit = this.cache.get(k);
    if (hit !== undefined) return hit;
    const cell = this.raw(sheet, a);
    let v = null;
    if (cell) {
      const f = cell[0];
      if (typeof f === 'string' && f.startsWith('=') && f.length > 1) { // a lone '=' is text (frango Ingredientes row 561)
        if (this.stack.has(k)) throw new Error('Circular reference at ' + k);
        this.stack.add(k); this.cur = k;
        try {
          v = this.evalAst(this.compile(f), sheet);
          if (v && v.range) v = this.first(v); // a single-cell reference result
        } finally { this.stack.delete(k); this.cur = reader; }
      } else v = f ?? null;
    }
    this.cache.set(k, v);
    return v;
  }
  compile(f) { let a = AST.get(f); if (!a) { a = parse(tokenize(f.slice(1))); AST.set(f, a); } return a; }
  resolveName(n, sheet) {
    const d = this.names[n]; if (!d) return ERR('#NAME?');
    const target = d[sheet] ?? d['']; if (target === undefined) return ERR('#NAME?');
    const tk = tokenize(target)[0];
    return this.rangeOf(tk.sheet || sheet, tk.v);
  }
  rangeOf(sheet, a) {
    const k = sheet + '!' + a; let v = REFS.get(k);
    if (!v) {
      const [x, y] = a.split(':'), p = parseAddr(x), q = y ? parseAddr(y) : p;
      v = { range: true, sheet, r1: Math.min(p.r, q.r), c1: Math.min(p.c, q.c), r2: Math.max(p.r, q.r), c2: Math.max(p.c, q.c), cells: null };
      REFS.set(k, v);
    }
    return v;
  }
  cellsOf(v) { // a range's addresses and keys: [a, k, a, k...], row by row
    if (v.cells) return v.cells;
    const out = []; for (let r = v.r1; r <= v.r2; r++) for (let c = v.c1; c <= v.c2; c++) { const a = addr(r, c); out.push(a, v.sheet + '!' + a); }
    return (v.cells = out);
  }
  first(v) { const c = v.cells; if (c) return this.at(v.sheet, c[0], c[1]); return v.r1 === v.r2 && v.c1 === v.c2 ? this.first((this.cellsOf(v), v)) : this.get(v.sheet, addr(v.r1, v.c1)); }
  values(v) { // flatten a range into its cell values
    if (!(v && v.range)) return [v];
    const c = this.cellsOf(v), out = new Array(c.length >> 1); for (let i = 0; i < out.length; i++) out[i] = this.at(v.sheet, c[2 * i], c[2 * i + 1]);
    return out;
  }
  scalar(v) { if (v && v.range) return v.r1 === v.r2 && v.c1 === v.c2 ? this.first(v) : ERR('#VALUE!'); return v; }
  evalAst(n, sheet) {
    const ev = (x) => this.scalar(this.evalAst(x, sheet));
    switch (n.t) {
      case 'lit': return n.v;
      case 'missing': return null;
      case 'ref': { const s = n.sheet || sheet; if (n.on !== s) { n.on = s; n.at = this.rangeOf(s, n.a); } return n.at; } // the same formula text can stand in two sheets
      case 'name': return this.resolveName(n.n, n.sheet || sheet);
      case 'neg': { const v = toNum(ev(n.e)); return isErr(v) ? v : -v; }
      case 'pct': { const v = toNum(ev(n.e)); return isErr(v) ? v : v / 100; }
      case 'bin': {
        const l = ev(n.l), r = ev(n.r);
        if (isErr(l)) return l; if (isErr(r)) return r;
        if (n.op === '&') return toStr(l) + toStr(r);
        if (CMP.has(n.op)) {
          const c = cmp(l, r);
          switch (n.op) { case '=': return c === 0; case '<>': return c !== 0; case '<': return c < 0; case '>': return c > 0; case '<=': return c <= 0; default: return c >= 0; }
        }
        const a = toNum(l), b = toNum(r); if (isErr(a)) return a; if (isErr(b)) return b;
        switch (n.op) {
          case '+': return a + b; case '-': return a - b; case '*': return a * b;
          case '/': return b === 0 ? ERR('#DIV/0!') : a / b;
          case '^': { const v = Math.pow(a, b); return isNaN(v) ? ERR('#NUM!') : v; }
        }
        break;
      }
      case 'fn': return this.fn(n, sheet, ev);
    }
    throw new Error('Bad node ' + n.t);
  }
  fn(n, sheet, ev) {
    const A = n.args;
    switch (n.f) {
      case 'IFERROR': { const v = ev(A[0]); return isErr(v) ? ev(A[1]) : v; }
      case 'IF': {
        const c = toBool(ev(A[0])); if (isErr(c)) return c;
        if (c) return A[1] && A[1].t !== 'missing' ? ev(A[1]) : (A[1] ? 0 : true);
        return A.length > 2 ? (A[2].t === 'missing' ? 0 : ev(A[2])) : false;
      }
      case 'AND': {
        let all = true;
        for (const a of A) for (const v of this.values(this.evalAst(a, sheet))) {
          if (isErr(v)) return v; if (v === null || typeof v === 'string') continue;
          if (!toBool(v)) all = false;
        }
        return all;
      }
      case 'SUM': {
        let s = 0;
        for (const a of A) {
          const r = this.evalAst(a, sheet);
          if (r && r.range) { for (const v of this.values(r)) { if (isErr(v)) return v; if (typeof v === 'number') s += v; } }
          else { const v = toNum(this.scalar(r)); if (isErr(v)) return v; s += v; }
        }
        return s;
      }
      case 'SUMPRODUCT': {
        const cols = A.map((a) => this.values(this.evalAst(a, sheet)));
        let s = 0;
        for (let i = 0; i < cols[0].length; i++) {
          let p = 1;
          for (const c of cols) { if (isErr(c[i])) return c[i]; p *= typeof c[i] === 'number' ? c[i] : 0; }
          s += p;
        }
        return s;
      }
      case 'MAX': { let m = -Infinity; for (const a of A) { const v = toNum(ev(a)); if (isErr(v)) return v; m = Math.max(m, v); } return m; } // single values only, as tools/zscore.mjs writes it
      case 'EXP': { const v = toNum(ev(A[0])); return isErr(v) ? v : Math.exp(v); }
      case 'NORM.S.INV': case '_XLFN.NORM.S.INV': {
        const p = toNum(ev(A[0])); if (isErr(p)) return p;
        return p <= 0 || p >= 1 ? ERR('#NUM!') : normsinv(p);
      }
      case 'OFFSET': {
        const base = this.evalAst(A[0], sheet); const dr = toNum(ev(A[1])), dc = A[2] ? toNum(ev(A[2])) : 0;
        if (isErr(dr)) return dr; if (isErr(dc)) return dc;
        const h = A[3] ? toNum(ev(A[3])) : base.r2 - base.r1 + 1, w = A[4] ? toNum(ev(A[4])) : base.c2 - base.c1 + 1;
        if (isErr(h)) return h; if (isErr(w)) return w;
        const r1 = base.r1 + dr, c1 = base.c1 + dc;
        return { range: true, sheet: base.sheet, r1, c1, r2: r1 + h - 1, c2: c1 + w - 1, cells: null };
      }
      case 'MATCH': { // exact match (match_type 0) is the only form the workbooks use
        const want = ev(A[0]); if (isErr(want)) return want;
        if (A[2] && toNum(ev(A[2])) !== 0) throw new Error('MATCH: only match_type 0');
        const k = this.values(this.evalAst(A[1], sheet)).findIndex((v) => (typeof want === 'string' ? String(v ?? '').toLowerCase() === want.toLowerCase() : v === want));
        return k < 0 ? ERR('#N/A') : k + 1;
      }
    }
    throw new Error('Unsupported function ' + n.f);
  }
}
// Inverse standard normal: Wichura's algorithm AS241 (PPND16), about 1e-16 relative accuracy.
export function normsinv(p) {
  const q = p - 0.5, poly = (c, x) => c.reduceRight((a, k) => a * x + k, 0);
  if (Math.abs(q) <= 0.425) {
    const r = 0.180625 - q * q;
    return q * poly([3.387132872796366608, 133.14166789178437745, 1971.5909503065514427, 13731.693765509461125, 45921.953931549871457, 67265.770927008700853, 33430.575583588128105, 2509.0809287301226727], r)
      / poly([1, 42.313330701600911252, 687.1870074920579083, 5394.1960214247511077, 21213.794301586595867, 39307.89580009271061, 28729.085735721942674, 5226.495278852545925], r);
  }
  let r = Math.sqrt(-Math.log(q < 0 ? p : 1 - p)), x;
  if (r <= 5) {
    r -= 1.6;
    x = poly([1.42343711074968357734, 4.6303378461565452959, 5.7694972214606914055, 3.64784832476320460504, 1.27045825245236838258, 0.24178072517745061177, 0.0227238449892691845833, 7.7454501427834140764e-4], r)
      / poly([1, 2.05319162663775882187, 1.6763848301838038494, 0.68976733498510000455, 0.14810397642748007459, 0.0151986665636164571966, 5.475938084995344946e-4, 1.05075007164441684324e-9], r);
  } else {
    r -= 5;
    x = poly([6.6579046435011037772, 5.4637849111641143699, 1.7848265399172913358, 0.29656057182850489123, 0.026532189526576123093, 0.0012426609473880784386, 2.71155556874348757815e-5, 2.01033439929228813265e-7], r)
      / poly([1, 0.59983220655588793769, 0.13692988092273580531, 0.0148753612908506148525, 7.868691311456132591e-4, 1.8463183175100546818e-5, 1.4215117583164458887e-7, 2.04426310338993978564e-15], r);
  }
  return q < 0 ? -x : x;
}
export { addr, parseAddr, colNum, colStr, isErr };
