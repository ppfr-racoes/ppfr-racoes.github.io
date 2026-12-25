// The heavy work, off the page's thread so the screen never freezes: the solver (HiGHS), the author's Google Sheet
// and every formulation. js/app.js talks to it through js/solver.js.
import loadHighs from '../vendor/highs.mjs?v=20261225k';
import { applyToBook } from './sheet.js?v=20261225k';
import { SPECIES } from './species.js?v=20261225k';
import { run, stricter, enteringPrice, costOf } from './run.js?v=20261225k';
import { withProfit } from '../engine/lucro.js?v=20261225k';

// the solver file has its own version: it changes only when HiGHS does, not at every publish
const solver = loadHighs({ locateFile: () => new URL('../vendor/highs.wasm?v=1', import.meta.url).href });
solver.catch(() => {}); // reported by init
let json, highs, costsJob = 0; // costsJob: the Costs run in progress; 0 stops it
const tick = () => new Promise((r) => setTimeout(r)); // lets a new formulation in between two steps of the Costs run

const actions = {
  // Loads everything for a species. Returns the cells where the Google Sheet differs from the embedded Excel copy.
  async init({ species }) {
    const S = SPECIES[species];
    const getJSON = async (u) => (await fetch(new URL(`../${u}?v=20261225k`, import.meta.url))).json();
    // dairy has no Google Sheet yet: it always uses the embedded Excel copy
    const sheet = !S.sheet ? Promise.resolve([]) : Promise.race([S.sheet.readSheet(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 10000))])
      .then((d) => S.sheet.mapToWorkbook(d));
    sheet.catch(() => {});
    const [b, patch] = await Promise.all([getJSON(S.book), S.patch && getJSON(S.patch)]);
    json = patch ? withProfit(b, patch) : b;
    let changed = [];
    try { changed = applyToBook(json, await sheet); } catch (err) { console.warn('Google Sheet not read, using the embedded Excel copy:', err); }
    highs = await solver;
    return { changed };
  },
  // One formulation: the solution plus the solved workbook's inputs and worked-out cells, so the page need not redo them.
  solve({ st }) {
    const { p, s } = run(json, highs, st);
    const diag = s.status === 'Optimal' ? undefined : p.diagnose(s.model);
    return { s, diag, inputs: p.book.inputs, cache: p.book.cache };
  },
  async costs({ st, base, jobs, outs }, id) {
    costsJob = id;
    let n = 0;
    const stopped = async () => { await tick(); return costsJob !== id; };
    const deltas = [], prices = [];
    for (const j of jobs) {
      postMessage({ id, progress: ++n });
      if (await stopped()) return null;
      const v = stricter(json, highs, st, j.fr, j.side);
      deltas.push(v == null ? null : v - base);
    }
    for (const o of outs) {
      postMessage({ id, progress: ++n });
      const gen = enteringPrice(json, highs, st, o.i, o.guess);
      let step;
      do { if (await stopped()) return null; step = gen.next(); } while (!step.done);
      prices.push(step.value);
    }
    return { deltas, prices };
  },
  stopCosts() { costsJob = 0; },
};

onmessage = async ({ data: { id, action, args } }) => {
  try { postMessage({ id, result: await actions[action](args, id) }); } catch (err) { console.error(err); postMessage({ id, error: String(err?.message || err) }); }
};
