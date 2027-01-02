// Response curves: what an ingredient supplies follows an equation in its own dose (the law of diminishing returns), as the workbooks do with
// the phytase (suínos!E11:M11, Fitase!B4:J4): there, each nutrient of the product is a polynomial in the FTU per kg of feed, which the person may change.
// Here any ingredient may have them, one equation for each nutrient, typed by the person. This file reads the equations; engine/ppfr.js solves with them.

// ---------- the equations ----------
// As typed or pasted from a chart in Excel: "y = 0,000432x2 - 1,1x + 1092", "0.18*(1-exp(-0.0022*x))", "A*x/(K+x)" with numbers for A and K. The decimal mark may be
// a comma or a point, the product sign may be left out, and the arguments of min and max go with a semicolon. Returns { f, text } or throws.
const FN = { exp: Math.exp, ln: Math.log, log: Math.log10, log10: Math.log10, sqrt: Math.sqrt, raiz: Math.sqrt, abs: Math.abs, min: Math.min, max: Math.max };
const SUP = { '⁰': 0, '¹': 1, '²': 2, '³': 3, '⁴': 4, '⁵': 5, '⁶': 6 };
export function equation(src) {
  const s = String(src).normalize('NFC').replace(/[−–—]/g, '-').replace(/[×·∙]/g, '*').replace(/\*\*/g, '^').replace(/í/g, 'i').replace(/^\s*(y|f\s*\(\s*x\s*\))?\s*=\s*/i, ''), T = [];
  if (!s.trim() || s.length > 300) throw new Error('empty');
  for (let i = 0; i < s.length;) {
    const r = s.slice(i), m = /^\s+/.exec(r) ?? /^(?:\d+(?:[.,]\d+)?|[.,]\d+)(?:[eE][+-]?\d+(?![.,\d]))?/.exec(r) ?? /^[xX](?=\d)/.exec(r) ?? /^[a-zA-Z]+\d*(?=\s*\()/.exec(r) ?? /^[a-zA-Z]/.exec(r) ?? /^[-+*/^();⁰¹²³⁴⁵⁶]/.exec(r);
    if (!m) throw new Error('sign ' + r[0]);
    const t = m[0]; i += t.length; if (!t.trim()) continue;
    const power = (n) => { T.push({ o: '^' }, { v: n }); };
    if (/^[\d.,]/.test(t)) T.push({ v: parseFloat(t.replace(',', '.')) });
    else if (t in SUP) power(SUP[t]);
    else if (/^[a-z]/i.test(t)) {
      const w = t.toLowerCase();
      if (w === 'x') { T.push({ x: 1 }); const d = /^[1-9](?![\d.,])/.exec(s.slice(i)); if (d) { power(+d[0]); i++; } else if (/^\d/.test(s.slice(i))) throw new Error('x' + s[i]); } // x2, as Excel copies x²
      else if (w === 'e') T.push({ v: Math.E, s: 'e' });
      else if (w in FN) T.push({ fn: w });
      else if (/^x\d*$/.test(w)) { T.push({ x: 1 }); if (w[1]) power(+w.slice(1)); } // x2(…)
      else throw new Error(t);
    } else T.push({ o: t });
  }
  let p = 0; const at = (o) => T[p]?.o === o, take = (o) => { if (!at(o)) throw new Error(o); p++; };
  const atom = () => {
    const t = T[p++]; if (!t) throw new Error('end');
    if (t.v !== undefined) return { c: () => t.v, s: t.s ?? String(t.v) };
    if (t.x) return { c: (x) => x, s: 'x' };
    if (t.fn) {
      take('('); const a = [sum()]; while (at(';')) { p++; a.push(sum()); } take(')');
      if (a.length > 1 !== /^m(in|ax)$/.test(t.fn)) throw new Error(t.fn);
      return { c: (x) => FN[t.fn](...a.map((g) => g.c(x))), s: `${t.fn}(${a.map((g) => g.s).join('; ')})` };
    }
    if (t.o === '(') { const a = sum(); take(')'); return { c: a.c, s: `(${a.s})` }; }
    throw new Error(t.o);
  };
  const pow = () => { const a = atom(); if (!at('^')) return a; p++; const b = sign(pow); return { c: (x) => a.c(x) ** b.c(x), s: `${a.s}^${b.s}` }; };
  const sign = (next) => { if (at('-')) { p++; const a = sign(next); return { c: (x) => -a.c(x), s: `-${a.s}` }; } if (at('+')) { p++; return sign(next); } return next(); }; // -x^2 is -(x^2)
  const product = () => {
    let a = sign(pow);
    for (;;) {
      const o = at('*') || at('/') ? T[p++].o : T[p] && (T[p].s || T[p].x || T[p].fn || T[p].o === '(') ? '*' : null; if (!o) return a; // "2x", "3(1-x)"; never before a number: "1,2,3" is a slip
      const l = a, r = sign(pow); a = { c: o === '*' ? (x) => l.c(x) * r.c(x) : (x) => l.c(x) / r.c(x), s: `${l.s}${o}${r.s}` };
    }
  };
  const sum = () => { let a = product(); while (at('+') || at('-')) { const o = T[p++].o, l = a, r = product(); a = { c: o === '+' ? (x) => l.c(x) + r.c(x) : (x) => l.c(x) - r.c(x), s: `${l.s} ${o} ${r.s}` }; } return a; };
  const e = sum(); if (p < T.length) throw new Error(JSON.stringify(T[p]));
  return { f: e.c, text: e.s };
}

// ---------- the dose ----------
// u: how the dose x is written: 'pct' % of the feed, 'gkg' g/kg, 'gt' g per tonne (mg/kg), 'act' units of activity per kg of feed (act = units per g of product),
// 'day' g per animal per day. x = (share of the feed, or amount per day) times this; w: kg in one unit of the workbook's amounts.
export const perShare = ({ u, act }, w = 1) => ({ pct: 100, gkg: 1000, gt: 1e6, act: 1000 * act, day: 1000 * w }[u]);
// The content of the product at the share (or amount) q, from a curve { u, act, min, max } and one equation { f, r }. r: the equation gives what the feed receives
// (content times share), not the content of the product. The equation holds from min to max: below, the content stays that of the smallest dose;
// above, nothing more is supplied. So no figure is ever taken from outside the range in which the equation is known.
// With a dose per day, what the animal receives is the content per kg times the kg of product.
export function contentOf(curve, { f, r }, w = 1) {
  const k = perShare(curve, w), a = curve.min / k, b = curve.max / k, part = curve.u === 'day' ? w : 1, at = (q) => (r ? f(q * k) / (q * part) : f(q * k));
  const low = at(a), top = at(b);
  return (q) => (q <= a ? low : q >= b ? (top * b) / q : at(q));
}
export const DOSES = ['pct', 'gkg', 'gt', 'act', 'day'];
// What is wrong with a curve, or null. Those in STOPS are not accepted; the others (the content goes up with the dose, or the supply goes down) are only pointed out.
export const STOPS = new Set(['range', 'value', 'negative']);
export function faultOf(curve, { f, r }) {
  const { min, max } = curve, n = 40; if (!(min > 0) || !(max > min)) return 'range';
  const c = [], s = []; for (let i = 0; i <= n; i++) { const x = min + ((max - min) * i) / n, v = f(x); if (!Number.isFinite(v)) return 'value'; c.push(r ? v / x : v); s.push(r ? v : v * x); }
  const big = Math.max(...s.map(Math.abs), 1e-300);
  return c.some((v) => v < 0) ? 'negative' : (c.some((v, i) => i && v > c[i - 1] * (1 + 1e-9)) ? 'rises' : s.some((v, i) => i && v < s[i - 1] - 1e-9 * big) ? 'falls' : null);
}

// The curves of a saved state, a link or a file, without anything that could not have been typed: [{ index, u, un, act, min, max, off, eq }].
// has(index): the ingredient exists; cols: the library columns that may follow a curve.
export function okCurves(list, has, cols) {
  const num = (v) => typeof v === 'number' && Number.isFinite(v) && v > 0, out = [];
  for (const c of Array.isArray(list) ? list.slice(0, 40) : []) {
    if (!c || !has(c.index) || !DOSES.includes(c.u) || (c.u === 'act' && !num(c.act)) || !num(c.min) || !num(c.max) || !c.eq || typeof c.eq !== 'object') continue;
    const d = { index: c.index, ...(/^[a-z]{3}-[a-z]{1,9}$/.test(c.mk) ? { mk: c.mk } : {}), u: c.u, ...(c.u === 'act' ? { act: c.act, un: String(c.un ?? 'FTU').slice(0, 8) } : {}), min: c.min, max: c.max, ...(c.off ? { off: true } : {}), eq: {} };
    if (c.u !== 'day' && c.max > perShare(d) * (1 + 1e-9)) continue;
    for (const [col, e] of Object.entries(c.eq)) try { const t = equation(e.t); if (cols.includes(col) && !STOPS.has(faultOf(d, { f: t.f, r: e.r }))) d.eq[col] = { t: t.text, ...(e.r ? { r: 1 } : {}) }; } catch {}
    if (Object.keys(d.eq).length) out.push(d);
  }
  return out;
}

// ---------- an equation from the supplier's table ----------
// Least squares through the points [dose, value]: 'quad' a + b·x + c·x² (a line with two points), as the trend line of Excel's chart; 'exp' A·(1 - e^(-k·x)). { text, r2 } or null.
export function fit(points, form) {
  const P = points.filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y)), xs = new Set(P.map(([x]) => x)), top = Math.max(...P.map(([x]) => Math.abs(x))), num = (v) => String(+v.toPrecision(10));
  if (xs.size < 2) return null;
  const r2 = (f) => { const m = P.reduce((t, [, y]) => t + y, 0) / P.length, all = P.reduce((t, [, y]) => t + (y - m) ** 2, 0); return all ? 1 - P.reduce((t, [x, y]) => t + (y - f(x)) ** 2, 0) / all : 1; };
  if (form === 'exp') {
    if (P.some(([x]) => x < 0)) return null;
    const A = (k) => { let a = 0, b = 0; for (const [x, y] of P) { const g = -Math.expm1(-k * x); a += g * y; b += g * g; } return b ? a / b : 0; }, sse = (l) => { const k = Math.exp(l), a = A(k); return P.reduce((t, [x, y]) => t + (y + a * Math.expm1(-k * x)) ** 2, 0); };
    const lo = Math.log(1e-3 / top), hi = Math.log(50 / Math.min(...P.map(([x]) => x).filter((x) => x > 0))); let best = lo; for (let i = 0; i <= 200; i++) { const l = lo + ((hi - lo) * i) / 200; if (sse(l) < sse(best)) best = l; }
    let a = best - (hi - lo) / 200, b = best + (hi - lo) / 200; for (let i = 0; i < 80; i++) { const c = a + (b - a) * 0.381966, d = a + (b - a) * 0.618034; if (sse(c) < sse(d)) b = d; else a = c; }
    const k = Math.exp((a + b) / 2), v = A(k); return { text: `${num(v)}*(1-exp(-${num(k)}*x))`, r2: r2((x) => -v * Math.expm1(-k * x)) };
  }
  const n = Math.min(3, xs.size), M = Array.from({ length: n }, (_, i) => [...Array.from({ length: n }, (_, j) => P.reduce((t, [x]) => t + (x / top) ** (i + j), 0)), P.reduce((t, [x, y]) => t + y * (x / top) ** i, 0)]);
  for (let i = 0; i < n; i++) { let q = i; for (let j = i; j < n; j++) if (Math.abs(M[j][i]) > Math.abs(M[q][i])) q = j; [M[i], M[q]] = [M[q], M[i]]; for (let j = 0; j < n; j++) if (j !== i) { const w = M[j][i] / M[i][i]; for (let c = i; c <= n; c++) M[j][c] -= w * M[i][c]; } }
  const c = M.map((row, i) => row[n] / row[i] / top ** i), text = c.map((v, i) => [+v.toPrecision(10), ['', '*x', '*x^2'][i]]).reverse().filter(([v]) => v).map(([v, u], i) => `${i ? (v < 0 ? ' - ' : ' + ') : v < 0 ? '-' : ''}${Math.abs(v)}${u}`).join('') || '0';
  return { text, r2: r2((x) => c.reduceRight((t, v) => t * x + v, 0)) };
}
