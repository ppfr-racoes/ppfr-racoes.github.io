// The mixing sheet by batches: how many times the mixer is filled, and the weights as the scale can show them.
// kgs: the kg of each ingredient in the whole amount; cap: the mixer's capacity in kg (0: all at once); step: the scale's division in kg (0: none).
export function batches(kgs, cap, step) {
  const total = kgs.reduce((a, b) => a + b, 0), n = cap > 0 && total > cap ? Math.ceil(total / cap - 1e-9) : 1;
  const rows = kgs.map((kg) => { const w = kg / n, r = step > 0 ? +(Math.round(w / step) * step).toPrecision(12) : w; return { kg: r, off: w > 0 ? (r - w) / w : 0 }; }); // off: how far the rounding is from the formula
  return { n, rows, each: rows.reduce((t, x) => t + x.kg, 0) };
}
