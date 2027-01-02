// The stock window, the stock lines under the mixing sheet and the warning at the top of the page. Loaded only when a stock is kept or asked for.
// The figures are worked out in js/estoque-dados.js; js/app.js gives `app`, as to js/extras.js. On the first screen there is no animal (app.SP is null).
import * as S from './estoque-dados.js?v=20270102b';
import { X as TEXT } from './estoque-textos.js?v=20270102b';
import { PRICE_KEYS } from './precos.js?v=20270102b';
import * as FILE from './planilha.js?v=20270102b';

const KEY = 'ppfr-estoque', EVERY = 60000, SHOWN = 200;

export function setup(app) {
  const { $, esc, fmt, plain, parseNum, fill, toast } = app, x = () => TEXT[app.lang], L = () => app.t();
  const loc = () => document.documentElement.lang;
  let data = read(), failed = null; // failed: why the link could not be read the last time
  const ui = { tab: 'now', act: null, edit: null, link: null, say: '', bin: null, days: 30, as: 'pct' }; // act: { id, k } the line open under a stock; edit: the stock on the form; link: the link being set up

  /* ---------- kept in this browser; another tab may have changed it, so it is read again before each change ---------- */
  function read() { try { return S.check(JSON.parse(localStorage.getItem(KEY))) ?? S.empty(); } catch { return S.empty(); } }
  function change(go) { // go(data) changes it; false when it could not be stored, and then nothing changes
    const d = read(); if (go(d) === false) return false;
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { data = read(); say(x().noSave, true); return false; }
    data = d; return true;
  }
  addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) { data = read(); refresh(); } });

  /* ---------- names and figures ---------- */
  const kgs = (v) => { const a = Math.abs(v); return `${fmt(v, a >= 100 || Math.abs(a - Math.round(a)) < 1e-6 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3).replace('-', '−')} kg`; };
  const mass = (t) => { const s = String(t ?? '').trim(); return app.lang !== 'en' && /^[1-9]\d{0,2}(\.\d{3})+$/.test(s) ? Number(s.replace(/\./g, '')) : parseNum(s); }; // 30.000 kg are thirty thousand, not thirty
  const pct = (v) => fmt(v, v > 0 && v < 10 && Math.abs(v - Math.round(v)) > 0.05 ? 1 : 0), floorPct = (v) => pct(v > 10 ? Math.floor(v + 1e-9) : v); // 79.6% is not yet 80%
  const clock = (t) => { const d = new Date(t), h = d.toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? h : `${d.toLocaleDateString(loc())} ${h}`; };
  const prog = () => (app.SP ? app.prog(app.SP.id) : null), inUse = () => data.bins.length > 0;
  const plainFeed = (i) => app.mineIng(i)?.z?.from ?? app.SP.zFeeds?.find(([, z]) => z === i)?.[0] ?? i; // the Z-score of a feed comes out of the same silo
  const keyOf = (i) => { const p = plainFeed(i), own = app.mineIng(p); return own ? 'm:' + own.name : String(p); }; // the user's own ingredients by name: their places in the library may be taken by others
  const nameOf = (i) => app.ingName(plainFeed(i)).trim();
  const binOf = (i) => S.binFor(data, prog(), app.kin(), keyOf(i));
  const like = (i) => { const p = plainFeed(i); return S.suggest(data, prog(), app.kin(), keyOf(i), ['pt', 'en', 'es'].map((l) => app.ingName(p, l)), PRICE_KEYS[app.SP.id]?.[p]); };
  function listed(indexes) { const seen = new Set(); return indexes.filter((i) => { const k = keyOf(i); if (i === app.SP.milk || seen.has(k)) return false; seen.add(k); return true; }); } // each product once; the calf's milk has no silo
  function loose() { // the ingredients of the page without a stock, those of the formula first, the largest amounts on top
    if (!app.SP || !app.state) return []; const r = app.last, used = r?.s.status === 'Optimal' ? app.mixOf(r).sort((a, b) => b.kg - a.kg).map((o) => o.index) : [], on = app.state.ingredients.filter((g) => !g.off).map((g) => g.index);
    return listed([...used.filter((i) => on.includes(i)), ...on]).filter((i) => !binOf(i));
  }
  const useText = (b) => (b.only ? fill(x().only, { x: app.progName(b.only) }) : x().shared);
  const alerts = () => { const all = S.balances(data); return data.bins.filter((b) => S.fits(b, prog())).map((b) => ({ b, ...S.status(data, b, all.get(b.id)) })).filter((o) => S.alarming(o.state)); };
  const alertText = (o) => fill(x().item[o.state], { x: o.b.name, u: floorPct(o.used ?? 0) });
  const linked = () => data.bins.filter((b) => b.live), lastRead = () => (data.feed?.t ? clock(data.feed.t) : x().never);

  /* ---------- the warning at the top, the button and the lines under the mixing sheet ---------- */
  function strip() {
    const box = $('#stock-strip'), T = x(), list = alerts(), old = failed && linked().length ? fill(T.stripLink, { t: lastRead() }) : ''; if (!box) return;
    const html = list.length || old ? `<span>${list.length ? `<strong>${esc(T.strip)}</strong> ${esc(list.slice(0, 4).map(alertText).join('; '))}${list.length > 4 ? ` +${list.length - 4}` : ''}. ` : ''}${esc(old)}</span> <button type="button" class="link" data-stk-open>${esc(T.open)}</button>` : '';
    if (box.innerHTML !== html) box.innerHTML = html; box.hidden = !html;
    const n = $('#stock-n'); if (n) { n.hidden = !list.length; n.textContent = list.length || ''; }
  }
  const askSame = (i, b) => `<p class="stk-ask"><span>${esc(fill(x().same, { i: nameOf(i), b: b.name }))}</span><button type="button" class="act" data-stk-yes="${i}" data-b="${b.id}">${esc(x().yes)}</button><button type="button" class="act" data-stk-no="${i}" data-b="${b.id}">${esc(x().no)}</button></p>`;
  const daysNow = () => (app.SP.herd ? Math.max(1, app.state.mix?.days || 1) : 1);
  function needsOf(r) { // what this mixture takes: { needs: Map stock -> kg, out: names without a stock, same: [[index, stock]] }
    const needs = new Map(), out = [], same = [], seen = new Set();
    for (const { index, kg } of app.mixOf(r)) { const b = binOf(index); if (b) { needs.set(b.id, (needs.get(b.id) ?? 0) + kg * daysNow()); continue; } if (index === app.SP.milk || seen.has(keyOf(index))) continue; seen.add(keyOf(index)); const s = like(index); s ? same.push([index, s]) : out.push(nameOf(index)); }
    return { needs, out, same };
  }
  let done = null; // the last mixture registered on this page: { id, t }
  function mix() {
    const box = $('#stock-mix'), r = app.last; if (!box || !r || r.s.status !== 'Optimal') return; const T = x();
    if (!inUse()) { box.innerHTML = `<button type="button" class="act" data-stk-open>${esc(L().stStart)}</button><span class="stk-hint">${esc(L().stHint)}</span>`; return; }
    app.use(r); const { needs, out, same } = needsOf(r), all = S.balances(data), day = app.SP.herd, per = new Map([...needs].map(([k, v]) => [k, day ? v / daysNow() : v])), go = S.reach(all, needs), far = S.reach(all, per), name = (id) => data.bins.find((b) => b.id === id)?.name ?? '';
    if (done && !data.log.some((e) => e.id === done.id)) done = null;
    box.innerHTML = `<h3 class="costs-h">${esc(T.mixTitle)}</h3>${same.map(([i, b]) => askSame(i, b)).join('')}
      ${go?.short.length ? `<p class="stk-bad"><strong>${esc(T.short)}</strong> ${esc(go.short.map(([id, kg]) => fill(T.miss, { x: name(id), a: kgs(kg) })).join('; '))}.</p>` : far ? `<p>${esc(fill(day ? (far.n === 1 ? T.enoughDayOne : T.enoughDays) : far.n === 1 ? T.enoughOne : T.enoughMany, { n: fmt(far.n, 0), x: name(far.id) }))}</p>` : ''}
      ${needs.size ? `<div class="stk-go">${day ? `<div class="field inline"><label class="label" for="stk-days">${esc(T.days)}</label><div class="num"><input id="stk-days" inputmode="numeric" value="${esc(plain(daysNow()))}"><span class="unit">${esc(T.daysU)}</span></div></div>` : ''}<button type="button" class="act primary" id="stk-reg">${esc(day ? T.regDay : T.reg)}</button>
        ${done ? `<span role="status">${esc(fill(T.regDone, { t: clock(done.t) }))} <button type="button" class="link" id="stk-undo">${esc(T.undo)}</button></span>` : ''}</div>` : ''}
      ${[...needs.keys()].some((id) => all.get(id).live) ? `<p class="legend">${esc(T.liveNote)}</p>` : ''}${out.length ? `<p class="legend">${esc(fill(T.notKept, { x: out.join('; ') }))}</p>` : ''}<p class="stk-more"><button type="button" class="link" data-stk-open>${esc(T.open)}</button></p>`;
  }
  let clicked = 0;
  function register() {
    const r = app.last, T = x(); if (!r || Date.now() - clicked < 700) return; clicked = Date.now(); // not twice with a double click
    data = read(); app.use(r); const { needs } = needsOf(r); if (!needs.size) { refresh(); return; }
    const manual = new Map([...needs].filter(([id]) => !data.bins.find((b) => b.id === id).live)); if (S.reach(S.balances(data), manual)?.short.length && !confirm(T.shortAsk)) return;
    const before = new Set(alerts().map((o) => o.b.id)); let e;
    if (!change((d) => { e = S.mixture(d, needs, { sp: app.SP.id, what: app.formulaName(r).slice(0, 300), kg: +(app.mixOf(r).reduce((t, o) => t + o.kg, 0) * daysNow()).toPrecision(10) }); })) return;
    done = { id: e.id, t: e.t }; refresh(); const now = alerts().filter((o) => !before.has(o.b.id)); $('#stk-reg')?.focus();
    toast(`${fill(T.regDone, { t: clock(e.t) })}${now.length ? ' ' + fill(T.now2, { x: now.map(alertText).join('; ') }) : ''}`);
  }
  function refresh(quiet) { // quiet: a reading came in; what is being typed stays
    strip(); if (!(quiet && $('#stock-mix')?.contains(document.activeElement) && document.activeElement.tagName === 'INPUT')) mix();
    const dlg = $('#editor form[data-kind="stock"]'); if (dlg && app.ed().open && !(quiet && ((ui.tab !== 'now' && ui.tab !== 'chart') || ui.act || ui.edit || dlg.contains(document.activeElement) && document.activeElement.tagName === 'INPUT'))) body();
  }

  /* ---------- the window ---------- */
  function open(tab = 'now') {
    data = read(); Object.assign(ui, { tab, act: null, edit: null, link: null, say: '' }); const T = x();
    app.ed().innerHTML = `<form class="ed stk" data-kind="stock" novalidate><header class="ed-head"><h2 id="ed-title">${esc(T.title)}</h2><button type="button" class="icon" data-close aria-label="${esc(T.close)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header><div class="ed-body" id="stk-body"></div><footer class="ed-foot" id="stk-foot"></footer></form>`;
    body(); if (!app.ed().open) app.ed().showModal(); app.ed().querySelector('.ed-body').scrollTop = 0;
  }
  function say(text, bad) { ui.say = text; const p = $('#stk-say'); if (p) { p.textContent = text; p.classList.toggle('stk-err', !!bad); } else if (bad) toast(text); }
  const num = (id, label, v, unit, hint, err) => `<div class="field"><label class="label" for="${id}">${esc(label)}</label><div class="num"><input id="${id}" inputmode="decimal" autocomplete="off" value="${esc(plain(v))}"${hint != null ? ` aria-describedby="${id}-r"` : ''}><span class="unit">${esc(unit)}</span></div>${hint != null ? `<span class="range" id="${id}-r"${err ? ` data-err="${esc(err)}"` : ''}>${esc(hint)}</span>` : ''}</div>`;
  const seg = (name, label, list, v) => `<div class="field"><span class="label" id="${name}-l">${esc(label)}</span><div class="seg" role="radiogroup" aria-labelledby="${name}-l">${list.map(([k, s]) => `<label><input type="radio" name="${name}" value="${esc(k)}"${k === v ? ' checked' : ''}><span>${esc(s)}</span></label>`).join('')}</div></div>`;
  const select = (id, label, list, v, hide) => `<div class="field"><label class="label${hide ? ' sr' : ''}" for="${id}">${esc(label)}</label><select id="${id}">${list.map(([k, s]) => `<option value="${esc(k)}"${String(k) === String(v) ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>`;
  function body() {
    const box = $('#stk-body'), T = x(); if (!box) return;
    if (ui.edit) { editor(box); } else {
      box.innerHTML = `<div class="seg stk-tabs" role="radiogroup" aria-label="${esc(T.title)}">${['now', 'chart', 'log', 'link'].map((k) => `<label><input type="radio" name="stk-tab" value="${k}"${k === ui.tab ? ' checked' : ''}><span>${esc(T.tabs[k])}</span></label>`).join('')}</div>${{ now, chart, log, link }[ui.tab]()}`; if (ui.tab === 'chart') draw();
      $('#stk-foot').innerHTML = `<span class="grow stk-say" id="stk-say" role="status">${esc(ui.say)}</span><button type="button" class="act" data-close>${esc(T.close)}</button>`;
    }
    app.wholeText(box);
  }
  const chips = { low: 'stk-low', out: 'stk-out', neg: 'stk-out', over: 'stk-low' };
  function now() {
    const T = x(), all = S.balances(data), free = loose(), same = free.map((i) => [i, like(i)]).filter(([, b]) => b), rest = free.filter((i) => !same.some(([k]) => k === i)), list = [...data.bins].sort((a, b) => S.fits(b, prog()) - S.fits(a, prog()));
    return `${inUse() ? `<div class="stk-lim"><label class="label" for="stk-all">${esc(T.alertAll)}</label><div class="num"><input id="stk-all" inputmode="decimal" value="${esc(plain(data.alert))}" aria-describedby="stk-all-r"><span class="unit">${esc(T.alertUsed)}</span></div><span class="range" id="stk-all-r">${esc(fill(T.alertLeft, { x: plain(100 - data.alert) }))}</span></div>` : `<p class="stk-lead">${esc(T.lead)}</p>`}
      ${same.map(([i, b]) => askSame(i, b)).join('')}
      ${list.length ? `<ul class="stk-list">${list.map((b) => row(b, all.get(b.id))).join('')}</ul>` : app.SP ? '' : `<p class="note">${esc(T.none)} ${esc(T.noneHome)}</p>`}
      ${rest.length ? `<h3 class="costs-h">${esc(T.untracked)}</h3><p class="note">${esc(T.untrackedHint)}</p><div class="stk-new">${rest.map((i) => `<button type="button" class="act" data-stk-new="${i}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>${esc(nameOf(i))}</button>`).join('')}</div>` : ''}`;
  }
  function row(b, bal) {
    const T = x(), s = S.status(data, b, bal), left = s.full > 0 ? Math.max(0, Math.min(100, (bal.qty / s.full) * 100)) : 0, lim = 100 - S.limitOf(data, b), act = ui.act?.id === b.id && ui.act.k, old = b.live && (!b.live.t || (data.feed?.t && b.live.t < data.feed.t) || failed);
    return `<li class="stk-row is-${s.state}" data-bin="${b.id}"><div class="stk-top"><strong>${esc(b.name)}</strong>${s.state === 'ok' ? '' : `<span class="chip ${chips[s.state]}">${esc(T.states[s.state])}</span>`}<span class="stk-use">${esc(useText(b))}${b.live ? ` · ${esc(T.byLink)}${old ? `, ${esc(b.live.t ? fill(T.linkOld, { t: clock(b.live.t) }) : T.linkNever)}` : ''}` : ''}</span></div>
      <div class="stk-bar" aria-hidden="true"><span style="width:${left.toFixed(1)}%"></span>${s.full > 0 && lim > 0 && lim < 100 ? `<i style="left:${lim}%"></i>` : ''}</div>
      <p class="stk-fig"><span>${esc(b.cap ? fill(T.of, { a: kgs(bal.qty), b: kgs(b.cap) }) : s.full > 0 && bal.qty !== s.full ? fill(T.lastFull, { a: kgs(bal.qty), b: kgs(s.full) }) : fill(T.left, { a: kgs(bal.qty) }))}</span>${s.used == null ? '' : `<span><strong>${esc(fill(T.inStock, { x: pct(Math.max(0, 100 - +floorPct(s.used).replace(',', '.'))) }))}</strong> · ${esc(fill(T.usedPct, { x: floorPct(s.used) }))}</span>`}</p>
      ${s.state === 'neg' || s.state === 'over' ? `<p class="range">${esc(s.state === 'neg' ? T.negHint : T.overHint)}</p>` : ''}
      ${act ? `<div class="stk-act">${num('stk-kg', act === 'in' ? T.buyLabel : T.countLabel, null, 'kg', act === 'in' ? '' : T.countHint)}<button type="submit" class="act primary">${esc(T.put)}</button><button type="button" class="act" data-stk-act="">${esc(T.cancel)}</button></div>` : `<p class="stk-acts">${b.live ? '' : `<button type="button" class="act" data-stk-act="in">${esc(T.buy)}</button><button type="button" class="act" data-stk-act="count">${esc(T.count)}</button>`}<button type="button" class="act" data-stk-edit>${esc(T.edit)}</button></p>`}</li>`;
  }

  /* ---------- charts ---------- */
  const SILO = 'M6 30L50 6L94 30V150H6Z', TOP = 34, FLOOR = 146; // the drawing of a silo, 100 by 156; its contents go from TOP to FLOOR
  function silo(b, bal) {
    const T = x(), s = S.status(data, b, bal), left = s.full > 0 ? Math.max(0, Math.min(1, bal.qty / s.full)) : 0, lim = 1 - S.limitOf(data, b) / 100, y = (v) => (FLOOR - v * (FLOOR - TOP)).toFixed(1), word = s.state === 'ok' ? T.okState : T.states[s.state], share = s.used == null ? '' : fill(T.inStock, { x: pct(Math.max(0, 100 - +floorPct(s.used).replace(',', '.'))) });
    return `<button type="button" class="stk-silo is-${s.state}" data-stk-see="${b.id}" aria-pressed="${ui.bin === b.id}"><svg viewBox="0 0 100 156" aria-hidden="true"><path class="sl-body" d="${SILO}"/>${left > 0 ? `<rect class="sl-fill" x="10" width="80" y="${y(left)}" height="${(left * (FLOOR - TOP)).toFixed(1)}"/>` : ''}${s.full > 0 && lim > 0 ? `<line class="sl-lim" x1="2" x2="98" y1="${y(lim)}" y2="${y(lim)}"/>` : ''}<path class="sl-edge" d="${SILO}"/></svg><strong>${esc(b.name)}</strong><span>${esc(share)}</span><span>${esc(kgs(bal.qty))}</span><span class="sl-state">${esc(word)}</span></button>`;
  }
  function chart() {
    const T = x(), all = S.balances(data), list = data.bins; if (!list.length) return `<p class="note">${esc(T.noChart)}</p>`;
    if (!list.some((b) => b.id === ui.bin)) ui.bin = (alerts()[0]?.b ?? list[0]).id;
    return `<h3 class="stk-h">${esc(T.levels)}</h3><p class="note">${esc(T.levelsNote)}</p><div class="stk-silos">${list.map((b) => silo(b, all.get(b.id))).join('')}</div>
      <h3 class="stk-h">${esc(T.evo)}</h3><div class="stk-evo">${select('stk-bin', T.where, list.map((b) => [b.id, b.name]), ui.bin)}${seg('stk-days-of', T.period, [30, 90, 365, 0].map((n) => [String(n), T.periods[n]]), String(ui.days))}${seg('stk-as', T.showIn, [['pct', '%'], ['kg', 'kg']], ui.as)}</div><div id="stk-plot"></div>`;
  }
  const nice = (raw) => { const mag = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].find((m) => m * mag >= raw * (1 - 1e-9)) * mag; }, M = { l: 62, r: 14, t: 14, b: 30 }, H = 240;
  function draw() { // the balance in steps: it holds until the next entry
    const box = $('#stk-plot'), T = x(), b = data.bins.find((q) => q.id === ui.bin); if (!box || !b) return; const now = Date.now(), whole = S.series(data, b.id), bal = S.balances(data).get(b.id), s = S.status(data, b, bal), at = (t) => new Date(t).toLocaleDateString(loc()), op = (k) => (k === 'read' ? T.readOp : T.ops[k] ?? T.today);
    if (!whole.length) { box.innerHTML = `<p class="note">${esc(T.noLog)}</p>`; return; }
    const from = ui.days ? now - ui.days * 864e5 : -Infinity, before = whole.filter((p) => p.t < from).at(-1), pts = [...(before ? [{ ...before, t: from, k: before.k, old: before.t }] : []), ...whole.filter((p) => p.t >= from)]; pts.push({ t: now, qty: bal.qty, k: 'now', full: s.full });
    const inPct = ui.as === 'pct' && s.full > 0, val = (p) => (inPct ? (p.full > 0 ? (p.qty / p.full) * 100 : 0) : p.qty), line = inPct ? 100 - S.limitOf(data, b) : s.full * (1 - S.limitOf(data, b) / 100);
    const warn = s.full > 0 ? s.full * (1 - S.limitOf(data, b) / 100) : null, W = Math.round(Math.max(270, Math.min(736, box.clientWidth || 640))), t0 = Math.min(pts[0].t, now - 36e5), y1 = Math.max(...pts.map(val), inPct ? 100 : b.cap ?? 0, 1e-3), low = Math.min(0, ...pts.map(val)), st = nice((y1 - low) / 4), top = Math.ceil(y1 / st - 1e-9) * st, bot = Math.floor(low / st + 1e-9) * st, d = Math.max(0, -Math.floor(Math.log10(st) + 1e-9));
    const X = (t) => M.l + ((t - t0) / (now - t0)) * (W - M.l - M.r), Y = (v) => H - M.b - ((v - bot) / (top - bot)) * (H - M.t - M.b), bits = [], n = Math.max(2, Math.floor((W - M.l - M.r) / 110)), hours = now - t0 < 2 * 864e5;
    for (let q = bot; q <= top + st / 2; q += st) bits.push(`<line class="pc-grid" x1="${M.l}" x2="${W - M.r}" y1="${Y(q).toFixed(1)}" y2="${Y(q).toFixed(1)}"/><text class="pc-tick" x="${M.l - 8}" y="${(Y(q) + 4).toFixed(1)}" text-anchor="end">${fmt(Math.abs(q) < st / 1e6 ? 0 : q, d)}${inPct ? '%' : ''}</text>`);
    for (let k = 0; k <= n; k++) { const t = t0 + ((now - t0) * k) / n; bits.push(`<text class="pc-tick" x="${X(t).toFixed(1)}" y="${H - 8}" text-anchor="${k === 0 ? 'start' : k === n ? 'end' : 'middle'}">${esc(hours ? new Date(t).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' }) : new Date(t).toLocaleDateString(loc(), { day: '2-digit', month: '2-digit', ...(now - t0 > 300 * 864e5 ? { year: '2-digit' } : {}) }))}</text>`); }
    if (warn > 0) bits.push(`<line class="stk-warn" x1="${M.l}" x2="${W - M.r}" y1="${Y(line).toFixed(1)}" y2="${Y(line).toFixed(1)}"/><text class="pc-label" x="${M.l + 4}" y="${(Y(line) - 6).toFixed(1)}">${esc(T.warnLine)}</text>`);
    bits.push(`<path class="cv-line stk-line" d="${pts.map((p, k) => (k ? `H${X(p.t).toFixed(1)}V${Y(val(p)).toFixed(1)}` : `M${X(p.t).toFixed(1)},${Y(val(p)).toFixed(1)}`)).join('')}"/><circle class="cv-now stk-dot" cx="${X(now).toFixed(1)}" cy="${Y(val(pts.at(-1))).toFixed(1)}" r="4.5"/><g class="pc-hover" hidden><line class="pc-cross" y1="${M.t}" y2="${H - M.b}"/><circle class="cv-dot stk-ring" r="5"/></g>`);
    const rate = S.pace(whole, now), when = (kg) => { const days = Math.round(kg / rate); return { n: fmt(days, 0), d: at(now + days * 864e5) }; }, say = rate == null ? T.fewData : `${fill(T.paceText, { a: kgs(rate) })}${warn > 0 && bal.qty - warn >= rate ? ` ${fill(T.toWarn, when(bal.qty - warn))}` : ''}${bal.qty >= rate ? ` ${fill(T.toEnd, when(bal.qty))}` : ''}`, title = `${fill(T.evoOf, { x: b.name })}, ${inPct ? (b.cap ? T.ofCap : T.ofLast) : 'kg'}`, row = (p) => [clock(p.old ?? p.t), op(p.k), `${p.full > 0 ? `${pct((p.qty / p.full) * 100)}% · ` : ''}${kgs(p.qty)}`];
    box.innerHTML = `<p class="stk-pace">${esc(say)}</p><figure class="cv" tabindex="0" role="img" aria-label="${esc(`${title}. ${T.balance}: ${kgs(bal.qty)}. ${T.keys}`)}"><figcaption class="cv-t">${esc(title)}</figcaption><div class="cv-plot"><svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${bits.join('')}<rect class="pc-hit" x="${M.l}" y="${M.t}" width="${W - M.l - M.r}" height="${H - M.t - M.b}"/></svg></div><div class="pc-tip" hidden></div></figure>
      <details class="pc-table"><summary>${esc(T.table)}</summary><table class="data"><thead><tr><th scope="col">${esc(T.when)}</th><th scope="col">${esc(T.what)}</th><th scope="col" class="n">${esc(T.balance)}</th></tr></thead><tbody>${pts.slice(-SHOWN).reverse().map((p) => { const [a, o, q] = row(p); return `<tr><td>${esc(a)}</td><td>${esc(o)}</td><td class="n fig">${esc(q)}</td></tr>`; }).join('')}</tbody></table></details>`;
    const fig = $('.cv', box), svg = $('svg', fig), tip = $('.pc-tip', fig), hov = $('.pc-hover', fig); let k = pts.length - 1;
    const show = (i) => { k = Math.max(0, Math.min(pts.length - 1, i)); const p = pts[k], px = X(p.t), z = svg.clientWidth / W; hov.hidden = false; hov.removeAttribute('hidden'); $('.pc-cross', hov).setAttribute('x1', px); $('.pc-cross', hov).setAttribute('x2', px); $('circle', hov).setAttribute('cx', px); $('circle', hov).setAttribute('cy', Y(val(p))); const [a, o, q] = row(p); tip.innerHTML = `<strong>${esc(q)}</strong><span>${esc(o)}</span><span>${esc(a)}</span>`; tip.hidden = false; tip.style.top = `${svg.parentNode.offsetTop + M.t * z}px`; const w = tip.offsetWidth, l = px * z; tip.style.left = `${l + w + 14 > fig.clientWidth ? Math.max(0, l - w - 12) : l + 12}px`; }, hide = () => { tip.hidden = true; hov.setAttribute('hidden', ''); };
    svg.addEventListener('pointermove', (e) => { const r = svg.getBoundingClientRect(), px = ((e.clientX - r.left) / r.width) * W; let best = 0; pts.forEach((p, i) => { if (Math.abs(X(p.t) - px) <= Math.abs(X(pts[best].t) - px)) best = i; }); show(best); });
    svg.addEventListener('pointerleave', () => { if (document.activeElement !== fig) hide(); }); fig.addEventListener('focus', () => { if (fig.matches(':focus-visible')) show(k); }); fig.addEventListener('blur', hide);
    fig.addEventListener('keydown', (e) => { const go = { ArrowLeft: k - 1, ArrowRight: k + 1, Home: 0, End: pts.length - 1 }[e.key]; if (go == null) return; e.preventDefault(); show(go); });
  }

  /* ---------- a stock's form ---------- */
  function startNew(i) { const pk = PRICE_KEYS[app.SP.id]?.[plainFeed(i)]; ui.edit = { id: null, index: i, into: '', name: nameOf(i).slice(0, 80), silo: true, cap: null, qty: null, alert: null, only: null, pk }; say(''); body(); ($('#stk-into') ?? $('#stk-name'))?.focus(); }
  function startEdit(id) { const b = data.bins.find((y) => y.id === id); if (!b) return; ui.edit = { id, name: b.name, silo: b.cap != null, cap: b.cap, alert: b.alert, only: b.only, live: !!b.live }; say(''); body(); $('#stk-name').focus(); }
  function editor(box) {
    const T = x(), e = ui.edit, b = e.id && data.bins.find((y) => y.id === e.id), into = data.bins.filter((y) => S.fits(y, prog())), here = e.only ?? prog(), er = e.err ?? {};
    box.innerHTML = `<h3 class="stk-h">${esc(e.id ? T.editTitle : T.newTitle)}</h3>${e.id ? '' : `<p class="stk-what"><span class="label">${esc(T.ingredient)}</span> <strong>${esc(nameOf(e.index))}</strong></p>${into.length ? select('stk-into', T.where, [['', T.whereNew], ...into.map((y) => [y.id, y.name])], e.into) : ''}`}
      ${e.into ? '' : `<div class="field wide"><label class="label" for="stk-name">${esc(T.name)}</label><input id="stk-name" class="stk-name" maxlength="80" autocomplete="off" value="${esc(e.name)}" aria-describedby="stk-name-r"><span class="range" id="stk-name-r"${er.name ? ` data-err="${esc(er.name)}"` : ''}></span></div>
      ${seg('stk-keep', T.keep, [['silo', T.silo], ['bags', T.bags]], e.silo ? 'silo' : 'bags')}<div class="grid">${e.silo ? num('stk-cap', T.cap, e.cap, 'kg', T.capHint, er.cap) : ''}${e.id ? '' : num('stk-qty', T.now, e.qty, 'kg', e.silo ? '' : T.bagHint, er.qty)}${num('stk-al', T.alert, e.alert, T.alertUsed, fill(T.alertHint, { x: plain(data.alert) }), er.alert)}</div>${e.id && !e.silo ? `<p class="note">${esc(T.bagHint)}</p>` : ''}
      ${here ? seg('stk-only', T.use, [['', T.shared], [here, fill(T.only, { x: app.progName(here) })]], e.only ?? '') : ''}`}
      ${b ? `<h3 class="stk-h">${esc(T.links)}</h3>${Object.entries(b.links).flatMap(([kin, m]) => (S.fits({ only: b.only }, app.prog(kin)) ? Object.entries(m).map(([k, n]) => `<p class="stk-link"><span>${esc(app.progName(app.prog(kin)))}: ${esc(n)}</span><button type="button" class="link" data-stk-unlink="${esc(k)}" data-kin="${esc(kin)}">${esc(T.unlink)}</button></p>`) : [])).join('') || `<p class="note">${esc(T.noLinks)}</p>`}` : ''}`;
    $('#stk-foot').innerHTML = `${e.id ? `<button type="button" class="link danger" id="stk-drop">${esc(T.remove)}</button>` : ''}<span class="grow stk-say" id="stk-say" role="status">${esc(ui.say)}</span><button type="button" class="act" id="stk-back">${esc(T.cancel)}</button><button type="submit" class="act primary">${esc(T.save)}</button>`;
    for (const k of Object.keys(er)) $({ name: '#stk-name', cap: '#stk-cap', qty: '#stk-qty', alert: '#stk-al' }[k])?.setAttribute('aria-invalid', 'true');
  }
  function keepForm() { const e = ui.edit, v = (id, kg) => { const el = $(id); return el ? (kg ? mass : parseNum)(el.value) : undefined; }; if ($('#stk-name')) e.name = $('#stk-name').value.trim(); for (const [k, id] of [['cap', '#stk-cap'], ['qty', '#stk-qty'], ['alert', '#stk-al']]) { const q = v(id, k !== 'alert'); if (q !== undefined) e[k] = q; } }
  function saveForm() {
    keepForm(); const T = x(), e = ui.edit, err = {};
    if (!e.into) {
      if (!e.name) err.name = T.badName; if (e.silo && !(e.cap > 0 && e.cap <= S.MAX_KG)) err.cap = T.badNum; if (!e.id && !(e.qty >= 0 && e.qty <= S.MAX_KG && e.qty !== null)) err.qty = T.badQty; if (e.alert != null && !(e.alert >= S.ALERT[0] && e.alert <= S.ALERT[1])) err.alert = T.badAlert;
    }
    e.err = err; if (Object.keys(err).length) { body(); $('#stk-body [aria-invalid="true"]')?.focus(); return; }
    const ok = change((d) => {
      let b = d.bins.find((y) => y.id === (e.id ?? e.into));
      if (!b) { if (e.id || e.into) return false; b = { id: S.newId(), links: {}, no: {} }; if (e.pk) b.pk = e.pk; d.bins.push(b); }
      if (!e.into) { Object.assign(b, { name: e.name, cap: e.silo ? e.cap : null, alert: e.alert ?? null, only: e.only }); if (!e.id) S.add(d, { id: S.newId(), t: Date.now(), k: 'count', d: { [b.id]: e.qty } }); }
      if (!e.id) S.link(d, b, app.kin(), keyOf(e.index), nameOf(e.index));
    });
    if (!ok) return; ui.edit = null; ui.say = T.saved; refresh();
  }
  function saveAct() {
    const T = x(), { id, k } = ui.act, el = $('#stk-kg'), v = mass(el.value), ok = typeof v === 'number' && v <= S.MAX_KG && (k === 'in' ? v > 0 : v >= 0); el.setAttribute('aria-invalid', !ok); if (!ok) { $('#stk-kg-r').dataset.err = k === 'in' ? T.badNum : T.badQty; el.focus(); return; }
    let name = ''; if (!change((d) => { const b = d.bins.find((y) => y.id === id); if (!b) return false; name = b.name; S.add(d, { id: S.newId(), t: Date.now(), k, d: { [id]: v } }); })) { refresh(); return; }
    ui.act = null; ui.say = fill(k === 'in' ? T.bought : T.counted, { x: name, a: kgs(v) }); refresh(); document.querySelector(`[data-bin="${id}"] [data-stk-act="${k}"]`)?.focus();
  }

  /* ---------- history ---------- */
  const binName = (id) => data.bins.find((b) => b.id === id)?.name ?? '';
  function log() {
    const T = x(), list = data.log.slice(-SHOWN).reverse(); if (!list.length) return `<p class="note">${esc(T.noLog)}</p>`;
    return `<p class="note">${esc(T.logNote)}${data.log.length > SHOWN ? ` ${esc(fill(T.logLast, { n: SHOWN }))}` : ''}</p><table class="data stk-log"><thead><tr><th scope="col">${esc(T.when)}</th><th scope="col">${esc(T.what)}</th><th scope="col"><span class="sr">${esc(T.remove)}</span></th></tr></thead><tbody>${list.map((e) => { const when = `${new Date(e.t).toLocaleDateString(loc())} ${new Date(e.t).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit' })}`, parts = [...Object.entries(e.d), ...Object.entries(e.v ?? {})].map(([id, v]) => `${binName(id)}, ${e.k === 'in' ? '+' : e.k === 'mix' ? '−' : ''}${kgs(v)}`).join('; ');
      return `<tr><td>${esc(when)}</td><td><strong>${esc(T.ops[e.k])}</strong>${e.k === 'mix' ? ` ${esc([e.kg ? kgs(e.kg) : '', e.sp ? app.progName(app.prog(e.sp)) : '', e.what].filter(Boolean).join(' · '))}` : ''}<small>${esc(parts)}</small></td><td class="n"><button type="button" class="icon" data-stk-del="${e.id}" aria-label="${esc(fill(T.logDel, { t: when }))}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></td></tr>`; }).join('')}</tbody></table>`;
  }

  /* ---------- the link ---------- */
  async function get(url) { // the link's rows; throws 'url', 'denied', 'html', 'empty' or 'net'
    const a = S.address(url); if (!a) throw Error('url'); let text;
    try { const r = await fetch(a.url, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(20000) }); if (!r.ok) throw Error(r.status); text = await r.text(); } catch (e) { console.warn(e); throw Error(a.kind === 'google' ? 'denied' : 'net'); }
    if (text.length > 3e6) throw Error('empty'); return S.parse(text, a.kind);
  }
  const why = (e) => (x().linkErr[e.message] ? e.message : 'net');
  let busy = false;
  async function poll(loud) { // the reading at the opening and every minute
    if (busy || !data.feed || !linked().length) return; busy = true; const f = data.feed; let err = null, lines;
    try { const { rows, typed } = await get(f.url), name = S.findCol(rows, f.name), qty = S.findCol(rows, f.qty); if (name < 0 || qty < 0) throw Error('cols'); lines = S.linesOf(rows, { name, qty }, typed ? '.' : f.dec); } catch (e) { err = why(e); }
    busy = false;
    if (!err) { let lost = 0, n = 0; const same = (d) => d.feed?.url === f.url; if (!change((d) => { if (!same(d)) return false; n = d.bins.filter((b) => b.live).length; lost = S.take(d, lines).length; })) return; if (n && lost === n) err = 'lines'; }
    failed = err; if (loud) ui.say = err ? x().linkErr[err] : x().readOk; refresh(!loud);
  }
  setInterval(() => { if (!document.hidden) poll(); }, EVERY); document.addEventListener('visibilitychange', () => { if (!document.hidden && data.feed && Date.now() - (data.feed.t ?? 0) > EVERY) poll(); });
  function link() {
    const T = x(), k = ui.link, f = data.feed;
    const head = f && !k ? `<p>${esc(fill(T.linkOn, { n: linked().length, t: lastRead() }))}</p><p class="stk-url">${esc(f.url)}</p>${failed ? `<p class="stk-bad">${esc(T.linkErr[failed])}</p>` : ''}<p class="stk-acts"><button type="button" class="act" id="stk-read">${esc(T.readNow)}</button><button type="button" class="act" id="stk-relink">${esc(T.change)}</button><button type="button" class="act" id="stk-unfeed">${esc(T.linkOff)}</button></p>`
      : `<p class="note">${esc(T.linkLead)}</p><div class="stk-get"><div class="field wide"><label class="label" for="stk-url">${esc(T.url)}</label><input id="stk-url" class="stk-name" type="url" inputmode="url" autocomplete="off" spellcheck="false" maxlength="2000" placeholder="https://docs.google.com/spreadsheets/d/…" value="${esc(k?.url ?? '')}"></div><button type="submit" class="act${k?.rows ? '' : ' primary'}"${k?.wait ? ' disabled' : ''}>${esc(k?.wait ? T.reading : T.readIt)}</button></div>
      ${k?.err ? `<p class="stk-bad" role="alert">${esc(T.linkErr[k.err] ?? k.err)}</p>` : ''}<details class="stk-how"${k?.rows ? '' : ' open'}><summary>${esc(T.formats)}</summary><ul><li>${esc(T.formatList.a)}</li><li>${esc(T.formatList.b)}</li></ul></details>${k?.rows ? linkTable() : ''}`;
    return `<h3 class="stk-h">${esc(T.linkTitle)}</h3>${head}<h3 class="stk-h">${esc(T.files)}</h3><p class="note">${esc(T.filesNote)}</p><p class="stk-acts">${inUse() ? `<button type="button" class="act" id="stk-excel">${esc(T.excel)}</button><button type="button" class="act" id="stk-exp">${esc(T.exp)}</button>` : ''}<button type="button" class="act" id="stk-imp">${esc(T.imp)}</button><input type="file" id="stk-file" accept="application/json,.json" hidden></p>${inUse() || f ? `<p><button type="button" class="link danger" id="stk-wipe">${esc(T.wipe)}</button></p>` : ''}`;
  }
  const decNow = (k) => (k.typed ? '.' : k.dec);
  function linkTable() {
    const T = x(), k = ui.link, cols = (only) => k.cols.filter(only).map((c) => [c.i, c.head || fill(T.column, { n: c.i + 1 })]);
    k.lines = S.linesOf(k.rows, { name: k.name, qty: k.qty, cap: k.cap }, decNow(k)).slice(0, 100);
    const bins = data.bins.map((b) => [b.id, b.name]);
    return `<div class="grid">${select('stk-cn', T.colName, cols((c) => c.texts), k.name)}${select('stk-cq', T.colQty, cols((c) => c.nums || c.i === k.qty), k.qty)}${select('stk-un', T.unit, ['kg', 't', 'pct'].map((u) => [u, T.units[u]]), k.unit)}${k.typed ? '' : select('stk-dec', T.dec, [[',', T.decs.comma], ['.', T.decs.point]], k.dec)}</div>
      ${k.lines.length ? `<table class="data stk-lines"><thead><tr><th scope="col">${esc(T.line)}</th><th scope="col" class="n">${esc(T.amount)}</th><th scope="col">${esc(T.goes)}</th></tr></thead><tbody>${k.lines.map((l, n) => { const kg = S.inKg(l.qty, k.unit, null); return `<tr><th scope="row">${esc(l.name)}${l.n > 1 ? `<small>${esc(fill(T.summed, { n: l.n }))}</small>` : ''}</th><td class="n fig">${esc(kg == null ? `${fmt(l.qty, 1)}%` : kgs(kg))}</td><td>${select('stk-l' + n, `${T.goes}: ${l.name}`, [['', T.skip], ...bins, ['+', T.make]], goes(l), true)}</td></tr>`; }).join('')}</tbody></table>
      ${k.no ? `<p class="stk-bad" role="alert">${esc(k.no)}</p>` : ''}<p><button type="button" class="act primary" id="stk-use">${esc(T.useLink)}</button></p>` : `<p class="stk-bad">${esc(T.linkErr.empty)}</p>`}`;
  }
  const lineKey = (l) => l.name.toLowerCase();
  function goes(l) { // the stock of a line: what the user chose, else the one already linked, else the one with a like name
    const k = ui.link; if (k.to.has(lineKey(l))) return k.to.get(lineKey(l));
    const was = data.bins.find((b) => b.live && S.sameLine(b.live.line, l.name)), d = { ...data, bins: data.bins.map((b) => ({ ...b, links: {}, no: {}, only: null, pk: undefined })) }, v = was?.id ?? S.suggest(d, null, '', '', [l.name])?.id ?? (data.bins.length ? '' : '+'), taken = v && v !== '+' && [...k.to.values()].includes(v);
    k.to.set(lineKey(l), taken ? '' : v); return k.to.get(lineKey(l));
  }
  async function readLink() {
    const url = $('#stk-url').value.trim(), k = (ui.link = { url, wait: true, to: new Map() }); body();
    try {
      const { rows, typed } = await get(url), home = app.lang === 'en' ? '.' : ',', was = data.feed?.url === url ? data.feed : null, dec = typed ? '.' : was?.dec ?? S.decimalOf(rows.flat(), home), c = S.columnsIn(rows, dec); if (ui.link !== k) return;
      if (!c.name || !c.qty) throw Error('empty'); const at = (w, d) => { const i = w ? S.findCol(rows, w) : -1; return i >= 0 ? i : d.i; };
      Object.assign(k, { rows, typed, dec, cols: c.cols, name: at(was?.name, c.name), qty: at(was?.qty, c.qty), cap: c.cap?.i }); k.unit = was?.unit ?? unitOf(k);
    } catch (e) { if (ui.link !== k) return; k.err = why(e); }
    k.wait = false; if (app.ed().open && ui.tab === 'link') { body(); ($('#stk-cn') ?? $('#stk-url'))?.focus(); }
  }
  const unitOf = (k) => { const h = k.cols.find((c) => c.i === k.qty)?.head ?? ''; return /%|percent|porcent/i.test(h) ? 'pct' : /\bton|\(t\)|\bt\b/i.test(h) ? 't' : 'kg'; };
  function useLink() {
    const T = x(), k = ui.link, pick = k.lines.map((l) => [l, goes(l)]).filter(([, v]) => v), seen = new Set(); k.no = null;
    if (!pick.length) k.no = T.pickLine;
    for (const [l, v] of pick) { const b = data.bins.find((y) => y.id === v); if (b && seen.has(v)) k.no = fill(T.twice, { x: b.name }); seen.add(v); if (k.unit === 'pct' && !(b ? b.cap : l.cap)) k.no = fill(T.pctCap, { x: b?.name ?? l.name }); }
    if (k.no) { body(); return; }
    const col = (i) => ({ i, head: (k.cols.find((c) => c.i === i)?.head ?? '').slice(0, 200) });
    if (!change((d) => {
      d.feed = { url: k.url, unit: k.unit, dec: decNow(k), name: col(k.name), qty: col(k.qty), t: null }; const on = new Map();
      for (const [l, v] of pick) { let b = d.bins.find((y) => y.id === v); if (!b) { if (v !== '+') continue; const cap = l.cap == null ? null : S.inKg(l.cap, k.unit === 'pct' ? 'kg' : k.unit); b = { id: S.newId(), name: l.name, cap, alert: null, only: null, links: {}, no: {} }; d.bins.push(b); } on.set(b.id, l.name); }
      for (const b of d.bins) { if (!on.has(b.id)) { S.unlive(d, b); continue; } b.live = { line: on.get(b.id), qty: b.live?.qty ?? 0, ref: b.live?.ref ?? 0, t: b.live?.t ?? null }; }
      S.take(d, k.lines);
    })) return;
    failed = null; ui.link = null; ui.tab = 'now'; ui.say = T.linkSaved; refresh(); $('input[name="stk-tab"]:checked')?.focus();
  }

  /* ---------- files ---------- */
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function give(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); }
  function sheets() {
    const T = x(), when = (t) => { const d = new Date(t), p = (v) => String(v).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`; }, round = (v) => +v.toPrecision(10), out = [[T.when, T.what, T.where, T.xIn, T.xOut, T.xAfter, L().animal, L().requirement]];
    const all = S.balances(data, (e, now) => { for (const [id, kg] of Object.entries(e.d)) out.push([when(e.t), T.ops[e.k], binName(id), e.k === 'in' ? round(kg) : null, e.k === 'mix' ? round(kg) : null, round(now.get(id).qty), e.sp ? app.progName(app.prog(e.sp)) : '', e.what ?? '']); for (const [id, kg] of Object.entries(e.v ?? {})) out.push([when(e.t), T.ops[e.k], `${binName(id)} (${T.byLink})`, null, round(kg), null, e.sp ? app.progName(app.prog(e.sp)) : '', e.what ?? '']); });
    return [{ name: T.xNow, rows: [[T.where, T.xUse, T.xCap, T.xQty, T.xUsed, T.xAlert, T.xState], ...data.bins.map((b) => { const q = all.get(b.id), s = S.status(data, b, q); return [b.name, useText(b), b.cap, round(q.qty), s.used == null ? null : +s.used.toFixed(1), S.limitOf(data, b), s.state === 'ok' ? T.xOk : T.states[s.state]]; })] }, { name: T.xLog, rows: out }];
  }
  async function takeFile(file) {
    const T = x(); let d = null; try { if (file.size < 1e7) { const j = JSON.parse(await file.text()); d = j?.app === 'PPFR' && j.kind === 'estoque' ? S.check(j.data) : null; } } catch { /* said below */ }
    if (!d) { say(T.impBad, true); return; } if (inUse() && !confirm(T.impAsk)) return;
    if (!change((now) => { for (const k of Object.keys(now)) delete now[k]; Object.assign(now, d); })) return;
    failed = null; ui.link = null; ui.tab = 'now'; ui.say = T.impOk; refresh(); poll();
  }

  /* ---------- events ---------- */
  document.addEventListener('click', (e) => {
    const on = (q) => e.target.closest(q), T = x();
    if (on('[data-stk-open]')) { open(); return; } if (on('#stk-reg')) { register(); return; }
    if (on('#stk-undo')) { const id = done?.id; if (change((d) => { d.log = d.log.filter((y) => y.id !== id); })) { done = null; refresh(); toast(T.undone); $('#stk-reg')?.focus(); } return; }
    const ans = on('[data-stk-yes], [data-stk-no]');
    if (ans) { const yes = 'stkYes' in ans.dataset, i = +(ans.dataset.stkYes ?? ans.dataset.stkNo); change((d) => { const b = d.bins.find((y) => y.id === ans.dataset.b); if (!b) return false; yes ? S.link(d, b, app.kin(), keyOf(i), nameOf(i)) : S.refuse(b, app.kin(), keyOf(i)); }); refresh(); return; }
    if (!on('#editor form[data-kind="stock"]')) return;
    if (on('[data-close]')) { if (app.ed().open) app.ed().close(); return; }
    const nw = on('[data-stk-new]'); if (nw) { startNew(+nw.dataset.stkNew); return; }
    const row = on('[data-bin]')?.dataset.bin, act = on('[data-stk-act]'); if (act) { ui.act = act.dataset.stkAct ? { id: row, k: act.dataset.stkAct } : null; say(''); body(); ($('#stk-kg') ?? document.querySelector(`[data-bin="${row}"] .act`))?.focus(); return; }
    const see = on('[data-stk-see]'); if (see) { ui.bin = see.dataset.stkSee; body(); document.querySelector(`[data-stk-see="${ui.bin}"]`)?.focus({ preventScroll: true }); $('#stk-plot')?.scrollIntoView({ block: 'nearest' }); return; }
    if (on('[data-stk-edit]')) { startEdit(row); return; } if (on('#stk-back')) { ui.edit = null; body(); return; }
    const un = on('[data-stk-unlink]'); if (un) { keepForm(); change((d) => { const b = d.bins.find((y) => y.id === ui.edit.id), m = b?.links[un.dataset.kin]; if (!m) return false; delete m[un.dataset.stkUnlink]; if (!Object.keys(m).length) delete b.links[un.dataset.kin]; }); refresh(); return; }
    if (on('#stk-drop')) { const id = ui.edit.id; if (confirm(fill(T.dropAsk, { x: binName(id) })) && change((d) => S.dropBin(d, id))) { ui.edit = null; refresh(); } return; }
    const del = on('[data-stk-del]'); if (del) { if (confirm(T.logAsk) && change((d) => { d.log = d.log.filter((y) => y.id !== del.dataset.stkDel); })) { ui.say = T.undone; refresh(); } return; }
    if (on('#stk-read')) { ui.say = T.reading; body(); poll(true); return; } if (on('#stk-relink')) { ui.link = { url: data.feed.url, to: new Map() }; body(); readLink(); return; } if (on('#stk-use')) { useLink(); return; }
    if (on('#stk-unfeed')) { if (confirm(T.linkOffAsk) && change((d) => { for (const b of d.bins) S.unlive(d, b); d.feed = null; })) { failed = null; ui.say = ''; refresh(); } return; }
    if (on('#stk-excel')) { FILE.write(sheets()).then((b) => give(b, `ppfr-${T.xFile}-${today()}.xlsx`)); return; }
    if (on('#stk-exp')) { give(new Blob([JSON.stringify({ app: 'PPFR', kind: 'estoque', data }, null, 1)], { type: 'application/json' }), `ppfr-${T.xFile}-${today()}.json`); return; } if (on('#stk-imp')) { $('#stk-file').click(); return; }
    if (on('#stk-wipe') && confirm(T.wipeAsk)) { try { localStorage.removeItem(KEY); } catch { /* none kept */ } data = S.empty(); failed = null; Object.assign(ui, { tab: 'now', link: null, say: '' }); refresh(); }
  });
  document.addEventListener('submit', (e) => { if (e.target.dataset?.kind !== 'stock') return; e.preventDefault(); if (ui.edit) saveForm(); else if (ui.act && ui.tab === 'now') saveAct(); else if (ui.tab === 'link' && $('#stk-url')) readLink(); });
  document.addEventListener('change', (e) => {
    const el = e.target, k = ui.link;
    if (el.name === 'stk-tab') { Object.assign(ui, { tab: el.value, act: null, link: null, say: '' }); body(); $('input[name="stk-tab"]:checked')?.focus(); }
    else if (el.name === 'stk-keep') { keepForm(); ui.edit.silo = el.value === 'silo'; ui.edit.err = null; body(); $('input[name="stk-keep"]:checked')?.focus(); }
    else if (el.name === 'stk-only') ui.edit.only = el.value || null;
    else if (el.id === 'stk-bin') { ui.bin = el.value; body(); $('#stk-bin').focus(); } else if (el.name === 'stk-days-of') { ui.days = +el.value; draw(); } else if (el.name === 'stk-as') { ui.as = el.value; draw(); }
    else if (el.id === 'stk-into') { keepForm(); ui.edit.into = el.value; body(); $('#stk-into').focus(); }
    else if (el.id === 'stk-file') { if (el.files[0]) takeFile(el.files[0]); el.value = ''; }
    else if (k?.rows && ['stk-cn', 'stk-cq', 'stk-un', 'stk-dec'].includes(el.id)) { if (el.id === 'stk-cn') { k.name = +el.value; k.to.clear(); } else if (el.id === 'stk-cq') k.qty = +el.value; else if (el.id === 'stk-un') k.unit = el.value; else { k.dec = el.value; k.cols = S.columnsIn(k.rows, k.dec).cols; } k.no = null; body(); $('#' + el.id)?.focus(); }
    else if (k?.rows && /^stk-l\d+$/.test(el.id)) { k.to.set(lineKey(k.lines[+el.id.slice(5)]), el.value); app.wholeText(el.closest('td')); }
  });
  document.addEventListener('input', (e) => {
    const el = e.target, v = parseNum(el.value);
    if (el.id === 'stk-all') { const ok = v >= S.ALERT[0] && v <= S.ALERT[1] && v !== null, r = $('#stk-all-r'); el.setAttribute('aria-invalid', !ok); r.dataset.err = ok ? '' : x().badAlert; if (ok && change((d) => { d.alert = v; })) { r.textContent = fill(x().alertLeft, { x: plain(+(100 - v).toFixed(6)) }); strip(); const all = S.balances(data), ul = $('#stk-body .stk-list'); if (ul) ul.innerHTML = [...data.bins].sort((a, b) => S.fits(b, prog()) - S.fits(a, prog())).map((b) => row(b, all.get(b.id))).join(''); } }
    else if (el.id === 'stk-days') { const ok = Number.isInteger(v) && v >= 1 && v <= 366; el.setAttribute('aria-invalid', !ok); if (ok) { const at = el.selectionStart; (app.state.mix ??= { cap: 0, step: 0, n: 0, kg: 0, days: 0 }).days = v; app.save(); mix(); const n = $('#stk-days'); n.focus(); n.setSelectionRange(at, at); } else $('#stk-reg').disabled = true; }
  });
  poll();
  return { open, mix, refresh };
}
