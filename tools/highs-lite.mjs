// Writes vendor/highs-lite.wasm: node tools/highs-lite.mjs
// It is vendor/highs.wasm with only the functions that linear programs like ours run (their numbers are in highs-lite.json, recorded in December 2026
// over every test of PPFR and ClickDieta and 400 thousand distorted copies of their problems). Those keep every byte; each of the others becomes a
// trap, so a problem that needs one stops with an error, never with another answer, and js/solver-worker.js solves it again with the whole file.
// The numbers belong to this highs.wasm: with another HiGHS they must be recorded again.
import fs from 'node:fs'; import { createHash } from 'node:crypto';
const at = (f) => new URL(f, import.meta.url), src = fs.readFileSync(at('../vendor/highs.wasm')), { sha256, functions } = JSON.parse(fs.readFileSync(at('highs-lite.json')));
if (createHash('sha256').update(src).digest('hex') !== sha256) throw new Error('highs.wasm is not the one the functions were recorded on');
const size = (n) => { const o = []; do { const b = n % 128; n = Math.floor(n / 128); o.push(n ? b | 128 : b); } while (n); return Buffer.from(o); };
let i = 8; const read = () => { let v = 0, k = 1, b; do { b = src[i++]; v += (b & 127) * k; k *= 128; } while (b & 128); return v; };
const out = [src.subarray(0, 8)], keep = new Set(functions);
while (i < src.length) {
  const id = src[i++], n = read(), end = i + n; let data = src.subarray(i, end);
  if (id === 10) { // the code: one body after another
    const count = read(), parts = [size(count)];
    for (let f = 0; f < count; f++) { const len = read(), body = keep.has(f) ? src.subarray(i, i + len) : Buffer.from([0, 0, 0x0b]); parts.push(size(body.length), body); i += len; } // no locals, unreachable, end
    data = Buffer.concat(parts);
  }
  out.push(Buffer.from([id]), size(data.length), data); i = end;
}
fs.writeFileSync(at('../vendor/highs-lite.wasm'), Buffer.concat(out));
