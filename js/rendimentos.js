// Response curves (diminishing returns), what the page loads only when wanted: the editor of a curve and, under the formula, the dose that the
// program found on it. The equations and their reading are in engine/resposta.js; the curves are kept in state.resp. `app`: what js/app.js lends.
import { equation, contentOf, perShare, faultOf, fit, STOPS, DOSES } from '../engine/resposta.js?v=20270102a';
import { bookCurve } from '../engine/fitase.js?v=20270102a';
import { enzymes, curveOf, kindOf, fixed, KINDS, SRC } from './enzimas.js?v=20270102a';
import { nice, decimals } from './extras.js?v=20270102a';
import { X as TEXT } from './rendimentos-textos.js?v=20270102a';

export function setup(app) {
  const { $, esc, fmt, auto, plain, parseNum, fill, ingName, nutName, ed } = app, x = () => TEXT[app.lang], L = () => app.t();
  const say = (t) => (app.lang === 'en' ? t : t.replace(/\./g, ',')), weight = () => (app.SP.unit === 'kg' ? 1 : 0.001), frOf = (col) => app.respCols().find((c) => c.col === col)?.fr;
  const unitOf = (c) => ({ pct: '%', gkg: 'g/kg', gt: 'g/t', act: `${c.un || 'U'}/kg`, day: `g/${x().dayU}` })[c.u];
  const inKg = (u) => (!u || /^(%|ppm|ppb|-)$/.test(u) || u.includes('/') || / de /.test(u) ? u : `${u}/kg`), units = (c, col) => { const u = inKg(app.libUnit(col)); return { content: u, supply: c.u === 'day' ? `${u.replace(/\/kg$/, '')}/${x().dayU}` : u }; };
  const { short } = app, dose = (v, c) => `${short(v)} ${unitOf(c)}`;
  // content and supply at the dose x
  function at(c, e) { const w = weight(), k = perShare(c, w), f = contentOf(c, { f: equation(e.t).f, r: e.r }, w); return { content: (v) => f(v / k), supply: (v) => (v > 0 ? f(v / k) * (v / k) * (c.u === 'day' ? w : 1) : 0) }; }

  /* ---------- the chart: what the product supplies against the dose ---------- */
  const H = 230, M = { l: 62, r: 24, t: 24, b: 44 };
  function chart(box, c, col, here) {
    const T = x(), W = Math.max(250, Math.min(620, box.clientWidth || 480)), g = at(c, c.eq[col]), name = nutName(frOf(col)), u = units(c, col), n = 80, xs = Array.from({ length: n + 1 }, (_, i) => (c.max * i) / n).concat(c.min, here > 0 && here < c.max ? [here] : []).sort((a, b) => a - b), ys = xs.map(g.supply);
    const low = Math.min(0, ...ys), high = Math.max(...ys, low + 1e-12), sy = nice((high - low) / 4), y0 = Math.floor(low / sy + 1e-9) * sy, y1 = Math.ceil(high / sy - 1e-9) * sy, sx = nice(c.max / (W < 400 ? 3 : 5));
    const X = (v) => M.l + (v / c.max) * (W - M.l - M.r), Y = (v) => H - M.b - ((v - y0) / (y1 - y0)) * (H - M.t - M.b), tick = []; for (let v = y0; v <= y1 + sy / 2; v += sy) tick.push(v); const across = []; for (let v = 0; v <= c.max * (1 + 1e-9); v += sx) across.push(v);
    const line = (a, b) => xs.flatMap((v, i) => (v >= a && v <= b ? [`${X(v).toFixed(1)},${Y(ys[i]).toFixed(1)}`] : [])).join('L'), on = here > 0 ? Math.min(here, c.max) : null, steps = [0, 1, 2, 3, 4].map((i) => c.min + ((c.max - c.min) * i) / 4);
    box.innerHTML = `<h4 class="cv-t">${esc(T.supply)}: ${esc(name)}, ${esc(u.supply)}</h4><div class="cv-plot rd-plot"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(fill(T.curveAria, { n: name, a: short(c.min), b: short(c.max), u: unitOf(c) }))}">
      ${tick.map((v) => `<line class="pc-grid" x1="${M.l}" x2="${W - M.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="pc-tick" x="${M.l - 7}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${fmt(v, decimals(sy))}</text>`).join('')}
      ${across.map((v) => `<text class="pc-tick" x="${X(v).toFixed(1)}" y="${H - M.b + 18}" text-anchor="middle">${fmt(v, decimals(sx))}</text>`).join('')}
      <text class="pc-axis" x="${(M.l + W - M.r) / 2}" y="${H - 6}" text-anchor="middle">${esc(T.dosex)}, ${esc(unitOf(c))}</text>
      <path class="cv-line rd-low" d="M${line(0, c.min)}"/><path class="cv-line rd-line" d="M${line(c.min, c.max)}"/>
      ${on ? `<circle class="pc-best" cx="${X(on).toFixed(1)}" cy="${Y(g.supply(on)).toFixed(1)}" r="5.5"/><text class="pc-label" x="${(X(on) > W * 0.6 ? X(on) - 10 : Math.min(X(on) + 10, W - 2 - T.now.length * 6.6)).toFixed(1)}" y="${(X(on) > W * 0.6 ? Math.max(12, Y(g.supply(on)) - 11) : Math.min(H - M.b - 8, Y(g.supply(on)) + 22)).toFixed(1)}" text-anchor="${X(on) > W * 0.6 ? 'end' : 'start'}">${esc(T.now)}</text>` : ''}
      <g class="pc-hover" hidden><line class="pc-cross" y1="${M.t}" y2="${H - M.b}"/><circle class="pc-dot" r="5"/></g></svg><div class="pc-tip" hidden></div></div>
      <details class="pc-table"><summary>${esc(T.table)}</summary><table class="data cv-small rd-t"><thead><tr><th scope="col" class="n">${esc(T.dosex)} <small>${esc(unitOf(c))}</small></th><th scope="col" class="n">${esc(T.colContent)} <small>${esc(u.content)}</small></th><th scope="col" class="n">${esc(T.colSupply)} <small>${esc(u.supply)}</small></th><th scope="col" class="n">${esc(T.colMore)}</th></tr></thead>
      <tbody>${steps.map((v, i) => `<tr><td class="n fig">${short(v)}</td><td class="n fig">${auto(g.content(v))}</td><td class="n fig">${auto(g.supply(v))}</td><td class="n fig">${i ? auto(g.supply(v) - g.supply(steps[i - 1])) : ''}</td></tr>`).join('')}</tbody></table></details>`;
    const svg = $('svg', box), hover = $('.pc-hover', svg), tip = $('.pc-tip', box), off = () => { hover.toggleAttribute('hidden', true); tip.hidden = true; };
    const move = (e) => {
      const q = svg.getBoundingClientRect(), v = Math.max(0, Math.min(c.max, ((((e.clientX - q.left) / q.width) * W - M.l) / (W - M.l - M.r)) * c.max)), px = X(v), py = Y(g.supply(v)); hover.toggleAttribute('hidden', false);
      for (const k of ['x1', 'x2']) $('.pc-cross', hover).setAttribute(k, px); $('.pc-dot', hover).setAttribute('cx', px); $('.pc-dot', hover).setAttribute('cy', py); tip.hidden = false;
      tip.innerHTML = `<b>${esc(dose(v, c))}</b><span>${esc(T.colSupply)}: ${auto(g.supply(v))} ${esc(u.supply)}</span><span>${esc(T.colContent)}: ${auto(g.content(v))} ${esc(u.content)}</span>`;
      const f = tip.parentNode.getBoundingClientRect(), w = tip.offsetWidth, left = q.left - f.left + (px / W) * q.width; tip.style.left = `${Math.max(0, Math.min(f.width - w, left + (left + 14 + w > f.width ? -w - 14 : 14)))}px`; tip.style.top = '4px';
    };
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', off);
  }

  /* ---------- the editor ---------- */
  let cur = null; // { at: its place in state.resp or null, index, u, un, act, min, max, r, rows: [{ col, t }], on: the row in the chart }
  const activity = (index) => { const a = app.SP.activity.col + app.SP.rowOf(index); return String(app.json.sheets.Ingredientes[a]?.[0])[0] === '=' && app.state.phytase ? app.state.phytase * 1000 : Number(app.baseCell('Ingredientes', a)) || 0; }; // broilers and hens: the person chooses the concentration of one of the products
  const book = () => (app.SP.activity ? bookCurve(app.json, app.SP, cur.index, app.respCols().map((c) => c.col), activity(cur.index)) : null);
  const rowsFrom = (eq) => Object.entries(eq).map(([col, e]) => ({ col, t: say(e.t) })).sort((a, b) => (frOf(a.col) ?? 0) - (frOf(b.col) ?? 0));
  const num = (id) => { const v = parseNum($(id)?.value); return v === null || Number.isNaN(v) ? NaN : v; };
  const inList = (index) => app.state.ingredients.some((g) => g.index === index || app.mineIng(g.index)?.z?.from === index);
  function open(k) {
    const c = k == null ? null : app.state.resp[k], cols = app.respCols(), first = (cols.find((o) => /prote[ií]n|\bPB\b|\bCP\b/i.test(nutName(o.fr))) ?? cols[0]).col;
    cur = c ? { ...structuredClone(c), of: c.index, at: k, r: Object.values(c.eq).some((e) => e.r), rows: rowsFrom(c.eq), on: 0 } : { at: null, index: 0, u: 'gkg', un: 'FTU', act: null, min: null, max: null, r: false, rows: [{ col: first, t: '' }], on: 0 };
    draw(); ed().showModal(); $(c ? '#rd-min' : '#rd-ing').focus();
  }
  function draw() {
    const T = x(), W = L(), names = app.respSources().map((i) => [i, ingName(i)]).sort((a, b) => a[1].localeCompare(b[1], app.lang)), opts = (l) => l.map(([i, n]) => `<option value="${i}"${i === cur.index ? ' selected' : ''}>${esc(n)}</option>`).join('');
    const daily = app.isDaily(app.state.set) || cur.u === 'day', field = (id, name, v, unit, more = '') => `<div class="field"><label class="label" for="${id}">${esc(name)}</label><div class="num"><input id="${id}" inputmode="decimal" value="${esc(plain(v))}" aria-describedby="${id}-r"${more}><span class="unit">${esc(unit)}</span></div><span class="range" id="${id}-r"></span></div>`;
    ed().innerHTML = `<form class="ed rd" data-kind="resp" novalidate>
      <header class="ed-head"><h2 id="ed-title">${esc(cur.at == null ? T.edNew : T.edEdit)}</h2><button type="button" class="icon" data-close aria-label="${esc(W.cancel)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
      <div class="ed-body"><p class="note">${esc(T.lead)}</p>
        <div class="field wide"><label class="label" for="rd-ing">${esc(T.ing)}</label><select id="rd-ing" aria-describedby="rd-ing-r"><option value="">${esc(T.pick)}</option><optgroup label="${esc(T.inList)}">${opts(names.filter(([i]) => inList(i)))}</optgroup><optgroup label="${esc(T.inLib)}">${opts(names.filter(([i]) => !inList(i)))}</optgroup></select><span class="range" id="rd-ing-r"></span></div>
        <div id="rd-book"></div>${origin(enzymes(app.SP).find((e) => e.key === cur.mk))}
        <div class="field wide"><label class="label" for="rd-u">${esc(T.dose)}</label><select id="rd-u">${DOSES.filter((u) => u !== 'day' || daily).map((u) => `<option value="${u}"${u === cur.u ? ' selected' : ''}>${esc(T.doses[u])}</option>`).join('')}</select></div>
        <div class="grid" id="rd-act-box"${cur.u === 'act' ? '' : ' hidden'}>${field('rd-act', T.act, cur.act, T.perG)}<div class="field"><label class="label" for="rd-un">${esc(T.un)}</label><input id="rd-un" maxlength="8" value="${esc(cur.un ?? '')}" autocomplete="off"></div></div>
        <div class="grid">${field('rd-min', T.min, cur.min, '', ' data-rd')}${field('rd-max', T.max, cur.max, '', ' data-rd')}</div>
        <p class="note">${esc(T.range)}</p>
        <div class="field wide"><span class="label" id="rd-g">${esc(T.gives)}</span><div class="seg" role="radiogroup" aria-labelledby="rd-g">${[0, 1].map((v) => `<label><input type="radio" name="rd-r" value="${v}"${!!v === !!cur.r ? ' checked' : ''}><span></span></label>`).join('')}</div></div>
        <h3 class="mine-h">${esc(T.eqs)}</h3><p class="note">${esc(T.how)}</p>
        <div id="rd-rows"></div><p class="range" id="rd-rows-r" role="alert"></p>
        <p class="rd-add"><button type="button" class="act" id="rd-add">${esc(T.addNut)}</button></p>
        <details class="ed-group rd-fit"><summary>${esc(T.fitOpen)}</summary><p class="note">${esc(T.fitLead)}</p>
          <textarea id="rd-data" rows="5" aria-label="${esc(T.fitLead)}" placeholder="500&#9;650&#10;750&#9;510&#10;1000&#9;424" spellcheck="false"></textarea>
          <div class="grid"><div class="field"><label class="label" for="rd-for">${esc(T.fitFor)}</label><select id="rd-for"></select></div><div class="field"><label class="label" for="rd-form">${esc(T.fitForm)}</label><select id="rd-form">${Object.entries(T.forms).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('')}</select></div></div>
          <p class="rd-add"><button type="button" class="act" id="rd-fit">${esc(T.fitGo)}</button> <span class="rd-msg" id="rd-fit-r" role="status"></span></p></details>
        <div class="field wide" id="rd-on-box" hidden><label class="label" for="rd-on">${esc(T.view)}</label><select id="rd-on"></select></div>
        <div id="rd-view" aria-live="off"></div>
        <label class="z-use" id="rd-use-l"><input type="checkbox" id="rd-use" checked><span>${esc(T.use)}</span></label>
      </div>
      <footer class="ed-foot">${cur.at == null ? '' : `<button type="button" class="link danger" data-del-resp="${cur.at}">${esc(W.del)}</button>`}<span class="grow"></span>
        <button type="button" class="act" data-close>${esc(W.cancel)}</button><button type="submit" class="act primary">${esc(W.saveBtn)}</button></footer></form>`;
    words(); rows(); ingredient(); app.wholeText(ed());
  }
  function ingredient() { const T = x(), b = cur.index && book(); $('#rd-book').innerHTML = b ? `<p class="rd-book"><span>${esc(T.book)}</span> <button type="button" class="act" id="rd-book-go">${esc(T.bookGo)}</button></p>` : ''; $('#rd-use-l').hidden = !cur.index || inList(cur.index) || !app.room(); }
  function words() { // what depends on the unit of the dose
    const T = x(), c = { u: cur.u, un: cur.un }; $('#rd-act-box').hidden = cur.u !== 'act'; for (const id of ['#rd-min', '#rd-max']) $(id).nextElementSibling.textContent = unitOf(c);
    const s = ed().querySelectorAll('input[name="rd-r"] + span'); s[0].textContent = T.content; s[1].textContent = cur.u === 'day' ? T.releaseDay : T.release;
  }
  function rows() {
    const T = x(), cols = app.respCols(), name = (c) => `${nutName(c.fr)}${app.libUnit(c.col) ? ` (${app.libUnit(c.col)})` : ''}`;
    $('#rd-rows').innerHTML = cur.rows.map((r, i) => `<div class="rd-row" data-i="${i}"><select data-rd-col aria-label="${esc(`${T.nut} ${i + 1}`)}">${cols.map((c) => `<option value="${c.col}"${c.col === r.col ? ' selected' : ''}>${esc(name(c))}</option>`).join('')}</select>
      <input data-rd-eq value="${esc(r.t)}" aria-label="${esc(`${T.eq}: ${nutName(frOf(r.col))}`)}" placeholder="${esc(T.eq)}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="300" aria-describedby="rd-m-${i}">
      <button type="button" class="icon" data-rd-del aria-label="${esc(`${T.remove}: ${nutName(frOf(r.col))}`)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button><p class="rd-msg" id="rd-m-${i}"></p></div>`).join('');
    app.wholeText($('#rd-rows')); update();
  }
  // What is typed, as a curve; fault: the first thing that keeps it from being saved (only shown when `strict`).
  function read(strict) {
    const T = x(), W = weight(), mark = (id, err) => { $(id).setAttribute('aria-invalid', !!err && strict); const r = $(id + '-r'); if (r) r.dataset.err = strict && err ? err : ''; return !!err; }; let fault = null; const first = (el, err) => { if (err) fault ??= el; return err; };
    first('#rd-ing', mark('#rd-ing', cur.index ? '' : T.needIng)); const act = num('#rd-act'), min = num('#rd-min'), max = num('#rd-max');
    if (cur.u === 'act') first('#rd-act', mark('#rd-act', act > 0 ? '' : T.needAct));
    const c = { index: cur.index, u: cur.u, ...(cur.mk && cur.index === cur.of ? { mk: cur.mk } : {}), ...(cur.u === 'act' ? { act, un: cur.un } : {}), min, max, eq: {} }, lowBad = !(min > 0), topBad = !lowBad && !(max > min);
    first('#rd-min', mark('#rd-min', lowBad ? T.badRange : '')); first('#rd-max', mark('#rd-max', topBad ? T.badRange : !lowBad && cur.u !== 'day' && max > perShare(c, W) * (1 + 1e-9) ? T.badWhole : ''));
    const ranged = min > 0 && max > min && (cur.u !== 'act' || act > 0), seen = new Set();
    cur.rows.forEach((r, i) => {
      const el = document.querySelector(`.rd-row[data-i="${i}"]`), input = $('[data-rd-eq]', el), out = $('.rd-msg', el); let msg = '', bad = false; r.ok = false;
      if (r.t.trim()) { try { const e = equation(r.t), u = units(c, r.col); if (seen.has(r.col)) { msg = T.twice; bad = true; } else { seen.add(r.col); const f = ranged ? faultOf(c, { f: e.f, r: cur.r }) : null; msg = f ? T.fault[f] ?? '' : ''; bad = STOPS.has(f); if (!bad) { c.eq[r.col] = { t: e.text, ...(cur.r ? { r: 1 } : {}) }; r.ok = ranged; if (ranged) { const g = at(c, c.eq[r.col]); msg = [fill(T.at, { a: auto(g.content(min)), b: auto(g.content(max)), u: u.content || '-' }), msg].filter(Boolean).join(' '); } } } } catch { msg = T.badEq; bad = true; } }
      input.setAttribute('aria-invalid', bad); out.textContent = msg; out.classList.toggle('is-bad', bad); out.classList.toggle('is-note', !bad && T.fault.rises && (msg.endsWith(T.fault.rises) || msg.endsWith(T.fault.falls))); if (bad) fault ??= input;
    });
    const none = !Object.keys(c.eq).length; $('#rd-rows-r').dataset.err = strict && none && !fault ? T.needEq : ''; if (none) fault ??= $('[data-rd-eq]') ?? '#rd-add';
    return { c, fault, ranged };
  }
  function update() {
    const { c } = read(false), i = cur.rows[cur.on]?.ok ? cur.on : cur.rows.findIndex((r) => r.ok), box = $('#rd-view'), shut = $('#rd-for'), was = shut.value, list = (on) => cur.rows.map((r, k) => (on && !r.ok ? '' : `<option value="${k}"${on && k === i ? ' selected' : ''}>${esc(nutName(frOf(r.col)))}</option>`)).join('');
    if (i >= 0) { const o = $('.pc-table', box)?.open; chart(box, c, cur.rows[i].col); if (o) $('.pc-table', box).open = true; } else box.innerHTML = '';
    shut.innerHTML = list(false); if (was && cur.rows[was]) shut.value = was; app.wholeText(shut.closest('.field'));
    $('#rd-on').innerHTML = list(true); $('#rd-on-box').hidden = cur.rows.filter((r) => r.ok).length < 2; app.wholeText($('#rd-on-box'));
  }
  function save() {
    const { c, fault } = read(true); if (fault) { (typeof fault === 'string' ? $(fault) : fault).focus(); return; }
    const list = (app.state.resp ??= []), was = cur.at == null ? null : list[cur.at]; if (was?.off) c.off = true;
    if (!c.off) for (const o of list) if (o !== was && o.index === c.index) o.off = true; // one curve at a time for each ingredient
    if (was) list[cur.at] = c; else list.push(c);
    const add = !$('#rd-use-l').hidden && $('#rd-use').checked; ed().close(); if (add) app.addIng(c.index); app.respChanged();
  }
  function fromTable() {
    const T = x(), P = $('#rd-data').value.split(/\n/).map((l) => l.trim().split(/[\t;]+|\s+/).map((v) => parseNum(v))).filter((p) => p.length > 1 && p[0] !== null && p[1] !== null && !p.slice(0, 2).some(Number.isNaN)), got = fit(P.map((p) => [p[0], p[1]]), $('#rd-form').value), out = $('#rd-fit-r'), k = +$('#rd-for').value || 0;
    out.classList.toggle('is-bad', !got); if (!got) { out.textContent = T.fitBad; $('#rd-data').focus(); return; }
    if (!cur.rows.length) cur.rows.push({ col: app.respCols()[0].col, t: '' });
    cur.rows[k].t = say(got.text); cur.on = k; const xs = P.map((p) => p[0]).filter((v) => v > 0); if (Number.isNaN(num('#rd-min'))) $('#rd-min').value = plain(Math.min(...xs)); if (Number.isNaN(num('#rd-max'))) $('#rd-max').value = plain(Math.max(...xs));
    rows(); out.textContent = fill(T.fitDone, { r: fmt(got.r2, 4) });
  }

  /* ---------- the enzymes on the market (js/enzimas.js) ---------- */
  const origin = (e) => { if (!e) return ''; const T = x(), [name, url] = SRC[e.src]; return `<p class="note">${esc(T.from[e.from])} ${esc(T.source)}: <a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a>.</p>`; };
  const unitsOf = (e) => (e.u === 'gt' ? 'g/t' : `${e.un}/kg`), titleOf = (e) => { const T = x(); return `${e.name ?? T.genericXyl}${e.days ? ` (${fill(T.days, { a: e.days[0], b: e.days[1] })})` : e.phase !== undefined ? ` (${T.phases[e.phase]})` : e.stage ? ` (${T.stages[e.stage]})` : ''}`; };
  const doseOf = (e) => (e.top ? fill(x().span, { a: short(e.d), b: short(e.top), u: unitsOf(e) }) : `${short(e.d)} ${unitsOf(e)}`);
  function market() {
    const T = x(), W = L(), list = enzymes(app.SP), kinds = KINDS.filter((k) => list.some((e) => kindOf(e) === k));
    ed().innerHTML = `<form class="ed rd" data-kind="enz" novalidate>
      <header class="ed-head"><h2 id="ed-title">${esc(T.mkTitle)}</h2><button type="button" class="icon" data-close aria-label="${esc(W.cancel)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
      <div class="ed-body"><p class="note">${esc(T.mkLead)}</p>
        <div class="field wide"><label class="label" for="mk-e">${esc(T.mkPick)}</label><select id="mk-e">${kinds.map((k) => `<optgroup label="${esc(T.kinds[k])}">${list.filter((e) => kindOf(e) === k).map((e) => `<option value="${e.key}">${esc(titleOf(e))}: ${esc(doseOf(e))}</option>`).join('')}</optgroup>`).join('')}</select></div>
        <div id="mk-about"></div><p class="note">${esc(T.mkNote)}</p></div>
      <footer class="ed-foot"><span class="grow"></span><button type="button" class="act" data-close>${esc(W.cancel)}</button><button type="submit" class="act primary">${esc(T.mkAdd)}</button></footer></form>`;
    about(); app.wholeText(ed()); ed().showModal(); $('#mk-e').focus();
  }
  const picked = () => enzymes(app.SP).find((e) => e.key === $('#mk-e').value);
  function about() { // what the one picked releases, at its smallest and its largest dose
    const T = x(), e = picked(), c = curveOf(app.SP, e, 0, 1), cols = app.respCols().filter((o) => c.eq[o.col]), two = !fixed(c), f = (o, v) => auto(equation(c.eq[o.col].t).f(v));
    $('#mk-about').innerHTML = `${e.u === 'act' ? `<div class="field"><label class="label" for="mk-act">${esc(T.act)}</label><div class="num"><input id="mk-act" inputmode="decimal" value="${esc(plain(e.act ?? null))}" aria-describedby="mk-act-r"><span class="unit">${esc(`${e.un}/g`)}</span></div><span class="range" id="mk-act-r">${esc(T.mkLabel)}</span></div>` : ''}
      <table class="data cv-small rd-t"><thead><tr><th scope="col">${esc(T.release)}</th>${(two ? [c.min, c.max] : [c.min]).map((v) => `<th scope="col" class="n">${esc(dose(v, { u: e.u, un: e.un }))}</th>`).join('')}</tr></thead><tbody>${cols.map((o) => `<tr><th scope="row">${esc(nutName(o.fr))}</th>${(two ? [c.min, c.max] : [c.min]).map((v) => `<td class="n fig">${f(o, v)} <small>${esc(units(c, o.col).supply)}</small></td>`).join('')}</tr>`).join('')}</tbody></table>
      <p class="note">${esc(two ? T.mkCurve : T.mkFixed)}</p>${origin(e)}`;
  }
  function addMarket() {
    const T = x(), e = picked(), act = e.u === 'act' ? num('#mk-act') : 1; if (!(act > 0)) { $('#mk-act').setAttribute('aria-invalid', true); $('#mk-act-r').dataset.err = T.needAct; $('#mk-act').focus(); return; }
    const list = (app.state.resp ??= []), had = list.find((c) => c.mk === e.key && app.mineIng(c.index)), inFeed = had && app.state.ingredients.find((g) => g.index === had.index);
    if (!inFeed && !app.room()) { ed().close(); app.toast(T.mkRoom); return; }
    const index = had?.index ?? app.newIng(titleOf(e)); if (index == null) { ed().close(); app.toast(L().mineFull); return; }
    const c = curveOf(app.SP, e, index, act); for (const o of list) if (o !== had && o.index === index) o.off = true;
    if (had) list[list.indexOf(had)] = c; else list.push(c);
    ed().close(); if (inFeed) delete inFeed.off; app.commitMine(); if (inFeed) app.toast(fill(T.mkThere, { x: ingName(index) })); else app.addIng(index); app.respChanged();
  }

  /* ---------- under the formula ---------- */
  const seen = {}; // the nutrient in the chart of each ingredient
  function result(r) {
    const box = $('#resp-out'); if (!box || app.last !== r || !r.s.resp?.length) return; const T = x(), { st, s } = r;
    box.innerHTML = s.resp.map((o, j) => {
      const c = o.curve, cols = Object.keys(c.eq).sort((a, b) => frOf(a) - frOf(b)), out = !(s.E[o.i] > 1e-9); if (!c.eq[seen[c.index]]) seen[c.index] = cols[0];
      const e = s.E[o.i], lo = s.model?.lo[o.i], hi = s.model?.hi[o.i], same = (a) => a > 0 && Math.abs(a - e) <= 1e-6 * e;
      const kind = (c.mk || c.maker) && o.kinds, total = r.total, need = (c.min / perShare(c, weight())) * (c.u === 'day' ? 1 : total), other = out && kind && s.resp.some((y) => y !== o && y.kinds.some((k) => kind.includes(k)) && s.E[y.i] > 1e-9);
      const note = out ? (other ? T.resOther : hi < need * (1 - 1e-9) ? T.resShort : T.resNone) : same(hi) ? T.resMax : same(lo) ? T.resMin : kind && fixed(c) ? T.resFixed : o.x >= c.max * (1 - 1e-4) ? T.resTop : o.x <= c.min * (1 + 1e-6) ? (kind ? T.resLeast : T.resLow) : T.resBest;
      const figures = `<table class="data cv-small rd-t"><thead><tr><th scope="col">${esc(T.nut)}</th><th scope="col" class="n">${esc(T.colContent)}</th><th scope="col" class="n">${esc(T.colSupply)}</th></tr></thead><tbody>${cols.map((col) => { const u = units(c, col); return `<tr><th scope="row">${esc(nutName(frOf(col)))}</th><td class="n fig">${auto(o.eq[col].content)} <small>${esc(u.content)}</small></td><td class="n fig">${auto(o.eq[col].supply)} <small>${esc(u.supply)}</small></td></tr>`; }).join('')}</tbody></table>`;
      return `<section class="rd-res"><h3 class="costs-h">${esc(T.res)}: ${esc(ingName(st.ingredients[o.i].index))}</h3><p class="cv-fact">${out ? '' : `<strong>${esc(c.u === 'pct' ? fill(T.resPct, { p: short(o.x) }) : fill(T.resDose, { x: dose([c.max, c.min].find((v) => Math.abs(v - o.x) <= 1e-4 * v) ?? o.x, c), p: auto((e / r.total) * 100) }))}</strong> `}${esc(note)}${c.maker ? ` ${esc(fill(T.resMaker, { a: short(c.min), b: dose(c.max, c) }))}` : ''}</p>
        ${cols.length > 1 ? `<div class="field cv-item"><label class="label" for="rr-${j}">${esc(T.nut)}</label><select id="rr-${j}" data-rr="${j}">${cols.map((col) => `<option value="${col}"${col === seen[c.index] ? ' selected' : ''}>${esc(nutName(frOf(col)))}</option>`).join('')}</select></div>` : ''}<div data-rr-view="${j}"></div>
        ${out ? '' : cols.length > 8 ? `<details class="pc-table"><summary>${esc(T.all)}</summary>${figures}</details>` : figures}</section>`;
    }).join('');
    app.wholeText(box); views(r);
  }
  function views(r) { r.s.resp?.forEach((o, j) => { const v = document.querySelector(`[data-rr-view="${j}"]`), was = v && $('.pc-table', v)?.open; if (!v) return; chart(v, o.curve, seen[o.curve.index], r.s.E[o.i] > 1e-9 ? o.x : 0); if (was) $('.pc-table', v).open = true; }); }
  // The rows for the spreadsheet (js/extras.js).
  function sheet(r) {
    const T = x(); return [[T.ing, T.dosex, T.colUnit, T.nut, T.eq, T.colContent, T.colUnit, T.colSupply, T.colUnit], ...r.s.resp.flatMap((o) => Object.keys(o.curve.eq).sort((a, b) => frOf(a) - frOf(b)).map((col) => { const u = units(o.curve, col), on = r.s.E[o.i] > 1e-9; return [ingName(r.st.ingredients[o.i].index), on ? +o.x.toPrecision(10) : 0, unitOf(o.curve), nutName(frOf(col)).trim(), say(o.curve.eq[col].t), on ? +o.eq[col].content.toPrecision(10) : null, u.content, on ? +o.eq[col].supply.toPrecision(10) : 0, u.supply]; }))];
  }

  /* ---------- events ---------- */
  const mine = (el) => !!el.closest?.('#editor form[data-kind="resp"]');
  document.addEventListener('change', (e) => { if (e.target.id === 'mk-e') { about(); app.wholeText($('#mk-about')); } });
  document.addEventListener('input', (e) => { if (e.target.id === 'mk-act') { e.target.setAttribute('aria-invalid', false); $('#mk-act-r').dataset.err = ''; } });
  document.addEventListener('click', (e) => {
    const on = (q) => e.target.closest(q); if (!mine(e.target)) return;
    if (on('#rd-add')) { const used = new Set(cur.rows.map((r) => r.col)), col = app.respCols().find((c) => !used.has(c.col))?.col; if (!col) return; cur.rows.push({ col, t: '' }); rows(); const l = document.querySelectorAll('[data-rd-col]'); l[l.length - 1].focus(); return; }
    const del = on('[data-rd-del]'); if (del) { cur.rows.splice(+del.closest('.rd-row').dataset.i, 1); cur.on = 0; rows(); $('#rd-add').focus(); return; }
    if (on('#rd-fit')) { fromTable(); return; }
    if (on('#rd-book-go')) { const b = book(), { at: place, index } = cur; cur = { ...b, maker: undefined, at: place, index, r: false, rows: rowsFrom(b.eq), on: 0 }; draw(); $('#rd-min').focus(); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target; if (el.dataset?.rr) { const r = app.last, o = r.s.resp[+el.dataset.rr]; seen[o.curve.index] = el.value; views(r); return; } if (!mine(el)) return;
    if (el.id === 'rd-ing') { cur.index = +el.value || 0; $('#rd-ing').setAttribute('aria-invalid', false); $('#rd-ing-r').dataset.err = ''; ingredient(); } else if (el.id === 'rd-u') { cur.u = el.value; words(); update(); } else if (el.id === 'rd-on') { cur.on = +el.value; update(); } else if (el.name === 'rd-r') { cur.r = el.value === '1'; $('#rd-form').value = cur.r ? 'exp' : 'quad'; app.wholeText($('#rd-form').closest('.field')); update(); }
    else if ('rdCol' in el.dataset) { const i = +el.closest('.rd-row').dataset.i; cur.rows[i].col = el.value; cur.on = i; update(); }
  });
  document.addEventListener('input', (e) => {
    const el = e.target; if (!mine(el)) return;
    if ('rdEq' in el.dataset) { const i = +el.closest('.rd-row').dataset.i; cur.rows[i].t = el.value; cur.on = i; $('#rd-rows-r').dataset.err = ''; update(); } else if (el.id === 'rd-un') { cur.un = el.value.trim(); words(); update(); } else if (/^rd-(min|max|act)$/.test(el.id)) { el.setAttribute('aria-invalid', false); $(`#${el.id}-r`).dataset.err = ''; update(); }
  });
  document.addEventListener('focusin', (e) => { if (!mine(e.target) || !('rdEq' in e.target.dataset)) return; const i = +e.target.closest('.rd-row').dataset.i; if (i !== cur.on) { cur.on = i; update(); } });
  let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { if (ed().open && cur && $('#rd-view')) update(); if (app.last?.s?.resp && $('[data-rr-view]')) views(app.last); }, 150); });
  return { open, save, result, sheet, market, addMarket };
}
