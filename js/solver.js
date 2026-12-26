// The page's side of js/solver-worker.js: call('solve', { st }) gives a promise of the worker's answer.
let main, turn = 0, helpers = [];
const start = () => new Worker(new URL('./solver-worker.js?v=20261225r', import.meta.url), { type: 'module' });
function open(worker) { // one worker, with the questions it still has to answer
  const waiting = new Map(); let seq = 0;
  const drop = (msg) => { for (const w of waiting.values()) w.reject(new Error(msg)); waiting.clear(); };
  worker.onmessage = ({ data }) => {
    const w = waiting.get(data.id);
    if (!w) return;
    waiting.delete(data.id);
    if ('error' in data) w.reject(new Error(data.error)); else w.resolve(data.result);
  };
  worker.onerror = (e) => drop(e.message || 'worker');
  return {
    ask: (action, args = {}) => new Promise((resolve, reject) => { waiting.set(++seq, { resolve, reject }); worker.postMessage({ id: seq, action, args }); }),
    close: () => { worker.terminate(); drop('stopped'); },
  };
}
// index.html already started it, to save time; a worker that failed there is started again here
export function startSolver() { main = open(window.ppfrWorker ?? start()); }
export const call = (action, args) => main.ask(action, args);

// The Costs tab: many formulations that do not depend on each other, shared between the worker and up to two helpers that live
// only meanwhile. `join`: what a helper needs to have the same workbook. Gives { deltas, prices }, or null when stopped.
export function stopCosts() { turn++; helpers.forEach((h) => h.close()); helpers = []; main.ask('stopCosts'); }
export async function costs({ st, base, jobs, outs }, join, onProgress) {
  helpers.forEach((h) => h.close()); helpers = [];
  const mine = ++turn, tasks = [...jobs.map((j) => ({ jobs: [j], outs: [] })), ...outs.map((o) => ({ jobs: [], outs: [o] }))];
  const queue = tasks.map((_, i) => i).reverse(), done = []; let n = 0; // the prices, the longest, go first
  const work = async (w) => {
    while (queue.length && mine === turn) {
      const i = queue.shift();
      onProgress(n = Math.min(n + 1, tasks.length));
      try { done[i] = await w.ask('costs', { st, base, ...tasks[i] }); } catch (e) { queue.unshift(i); throw e; }
    }
  };
  const room = navigator.deviceMemory < 4 ? 0 : Math.min(2, (navigator.hardwareConcurrency || 2) - 2, tasks.length - 1);
  const crew = helpers = Array.from({ length: Math.max(0, room) }, () => open(start()));
  const helped = crew.map((h) => h.ask('join', join).then(() => { h.joined = true; return work(h); }).catch(() => {})); // what a helper could not do goes back to the queue
  // when the worker finds nothing left to do, a helper that is still getting ready is not waited for
  try { await work(main); crew.forEach((h) => h.joined || h.close()); await Promise.all(helped); await work(main); } finally { crew.forEach((h) => h.close()); }
  if (mine !== turn || done.includes(null)) return null;
  return { deltas: jobs.map((_, i) => done[i].deltas[0]), prices: outs.map((_, i) => done[jobs.length + i].prices[0]) };
}
