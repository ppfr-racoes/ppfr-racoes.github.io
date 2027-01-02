// Hands a linear program to HiGHS as numbers, without writing it as text and having it read again, which took longer than solving it.
// The columns go in the order in which that text would name them, and the entries of each column in the order of the rows, so HiGHS
// gets the very same problem and gives the same answer to the last bit.
//   model  { cost, lo, hi, cons: [{ r, sense, coef, rhs }] }, as buildLP() makes it; a row is named r<r>_<place>, a column x<place>
const OPTIONS = { output_flag: false }, AGAIN = [{ presolve: 'off' }, { simplex_scale_strategy: 0 }, { solver: 'ipm' }]; // once in many thousands it gives a problem up (error -1): other ways of solving the same one
export function solveLP(highs, { cost, lo, hi, cons }) {
  const n = lo.length, m = cons.length, place = new Int32Array(n).fill(-1), order = [];
  const see = (i) => { if (place[i] < 0) { place[i] = order.length; order.push(i); } };
  const name = (v) => { let any = false; for (let i = 0; i < v.length; i++) if (v[i]) { any = true; if (place[i] < 0) see(i); } if (!any) see(0); };
  name(cost); for (const c of cons) name(c.coef);
  for (let i = 0; i < n; i++) see(i);
  const count = new Int32Array(n + 1); for (const { coef } of cons) for (let i = 0; i < coef.length; i++) if (coef[i]) count[place[i] + 1]++;
  for (let i = 0; i < n; i++) count[i + 1] += count[i];
  const start = count.slice(0, n), at = start.slice(), index = new Int32Array(count[n]), value = new Float64Array(count[n]), rowLo = new Float64Array(m), rowHi = new Float64Array(m);
  cons.forEach(({ sense, coef, rhs }, k) => {
    for (let i = 0; i < coef.length; i++) { const c = coef[i]; if (c) { const p = at[place[i]]++; index[p] = k; value[p] = c; } }
    rowLo[k] = sense === '<=' ? -Infinity : rhs + 0; rowHi[k] = sense === '>=' ? Infinity : rhs + 0; // + 0: no minus zero
  });
  const by = (v) => Float64Array.from(order, (i) => v[i] + 0);
  const parts = [by(cost), by(lo), by(hi), rowLo, rowHi, value], shape = `${order} ${cons.map((c) => c.r)} ${start} ${index}`;
  const known = recall(highs, parts, shape); if (known.answer) return known.answer;
  const problem = { cost: parts[0], lo: parts[1], hi: parts[2], rowLo, rowHi, start, index, value, cols: order.map((i) => 'x' + i), rows: cons.map((c, k) => `r${c.r}_${k}`) };
  let res; try { res = highs.solve(problem, OPTIONS); } catch (e) { for (const more of AGAIN) { try { res = highs.solve(problem, { ...OPTIONS, ...more }); break; } catch {} } if (!res) throw e; }
  known.keep(res); return res;
}
// The searches come back to problems they have already solved (the Costs tab, above all): the last answers are kept. Not to be written to.
const KEPT = 256, seen = new Map(); let owner = null;
const same = (a, b) => { if (a.length !== b.length) return false; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; };
function recall(highs, parts, shape) {
  if (owner !== highs) { seen.clear(); owner = highs; }
  let h = 0; for (const p of parts) { const w = new Int32Array(p.buffer, p.byteOffset, p.length * 2); for (let i = 0; i < w.length; i++) h = (Math.imul(h, 31) + w[i]) | 0; }
  const hit = seen.get(h);
  if (hit && hit.shape === shape && hit.parts.every((p, i) => same(p, parts[i]))) { seen.delete(h); seen.set(h, hit); return hit; } // the latest used stay the longest
  return { keep(answer) { seen.delete(h); seen.set(h, { parts, shape, answer }); if (seen.size > KEPT) seen.delete(seen.keys().next().value); } };
}
