// The page's side of js/solver-worker.js: call('solve', { st }) gives a promise of the worker's answer.
const waiting = new Map();
let worker, seq = 0;
export function startSolver() {
  // index.html already started it, to save time; a worker that failed there is started again here
  worker = window.ppfrWorker ?? new Worker(new URL('./solver-worker.js?v=20261225c', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    const w = waiting.get(data.id);
    if (!w) return;
    if ('progress' in data) { w.onProgress?.(data.progress); return; }
    waiting.delete(data.id);
    if ('error' in data) w.reject(new Error(data.error)); else w.resolve(data.result);
  };
  worker.onerror = (e) => { for (const w of waiting.values()) w.reject(new Error(e.message || 'worker')); waiting.clear(); };
}
export const call = (action, args = {}, onProgress) => new Promise((resolve, reject) => {
  waiting.set(++seq, { resolve, reject, onProgress });
  worker.postMessage({ id: seq, action, args });
});
