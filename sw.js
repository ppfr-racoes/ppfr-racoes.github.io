// Keeps the site's files on the device. Only addresses with a version (?v=) are kept: a new publish has new addresses,
// so nobody is left with an old file. The page itself always comes from the network when there is one.
const V = '20270102b', CACHE = 'ppfr'; // V: the publish stamp, changed together with every ?v=
const FIXED = /\/(vendor\/highs-lite\.wasm|fonts\/[^?]+)\?v=/; // these have their own version
const kept = (url) => url.origin === location.origin && url.searchParams.has('v');
const put = async (key, res) => { try { await (await caches.open(CACHE)).put(key, res); } catch { /* no room: it just downloads next time */ } };

addEventListener('install', () => skipWaiting());
addEventListener('activate', (e) => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  for (const r of await c.keys()) if (new URL(r.url).searchParams.get('v') !== V && !FIXED.test(r.url) && new URL(r.url).searchParams.has('v')) await c.delete(r);
  await clients.claim();
})()));
addEventListener('message', (e) => e.waitUntil((async () => { // the files the first visit already downloaded
  const c = await caches.open(CACHE);
  for (const u of e.data) { try { if (kept(new URL(u)) && !(await c.match(u))) await c.add(u); } catch { /* next visit */ } }
})()));
addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (e.request.mode === 'navigate') {
    const home = new URL('./', location).href; // ?a= only chooses the animal: the page is the same
    if (url.pathname !== new URL(home).pathname) return;
    e.respondWith(fetch(e.request).then((r) => { if (r.ok) e.waitUntil(put(home, r.clone())); return r; })
      .catch(async () => (await caches.match(home)) ?? Response.error()));
  } else if (kept(url)) {
    e.respondWith((async () => {
      const hit = await caches.match(url.href);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) e.waitUntil(put(url.href, r.clone()));
      return r;
    })());
  }
});
