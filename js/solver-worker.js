// The heavy work, off the page's thread so the screen never freezes: the solver (HiGHS), the author's Google Sheet
// and every formulation. js/app.js talks to it through js/solver.js.
import loadHighs from '../vendor/highs.mjs?v=20261229d';
import { applyToBook } from './sheet.js?v=20261229d';
import { SPECIES, served } from './species.js?v=20261229d';
import { run, stricter, enteringPrice, costOf, compareModes } from './run.js?v=20261229d';
import { Book } from '../engine/xl.js?v=20261229d';
import { withProfit } from '../engine/lucro.js?v=20261229d';

// The solver file has its own version: it changes only when HiGHS does, not at every publish.
// highs-lite.wasm is highs.wasm with only the functions these formulations use, none of them changed (tools/highs-lite.mjs): the answers are
// the same to the last bit. A formulation that needs another one stops with an error, and onmessage does it again with the whole file.
const load = (file) => loadHighs({ locateFile: () => new URL(`../vendor/${file}.wasm?v=1`, import.meta.url).href });
const solver = load('highs-lite').catch(() => load('highs'));
let whole;
solver.catch(() => {}); // reported by init
let json, highs, costsJob = 0, warm; // costsJob: the Costs run in progress; 0 stops it. warm: its workbook, kept from one formulation to the next (js/run.js)
const tick = () => new Promise((r) => setTimeout(r)); // lets a new formulation in between two steps of the Costs run

const getJSON = async (u) => (await fetch(new URL(`../${u}?v=20261229d`, import.meta.url))).json();
async function workbook(S) { const [b, patch] = await Promise.all([getJSON(served(S.book)), S.patch && getJSON(served(S.patch))]); return patch ? withProfit(b, patch) : b; }

const actions = {
  // Loads everything for a species. Returns the cells where the Google Sheet differs from the embedded Excel copy.
  async init({ species }) {
    const S = SPECIES[species];
    // dairy has no Google Sheet yet: it always uses the embedded Excel copy
    const sheet = !S.sheet ? Promise.resolve([]) : Promise.race([S.sheet.readSheet(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))])
      .then((d) => S.sheet.mapToWorkbook(d));
    sheet.catch(() => {});
    json = await workbook(S);
    let changed = [];
    try { changed = applyToBook(json, await sheet); } catch (err) { console.warn('Google Sheet not read, using the embedded Excel copy:', err); }
    highs = await solver;
    return { changed };
  },
  // One formulation: the solution plus the solved workbook's inputs and worked-out cells, so the page need not redo them.
  solve({ st }) {
    const { p, s } = run(json, highs, st);
    const diag = s.status === 'Optimal' || !s.model ? undefined : p.diagnose(s.model);
    return { s, diag, inputs: p.book.inputs, cache: p.book.cache };
  },
  compare({ st }) { return compareModes(json, highs, st); }, // the Z-score tab, broilers
  // A helper for the Costs tab: the same workbook, with the cells the Google Sheet changed as the page got them from init.
  async join({ species, changed }) { json = await workbook(SPECIES[species]); applyToBook(json, changed); highs = await solver; },
  async costs({ st, base, jobs, outs }, id) {
    costsJob = id; warm ??= new Book(json);
    const stopped = async () => { await tick(); return costsJob !== id; };
    const deltas = [], prices = [];
    for (const j of jobs) {
      if (await stopped()) return null;
      const v = stricter(json, highs, st, j.fr, j.side, warm);
      deltas.push(v == null ? null : v - base);
    }
    for (const o of outs) {
      const gen = enteringPrice(json, highs, st, o.i, o.guess, warm);
      let step;
      do { if (await stopped()) return null; step = gen.next(); } while (!step.done);
      prices.push(step.value);
    }
    return { deltas, prices };
  },
  stopCosts() { costsJob = 0; },
};

onmessage = async ({ data: { id, action, args } }) => {
  const act = () => actions[action](args, id), used = highs;
  try {
    let result;
    try { result = await act(); } catch (err) {
      if (!used) throw err; // still loading: it was not a formulation
      const h = await (whole ??= load('highs')); if (used === h) throw err;
      console.warn(err); highs = h; warm = undefined;
      result = action === 'costs' && costsJob !== id ? null : await act();
    }
    postMessage({ id, result });
  } catch (err) { console.error(err); postMessage({ id, error: String(err?.message || err) }); }
};
