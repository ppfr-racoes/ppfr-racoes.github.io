// What the page loads only when it is wanted: the Curves and Phases tabs, the price list (change by %, bring from a spreadsheet) and the
// result as an Excel file. js/app.js gives it `app`: the state, the last result and the page's own ways of writing numbers and names.
import { steps, needs } from './curvas.js?v=20270102a';
import { shownLimit } from './unidade.js?v=20270102a';
import { batches } from './ficha.js?v=20270102a';
import * as FILE from './planilha.js?v=20270102a';
import { match, columnsOf, unitOf, KG } from './lista.js?v=20270102a';
import { X as TEXT } from './extras-textos.js?v=20270102a';
import { RISK_RANGE } from './zscore.js?v=20270102a';

const COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac']; // in this order always; the eye tells them apart in the usual kinds of colour blindness
export const nice = (raw) => { const mag = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].find((m) => m * mag >= raw * (1 - 1e-9)) * mag; };
export const decimals = (step) => Math.max(0, Math.min(6, -Math.floor(Math.log10(step) + 1e-9) + (/^2\.5/.test((step / 10 ** Math.floor(Math.log10(step) + 1e-9)).toPrecision(3)) ? 1 : 0)));

export function setup(app) {
  const { $, esc, fmt, auto, plain, parseNum, fill, num, trim, ingName, nutName, toast, call } = app, x = () => TEXT[app.lang], L = () => app.t();
  const costText = (r) => ({ profit: r.s.profit?.value != null, unit: r.s.profit?.value != null ? L().profitPer1000 : app.isDaily(r.set) ? L().costDay : app.costUnit(r.set), d: app.isDaily(r.set) && !app.SP.noCosts ? (app.SP.unit === 'kg' ? 3 : 4) : 2 });
  const valueOf = (p) => p.profit ?? p.cost, unitOfWay = { pct: '%', gkg: 'g/kg' }, limitText = (st) => unitOfWay[app.way(st)] ?? app.SP.unit, sign = (v, d) => app.signed(v, d);

  /* ---------- the Curves tab ---------- */
  const ui = { kind: 'price', item: {}, range: {}, mcal: false, set: null }; // what is chosen stays from one formulation to the next
  let drawing = 0;
  function items(r, kind) { // [{ id, name, q, here, a, b, k, unit, step }]; k: the figure shown for one unit of the figure varied
    const { st, s } = r, SP = app.SP, out = [], T = x();
    if (kind === 'price' || kind === 'incl') {
      const pct = (i) => (s.E[i] / r.total) * 100;
      st.ingredients.forEach((g, i) => {
        if (g.off || (kind === 'price' && !(g.cost > 0))) return;
        const amt = s.E[i] * app.figureOf(r), name = ingName(g.index), whole = r.total * app.figureOf(r);
        out.push(kind === 'price' ? { id: g.index, i, pct: pct(i), name, q: { kind, i }, here: g.cost, a: g.cost * 0.5, b: g.cost * 1.5, k: 1, unit: L().perKg }
          : { id: g.index, i, pct: pct(i), name, q: { kind, i }, here: amt, a: 0, b: Math.min(whole, amt > 0 ? amt * 1.5 : whole * 0.1), k: 1, unit: limitText(st), max: g.max, min: g.min });
      });
      return out.sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name, app.lang));
    }
    if (kind === 'need') return needs(app.json, st, r.p).map(({ fr, side, limit }) => {
      const J = num(app.cell('Formular', 'J' + fr)), raw = trim(app.cell('Formular', 'L' + fr)), m = app.meas(fr), unit = m.u.replace(/^-$/, ''), name = trim(nutName(fr));
      return { id: fr + side, name: fill(side === 'max' ? T.maxOf : side === 'both' ? T.bothOf : T.minOf, { x: name }), short: name, q: { kind, fr, side }, here: 1, a: 0.8, b: 1.2, k: (SP.shown ? app.shown(fr)[side === 'max' ? 2 : 0] : limit) * m.k, unit, tight: Math.abs(J - (s.margins?.[fr] ?? 0) - limit) <= 1e-6 * Math.max(1, limit),
        mcal: side !== 'max' && (!SP.shown || Math.abs(app.shown(fr)[0] - limit) <= 1e-9 * limit) && !app.isDaily(r.set) && !SP.herd && s.profit?.value == null && { kcal: 1, mcal: 1000 }[/^(k|m)cal\/kg/i.exec(raw)?.[0].slice(0, 4).toLowerCase()] };
    }).filter((o) => o.k > 0);
    // the figures of the form
    const add = (id, name, q, here, min, max, unit) => { if (!(typeof here === 'number' && Number.isFinite(here)) || max <= min) return; let a = Math.max(min, here * 0.7), b = Math.min(max, here > 0 ? here * 1.3 : min + (max - min) / 10); if (q.step) { a = Math.floor(a / q.step + 1e-9) * q.step; b = Math.ceil(b / q.step - 1e-9) * q.step; } out.push({ id, name, q: { kind: 'field', ...q }, here, a, b: Math.max(b, a + (q.step ? 2 * q.step : 0)), k: 1, unit, min, max }); };
    for (const f of app.CALCS[r.set]?.fields ?? []) { // the supplements' own levels are requirements: they are in the other list
      if (f.options || f.select || (SP.cvs && /^n\d/.test(f.id))) continue; const sc = f.scale || 1;
      add(f.id, f.name?.(app.lang) ?? L()[f.id], { at: 'calc', id: f.id, scale: sc, exact: f.exact, step: f.exact ? 0 : 1 / sc }, st.calc[r.set][f.id] / sc, f.min / sc, f.max / sc, { days: L().days, week: L().week }[f.unit] ?? f.unit);
    }
    const P = st.profit, R = SP.profitRange;
    if (P && R) {
      if (R.milk) { add('price', L().milkPrice, { at: 'profit', id: 'price' }, P.price, ...R.price, L().perKg); add('milk', L().milkMax, { at: 'profit', id: 'milk' }, P.milk, ...R.milk, L().kgDay); }
      else {
        add('age', L().birdAge, { at: 'profit', id: 'age', step: 1 }, P.age, ...R.age, L().days);
        for (const [id, name] of P.weight === 1 ? [['price', L().birdPrice]] : P.weight === 2 ? [['pCarcass', L().carcassPrice]] : ['breast', 'thigh', 'drum', 'wing'].map((k) => ['p' + k[0].toUpperCase() + k.slice(1), L().cutNames[k]])) add(id, name, { at: 'profit', id }, P[id], ...R.price, L().perKg);
        if (P.energy != null) add('energy', L().energyAt, { at: 'profit', id: 'energy' }, P.energy, ...R.energy, 'kcal/kg');
      }
    }
    if (app.isDaily(r.set) && !SP.noIntake && st.maxIntake > 0) add('intake', T.intake, { at: 'intake' }, st.maxIntake, ...(SP.intakeRange ?? [200, 20000]), L().amountUnitDay);
    if (st.risk && st.risk.mode !== 'none') { add('risk', T.risk, { at: 'risk' }, st.risk.p, ...RISK_RANGE, '%'); const o = out.at(-1); if (o?.id === 'risk') { o.a = Math.max(RISK_RANGE[0], 50); o.b = Math.min(RISK_RANGE[1], 95); if (o.here > o.b) o.b = o.here; } }
    return out;
  }
  const chosen = (r) => { const list = items(r, ui.kind); return { list, it: list.find((o) => String(o.id) === String(ui.item[ui.kind])) ?? (ui.kind === 'need' ? list.find((o) => o.tight && o.q.side !== 'max') : ui.kind === 'price' ? list.reduce((a, b) => (b.pct * b.here > a.pct * a.here ? b : a), list[0]) : null) ?? list[0] }; };
  const rangeKey = (it) => `${ui.kind}:${it.id}`;
  function curvesPanel(r) {
    const T = x(), kinds = ['price', 'incl', 'need', 'field', 'all'].filter((k) => k === 'all' ? items(r, 'price').some((o) => o.pct > 1e-6) : items(r, k).length);
    if (!kinds.includes(ui.kind)) ui.kind = kinds[0];
    const { list, it } = ui.kind === 'all' ? { list: [] } : chosen(r), rg = it && (ui.range[rangeKey(it)] ?? [it.a, it.b]), d = (v) => plain(+(v * it.k).toPrecision(4));
    return `<p class="legend lead">${esc(T.cvLead)}</p>
      <div class="cv-form"><div class="field"><span class="label" id="cv-k">${esc(T.kindLabel)}</span><div class="seg" role="radiogroup" aria-labelledby="cv-k">${kinds.map((k) => `<label><input type="radio" name="cv-kind" value="${k}"${k === ui.kind ? ' checked' : ''}><span>${esc(T.kinds[k])}</span></label>`).join('')}</div></div>
      ${it ? `<div class="field cv-item"><label class="label" for="cv-item">${esc(T.itemLabel[ui.kind])}</label><select id="cv-item">${list.map((o) => `<option value="${esc(o.id)}"${o === it ? ' selected' : ''}>${esc(o.pct == null ? o.name : `${o.name} · ${fmt(o.pct, o.pct < 1 && o.pct > 0 ? 2 : 1)}%`)}</option>`).join('')}</select></div>
      <div class="cv-range"><div class="field"><label class="label" for="cv-a">${esc(T.from)}</label><div class="num"><input id="cv-a" inputmode="decimal" value="${esc(d(rg[0]))}"><span class="unit">${esc(it.unit)}</span></div></div>
        <div class="field"><label class="label" for="cv-b">${esc(T.to)}</label><div class="num"><input id="cv-b" inputmode="decimal" value="${esc(d(rg[1]))}"><span class="unit">${esc(it.unit)}</span></div></div>
        <button type="button" class="act" id="cv-go">${esc(T.redo)}</button>${ui.range[rangeKey(it)] ? `<button type="button" class="link" id="cv-back">${esc(T.restore)}</button>` : ''}</div><p class="cv-err" id="cv-err" role="alert"></p>
      ${it.mcal ? `<label class="check"><input type="checkbox" id="cv-mcal"${ui.mcal ? ' checked' : ''}><span>${esc(T.perMcalShow)}</span></label>` : ''}` : ''}</div>
      <div id="cv-out" aria-live="polite"><p class="legend">${esc(T.wait)}</p></div>`;
  }
  async function curves(r) {
    const panel = $('#panel-curves'); if (!panel || app.last !== r) return;
    app.use(r); panel.innerHTML = curvesPanel(r); panel.removeAttribute('data-pending'); app.wholeText(panel); await draw(r);
  }
  function asked(r) { // the lists of points to ask for, and a name for them (the same question is not worked out twice)
    if (ui.kind === 'all') {
      const list = items(r, 'price').filter((o) => o.pct > 1e-6).sort((a, b) => b.pct * b.here - a.pct * a.here).slice(0, 5).sort((a, b) => a.i - b.i), mult = Array.from({ length: 13 }, (_, k) => +(0.7 + k * 0.05).toFixed(2));
      return { key: 'all', list, mult, sweeps: list.map((o) => ({ q: { kind: 'price', i: o.i, plain: true }, xs: mult.map((m) => (m === 1 ? o.here : o.here * m)) })) };
    }
    const { it } = chosen(r), [a, b] = ui.range[rangeKey(it)] ?? [it.a, it.b];
    return { key: `${rangeKey(it)}:${a}:${b}`, it, a, b, sweeps: [{ q: it.q, xs: steps(a, b, it.here, 25, it.q.step) }] };
  }
  async function draw(r) {
    const mine = ++drawing, k = asked(r), box = () => $('#cv-out'), T = x(); r.curves ??= new Map();
    if (!r.curves.has(k.key)) {
      if (box()) box().innerHTML = `<p class="legend">${esc(T.wait)}</p>`;
      let pts; try { pts = await call('curve', { st: r.st, sweeps: k.sweeps }); } catch (e) { console.error(e); if (mine === drawing && box()) box().innerHTML = `<p class="legend">${esc(T.fail)}</p>`; return; }
      if (!pts) return; r.curves.set(k.key, { ...k, pts });
    }
    if (mine !== drawing || app.last !== r || !box()) return;
    app.use(r); showCurve(box(), r, r.curves.get(k.key));
  }
  const withUnit = (v, u) => (u.startsWith('$') ? `$${app.lang === 'en' ? '' : ' '}${v}${u.slice(1)}` : u === '%' ? `${v}%` : `${v} ${u}`.trim()); // $ 1,10/kg; 43,0%; 6.000 g/dia
  const unitText = (it, v) => { const top = Math.max(it.here, it.b) * it.k, y = v * it.k; return withUnit(`${fmt(Math.abs(y) < top / 1e4 ? 0 : +y.toPrecision(4), decimals(nice(Math.max(1e-6, top / 200))))}`, it.unit); };
  const mcalOf = (it, p) => p.cost / ((p.content * it.mcal) / 10); // $ per 100 kg over the Mcal in 100 kg
  function view(r, c) { // one curve as the chart, the table and the spreadsheet want it: { title, series, ... }
    const T = x(), ct = costText(r);
    if (c.key === 'all') return { x: T.axAll, y: ct.unit, d: ct.d, xs: c.mult.map((m) => (m - 1) * 100), xText: (v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${fmt(Math.abs(v), 0)}%`, here: 0, ok: c.mult.map((_, j) => c.pts.every((s) => s[j].ok)), top: c.list.map((o, k) => ({ name: o.name, color: COLORS[k], ys: c.pts[k].map((p) => (p.ok ? valueOf(p) : null)) })), shares: [] };
    const { it } = c, pts = c.pts[0], mcal = ui.mcal && it.mcal, ok = pts.filter((p) => p.ok);
    // the ingredients whose share changes the most, the one that varies always among them; each keeps its place in the list
    const moved = r.st.ingredients.map((g, i) => ({ i, name: ingName(g.index), by: ok.length ? Math.max(...ok.map((p) => p.pct[i])) - Math.min(...ok.map((p) => p.pct[i])) : 0 })).filter((o) => o.by > 0.01 || (o.i === it.i && ok.some((p) => p.pct[o.i] > 1e-6))).sort((a, b) => (b.i === it.i) - (a.i === it.i) || b.by - a.by).slice(0, 5).sort((a, b) => a.i - b.i);
    const axis = { price: T.axPrice, incl: T.axIncl, need: T.axNeed, field: T.axNeed }[it.q.kind];
    return { x: fill(axis, { x: it.short ?? it.name, u: it.unit }).replace(/, $/, ''), y: mcal ? T.perMcal : ct.unit, d: mcal ? 3 : ct.d, xs: pts.map((p) => p.x * it.k), xText: (v) => unitText(it, v / it.k), here: it.here * it.k, ok: pts.map((p) => p.ok),
      top: [{ name: ct.profit ? T.profit : T.cost, color: COLORS[0], ys: pts.map((p) => (p.ok ? (mcal ? mcalOf(it, p) : valueOf(p)) : null)) }], shares: moved.map((o, k) => ({ name: o.name, color: COLORS[k], ys: pts.map((p) => (p.ok ? p.pct[o.i] : null)) })) };
  }
  function facts(r, c) { // what the curve says, in words
    const T = x(), ct = costText(r), money = (v) => withUnit(fmt(v, ct.d), ct.unit), out = [], diff = (v, ref) => `${sign(v - ref, ct.d)}; ${sign(((v - ref) / Math.abs(ref)) * 100, 1)}%`;
    if (c.key === 'all') {
      const at = c.mult.indexOf(1.1), rows = c.list.map((o, k) => ({ o, p: c.pts[k][at], b: c.pts[k][c.mult.indexOf(1)] })).filter((q) => q.p.ok && q.b.ok).map(({ o, p, b }) => ({ name: o.name, v: valueOf(p) - valueOf(b), rel: ((valueOf(p) - valueOf(b)) / Math.abs(valueOf(b))) * 100 })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v));
      return `<p class="cv-fact">${esc(T.fAll)}</p><table class="data cv-small"><thead><tr><th scope="col">${esc(L().ingredient)}</th><th scope="col" class="n">${esc(T.changes)} <small>${esc(ct.unit)}</small></th><th scope="col" class="n">%</th></tr></thead><tbody>${rows.map((q) => `<tr><th scope="row">${esc(q.name)}</th><td class="n fig">${sign(q.v, ct.d)}</td><td class="n fig">${sign(q.rel, 1)}</td></tr>`).join('')}</tbody></table>`;
    }
    const { it } = c, pts = c.pts[0], ok = pts.filter((p) => p.ok), kind = it.q.kind, u = (v) => unitText(it, v), here = pts.find((p) => p.x === it.here && p.ok), ref = here ? valueOf(here) : r.s.profit?.value ?? app.costOf(r, r.st);
    if (!ok.length) return `<ul class="cv-facts"><li>${esc(T.fNone)}</li></ul>`;
    const first = pts.indexOf(ok[0]), lastOk = pts.indexOf(ok.at(-1)), holes = lastOk - first + 1 !== ok.length;
    if (ok.length < pts.length) out.push(holes ? T.fHoles : fill(T.fRange, { a: u(ok[0].x), b: u(ok.at(-1).x) }));
    const best = ok.reduce((a, b) => ((ct.profit ? valueOf(b) > valueOf(a) + 1e-9 * Math.abs(valueOf(a)) : valueOf(b) < valueOf(a) - 1e-9 * Math.abs(valueOf(a))) ? b : a)), spread = Math.max(...ok.map(valueOf)) - Math.min(...ok.map(valueOf)), flat = spread < 0.5 * 10 ** -ct.d;
    let extra = '';
    if (kind === 'price') {
      const share = (p) => p.pct[it.i], bands = [];
      for (const p of ok) { const b = bands.at(-1); if (b && Math.abs(share(p) - b.s) <= 0.02) b.pts.push(p); else bands.push({ s: share(p), pts: [p] }); }
      if (here) out.push(share(here) > 1e-6 ? fill(T.fNowShare, { a: u(it.here), p: fmt(share(here), share(here) < 1 ? 3 : 1) }) : fill(T.fNowOut, { a: u(it.here) }));
      const gone = ok.findIndex((p) => share(p) <= 1e-6);
      if (gone > 0) out.push(fill(it.pct > 1e-6 ? T.fLeaves : T.fEnters, { a: u((ok[gone - 1].x + ok[gone].x) / 2) }));
      else if (gone < 0) out.push(bands.length === 1 ? T.fSteady : T.fStays);
      if (bands.length > 1 && bands.length <= 10) {
        const edge = (k) => (k === 0 ? ok[0].x : k === bands.length ? ok.at(-1).x : (bands[k - 1].pts.at(-1).x + bands[k].pts[0].x) / 2);
        extra = `<h4 class="cv-h">${esc(T.bands)}</h4><p class="legend lead">${esc(T.bandsNote)}</p><table class="data cv-small"><thead><tr><th scope="col">${esc(T.band)} <small>${esc(it.unit)}</small></th><th scope="col" class="n">${esc(T.share)} <small>%</small></th><th scope="col" class="n">${esc(ct.profit ? T.profit : T.costFromTo)} <small>${esc(ct.unit)}</small></th></tr></thead>
          <tbody>${bands.map((b, k) => { const vs = b.pts.map(valueOf), lo = fmt(vs[0], ct.d), hi = fmt(vs.at(-1), ct.d), in_ = here && b.pts.includes(here); return `<tr${in_ ? ' class="is-now"' : ''}><th scope="row">${fmt(edge(k), 2)}–${fmt(edge(k + 1), 2)}${in_ ? ` <span class="chip">${esc(T.now)}</span>` : ''}</th><td class="n fig">${fmt(b.s, 3)}</td><td class="n fig">${lo === hi ? lo : `${lo}–${hi}`}</td></tr>`; }).join('')}</tbody></table>`;
      }
    } else if (flat) out.push(T.fFlat);
    else if (kind === 'incl') {
      out.push(fill(ct.profit ? T.fBestInclProfit : T.fBestInclCost, { a: u(best.x), c: money(valueOf(best)) }));
      if (pts[0].x === 0 && it.here > 0) out.push(pts[0].ok ? fill(T.fWithout, { c: money(valueOf(pts[0])), d: diff(valueOf(pts[0]), ref) }) : T.fNeeds);
      const m = it.max; if (m < pts.at(-1).x - 1e-9 && m > 0 && m >= pts[0].x) out.push(fill(T.fLimit, { a: u(m) }));
    } else {
      if (kind === 'field') out.push(fill(ct.profit ? T.fBestProfit : T.fBestCost, { a: u(best.x), c: money(valueOf(best)) }));
      for (const p of [ok[0], ok.at(-1)]) if (p !== here && (kind !== 'field' || Math.abs(valueOf(p) - valueOf(best)) > 0.5 * 10 ** -ct.d)) out.push(fill(T.fEnd, { a: u(p.x), c: money(valueOf(p)), d: diff(valueOf(p), ref) }));
      if (it.mcal) { const b = ok.reduce((a, q) => (mcalOf(it, q) < mcalOf(it, a) ? q : a)); out.push(fill(T.fMcal, { a: u(b.x), c: fmt(mcalOf(it, b), 3) })); }
    }
    return `<ul class="cv-facts">${out.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>${extra}`;
  }
  const M = { l: 62, r: 14, t: 12, b: 44 };
  function plot(v, series, W, H, yTitle, d, fromZero) { // -> { svg, X, Y }
    const xs = v.xs, x0 = xs[0], x1 = xs.at(-1), all = series.flatMap((s) => s.ys.filter((y) => y != null)); let y0 = fromZero ? 0 : Math.min(...all), y1 = Math.max(...all);
    if (!all.length) { y0 = 0; y1 = 1; } if (y1 - y0 < 1e-9 * Math.max(1, Math.abs(y1))) { const p = Math.abs(y1) * 0.05 || 1; y0 = fromZero ? 0 : y0 - p; y1 += p; }
    const st = nice((y1 - y0) / 4); y0 = Math.floor(y0 / st + 1e-9) * st; y1 = Math.ceil(y1 / st - 1e-9) * st;
    const X = (q) => M.l + ((q - x0) / (x1 - x0)) * (W - M.l - M.r), Y = (q) => H - M.b - ((q - y0) / (y1 - y0)) * (H - M.t - M.b), xt = nice((x1 - x0) / Math.max(3, Math.floor((W - M.l - M.r) / 80))), dy = Math.min(d, decimals(st)) || decimals(st), bits = [];
    // where there is no formula: from the last value that has one to the next
    for (let k = 0; k < xs.length; k++) if (!v.ok[k]) { let j = k; while (j + 1 < xs.length && !v.ok[j + 1]) j++; const a = X(k ? (xs[k - 1] + xs[k]) / 2 : x0), b = X(j + 1 < xs.length ? (xs[j] + xs[j + 1]) / 2 : x1); bits.push(`<rect class="cv-no" x="${a.toFixed(1)}" y="${M.t}" width="${Math.max(1, b - a).toFixed(1)}" height="${H - M.t - M.b}"/>`); if (b - a > 128 && !fromZero) bits.push(`<text class="pc-tick" x="${((a + b) / 2).toFixed(1)}" y="${M.t + 18}" text-anchor="middle">${esc(x().noFeed)}</text>`); k = j; }
    for (let q = y0; q <= y1 + st / 2; q += st) bits.push(`<line class="pc-grid" x1="${M.l}" x2="${W - M.r}" y1="${Y(q).toFixed(1)}" y2="${Y(q).toFixed(1)}"/><text class="pc-tick" x="${M.l - 8}" y="${(Y(q) + 4).toFixed(1)}" text-anchor="end">${fmt(Math.abs(q) < st / 1e6 ? 0 : q, dy)}</text>`);
    for (let q = Math.ceil(x0 / xt - 1e-9) * xt; q <= x1 + xt * 1e-6; q += xt) bits.push(`<text class="pc-tick" x="${X(q).toFixed(1)}" y="${H - M.b + 18}" text-anchor="middle">${fmt(Math.abs(q) < xt / 1e6 ? 0 : q, decimals(xt))}</text>`);
    if (v.here >= x0 && v.here <= x1) bits.push(`<line class="cv-here" x1="${X(v.here).toFixed(1)}" x2="${X(v.here).toFixed(1)}" y1="${M.t}" y2="${H - M.b}"/>`);
    for (const s of series) { let pen = false; const path = s.ys.map((y, k) => { if (y == null) { pen = false; return ''; } const c = `${pen ? 'L' : 'M'}${X(xs[k]).toFixed(1)},${Y(y).toFixed(1)}`; pen = true; return c; }).join(''); bits.push(`<path class="cv-line" style="stroke:${s.color}" d="${path}"/>`); }
    const at = xs.findIndex((q) => Math.abs(q - v.here) <= 1e-9 * Math.max(1, Math.abs(q)));
    if (at >= 0) for (const s of series) if (s.ys[at] != null && (series.length === 1 || v.top !== series)) bits.push(`<circle class="cv-now" style="fill:${s.color}" cx="${X(xs[at]).toFixed(1)}" cy="${Y(s.ys[at]).toFixed(1)}" r="4.5"/>`);
    if (at >= 0 && !fromZero) { const right = X(v.here) > W * 0.7, y = series[0].ys[at] == null || series.length > 1 ? M.t + 14 : Math.max(M.t + 14, Y(series[0].ys[at]) - 12); bits.push(`<text class="pc-label" x="${(X(v.here) + (right ? -9 : 9)).toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${right ? 'end' : 'start'}">${esc(x().now)}</text>`); }
    bits.push(`<g class="pc-hover" hidden><line class="pc-cross" y1="${M.t}" y2="${H - M.b}"/>${series.map((s) => `<circle class="cv-dot" style="stroke:${s.color}" r="5"/>`).join('')}</g>`);
    return { svg: `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${bits.join('')}<rect class="pc-hit" x="${M.l}" y="${M.t}" width="${W - M.l - M.r}" height="${H - M.t - M.b}"/></svg>`, X, Y, title: yTitle };
  }
  const legend = (series) => (series.length > 1 ? `<ul class="cv-legend">${series.map((s) => `<li><i style="background:${s.color}" aria-hidden="true"></i>${esc(s.name)}</li>`).join('')}</ul>` : '');
  let shown = null; // the chart on the page: redrawn when the width changes
  function showCurve(box, r, c) {
    const v = view(r, c), T = x(), ct = costText(r); shown = { r, c };
    const W = Math.round(Math.max(270, Math.min(760, box.clientWidth || 640))), a = plot(v, v.top, W, c.key === 'all' ? 300 : 230, v.y, v.d, false), b = v.shares.length ? plot(v, v.shares, W, 230, T.shares, 1, true) : null, at = v.xs.findIndex((q) => Math.abs(q - v.here) <= 1e-9 * Math.max(1, Math.abs(q)));
    const say = fill(T.costA, { k: ct.profit ? T.profit : T.cost, x: v.x, a: v.xText(v.here), c: at >= 0 && v.top[0].ys[at] != null ? withUnit(fmt(v.top[0].ys[at], v.d), v.y) : '–' });
    const table = `<details class="pc-table"><summary>${esc(T.table)}</summary><div class="cv-scroll"><table class="data"><thead><tr><th scope="col" class="n">${esc(v.x)}</th>${v.top.map((s) => `<th scope="col" class="n">${esc(v.top.length > 1 ? s.name : v.y)}</th>`).join('')}${v.shares.map((s) => `<th scope="col" class="n">${esc(s.name)} <small>%</small></th>`).join('')}</tr></thead>
      <tbody>${v.xs.map((q, k) => `<tr${k === at ? ' class="is-now"' : ''}><td class="n fig">${esc(c.key === 'all' ? v.xText(q) : fmt(+q.toPrecision(5), decimals(nice(Math.max(1e-6, Math.abs(q) / 500)))))}</td>${v.ok[k] || c.key === 'all' ? [...v.top.map((s) => [s, v.d]), ...v.shares.map((s) => [s, 2])].map(([s, d]) => `<td class="n fig">${s.ys[k] == null ? '–' : fmt(s.ys[k], d)}</td>`).join('') : `<td class="never" colspan="${v.top.length + v.shares.length}">${esc(T.noFeed)}</td>`}</tr>`).join('')}</tbody></table></div></details>`;
    box.innerHTML = `${facts(r, c)}<figure class="cv" tabindex="0" role="img" aria-label="${esc(`${say} ${T.keys}`)}">
      <figcaption class="cv-t">${esc(a.title)}</figcaption>${legend(v.top)}<div class="cv-plot">${a.svg}</div>${b ? `<figcaption class="cv-t">${esc(b.title)}</figcaption>${legend(v.shares)}<div class="cv-plot">${b.svg}</div>` : ''}
      <p class="cv-x">${esc(v.x)}</p><div class="pc-tip" hidden></div></figure>${table}`;
    const fig = $('.cv', box), svgs = [...fig.querySelectorAll('svg')], parts = [[a, v.top], ...(b ? [[b, v.shares]] : [])], tip = $('.pc-tip', fig); let k = Math.max(0, at);
    const show = (n, on = 0) => {
      k = n; const px = a.X(v.xs[n]);
      parts.forEach(([p, series], j) => { const g = $('.pc-hover', svgs[j]); g.toggleAttribute('hidden', false); $('.pc-cross', g).setAttribute('x1', px); $('.pc-cross', g).setAttribute('x2', px); g.querySelectorAll('.cv-dot').forEach((o, z) => { const y = series[z].ys[n]; o.style.display = y == null ? 'none' : ''; if (y != null) { o.setAttribute('cx', px); o.setAttribute('cy', p.Y(y)); } }); });
      tip.innerHTML = `<b>${esc(v.xText(v.xs[n]))}</b>${v.ok[n] || c.key === 'all' ? [...v.top.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}: ${s.ys[n] == null ? '–' : fmt(s.ys[n], v.d)}</span>`), ...v.shares.map((s) => `<span><i style="background:${s.color}"></i>${esc(s.name)}: ${fmt(s.ys[n], 2)}%</span>`)].join('') : `<span>${esc(T.noFeed)}</span>`}`;
      tip.hidden = false; const f = fig.getBoundingClientRect(), s = svgs[on].getBoundingClientRect(), w = tip.offsetWidth, left = s.left - f.left + (px / W) * s.width; tip.style.left = `${Math.max(0, Math.min(f.width - w, left + (left + 14 + w > f.width ? -w - 14 : 14)))}px`; tip.style.top = `${s.top - f.top + 14}px`;
    };
    const hide = () => { tip.hidden = true; svgs.forEach((s) => $('.pc-hover', s).toggleAttribute('hidden', true)); };
    svgs.forEach((svg, on) => { const move = (e) => { const q = svg.getBoundingClientRect(), px = ((e.clientX - q.left) / q.width) * W; show(v.xs.reduce((m, z, j) => (Math.abs(a.X(z) - px) < Math.abs(a.X(v.xs[m]) - px) ? j : m), 0), on); }; svg.addEventListener('pointermove', move); svg.addEventListener('pointerdown', move); svg.addEventListener('pointerleave', hide); });
    fig.addEventListener('keydown', (e) => { const n = { ArrowLeft: k - 1, ArrowRight: k + 1, Home: 0, End: v.xs.length - 1 }[e.key]; if (e.key === 'Escape') hide(); if (n === undefined) return; e.preventDefault(); show(Math.max(0, Math.min(v.xs.length - 1, n))); });
    fig.addEventListener('blur', hide);
  }
  let wait; addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { const box = $('#cv-out'); if (box?.clientWidth && shown && app.last === shown.r && $('.cv', box)) { const open = $('.pc-table', box)?.open; app.use(shown.r); showCurve(box, shown.r, shown.c); if (open) $('.pc-table', box).open = true; } }, 150); });
  function takeRange(r) {
    const { it } = chosen(r), A = $('#cv-a'), B = $('#cv-b'), a = parseNum(A.value), b = parseNum(B.value), low = it.q.kind === 'field' ? it.min : 0, high = it.q.kind === 'field' ? it.max : it.q.kind === 'incl' ? r.total * app.figureOf(r) : Infinity;
    const bad = [!(a >= low - 1e-9) || (it.q.kind === 'need' && !(a > 0)), !(b > a) || b > high * (1 + 1e-9)]; [A, B].forEach((el, k) => el.setAttribute('aria-invalid', bad[k]));
    $('#cv-err').textContent = bad.some(Boolean) ? x().badRange + (it.q.kind === 'field' || it.q.kind === 'incl' ? ` (${unitText(it, low)} – ${unitText(it, high)})` : '') : '';
    if (bad.some(Boolean)) return (bad[0] ? A : B).focus();
    ui.range[rangeKey(it)] = [a / it.k, b / it.k]; curves(r).then(() => $('#cv-go')?.focus());
  }

  /* ---------- the Phases tab ---------- */
  const plan = () => (app.state.plan ??= { animals: 1, feed: {}, pick: {} }), few = 8;
  const groupNow = () => app.GROUPS.find((g) => g.id === ph.group) ?? app.groupOf(app.last.set), ph = { group: null, set: null };
  function picked(g) { const was = plan().pick[g.id]?.filter((c) => g.cols.includes(c)); if (was) return was; const at = g.cols.indexOf(app.last.set), from = Math.max(0, Math.min(g.cols.length - few, at - few + 1)); return g.cols.slice(from, from + few); }
  const modeOf = (set) => (app.SP.cvs || app.SP.profitRange ? null : app.isDaily(set) ? 'days' : 'feed');
  const setName = (c) => app.setName(c);
  async function phases(r) {
    const panel = $('#panel-phases'); if (!panel || app.last !== r) return; if (ph.set !== r.set) { ph.set = r.set; ph.group = app.groupOf(r.set).id; }
    app.use(r); const T = x(), g = groupNow(), sets = g.cols.filter((c) => picked(g).includes(c)), key = sets.join(); r.phases ??= new Map(); panel.removeAttribute('data-pending');
    panel.innerHTML = `<p class="legend lead">${esc(T.phLead)}</p><div class="field"><label class="label" for="ph-group">${esc(T.phGroup)}</label><select id="ph-group">${app.GROUPS.map((q) => `<option value="${esc(q.id)}"${q === g ? ' selected' : ''}>${esc(L().g[q.id])}</option>`).join('')}</select></div>
      ${g.cols.length > 1 ? `<details class="ph-pick"${ph.open ? ' open' : ''}><summary>${esc(T.phPick)}: ${sets.length}/${g.cols.length}</summary><div class="ph-list">${g.cols.map((c) => `<label class="check"><input type="checkbox" data-ph="${esc(c)}"${sets.includes(c) ? ' checked' : ''}><span>${esc(setName(c))}</span></label>`).join('')}</div><p><button type="button" class="link" data-ph-all="1">${esc(T.phAll)}</button> <button type="button" class="link" data-ph-all="0">${esc(T.phNone)}</button></p></details>` : ''}
      <div id="ph-out" aria-live="polite"><p class="legend">${esc(sets.length ? T.wait : T.phNothing)}</p></div>`;
    app.wholeText(panel); if (!sets.length) return;
    const day = (r.s.resp ?? []).filter((o) => o.curve.u === 'day'); if (day.length && !sets.every((c) => app.isDaily(c))) { $('#ph-out').innerHTML = `<p class="legend">${esc(fill(L().respDay, { x: day.map((o) => ingName(r.st.ingredients[o.i].index)).join(', ') }))}</p>`; return; }
    if (!r.phases.has(key)) { let got; try { got = await call('phases', { st: r.st, sets }); } catch (e) { console.error(e); const o = $('#ph-out'); if (o && app.last === r) o.innerHTML = `<p class="legend">${esc(T.fail)}</p>`; return; } if (!got) return; r.phases.set(key, got); }
    const out = $('#ph-out'); if (!out || app.last !== r || groupNow() !== g || g.cols.filter((c) => picked(g).includes(c)).join() !== key) return;
    app.use(r); r.phaseNow = r.phases.get(key); out.innerHTML = phaseTables(r, r.phaseNow); totals(r);
  }
  function phaseTables(r, list) {
    const T = x(), ct = costText({ ...r, set: list[0].set }), mode = modeOf(list[0].set), rows = shareRows(list);
    return `<h3 class="costs-h">${esc(T.phCosts)}</h3>${mode ? `<p class="legend lead">${esc(mode === 'feed' ? T.phFeedNote : T.phDaysNote)}</p>` : ''}
      <table class="data ph-t"><thead><tr><th scope="col">${esc(T.phName)}</th><th scope="col" class="n">${esc(ct.unit)}</th>${mode ? `<th scope="col" class="n">${esc(mode === 'feed' ? T.phFeed : T.phDays)}${mode === 'feed' ? ' <small>kg</small>' : ''}</th><th scope="col" class="n">${esc(T.phAnimal)} <small>$</small></th>` : ''}</tr></thead>
      <tbody>${list.map((p) => `<tr${p.set === r.set ? ' class="is-now"' : ''}><th scope="row">${esc(setName(p.set))}${p.set === r.set ? ` <span class="chip">${esc(T.phNow)}</span>` : ` <button type="button" class="link" data-ph-open="${esc(p.set)}" aria-label="${esc(`${T.phOpen}: ${setName(p.set)}`)}">${esc(T.phOpen)}</button>`}</th>
        ${p.ok ? `<td class="n fig prov">${fmt(valueOf(p), ct.d)}</td>${mode ? `<td class="n"><input class="ph-in" inputmode="decimal" data-ph-feed="${esc(p.set)}" value="${esc(plain(plan().feed[p.set]))}" aria-label="${esc(`${mode === 'feed' ? T.phFeed + ', kg' : T.phDays}: ${setName(p.set)}`)}"></td><td class="n fig" data-ph-cost="${esc(p.set)}"></td>` : ''}` : `<td class="n never" colspan="${mode ? 3 : 1}">${esc(T.phNoFeed)}</td>`}</tr>`).join('')}</tbody>
      ${mode ? `<tfoot><tr><th scope="row">${esc(T.phTotal)}</th><td></td><td class="n fig" id="ph-sum-a"></td><td class="n fig" id="ph-sum"></td></tr></tfoot>` : ''}</table>
      <div id="ph-buy"></div>
      <h3 class="costs-h">${esc(T.phFormulas)} <small>${esc(T.phInPct)}</small></h3>
      <div class="cv-scroll"><table class="data ph-f"><thead><tr><th scope="col">${esc(L().ingredient)}</th>${list.map((p) => `<th scope="col" class="n${p.set === r.set ? ' is-now' : ''}">${esc(setName(p.set))}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((o) => `<tr><th scope="row">${esc(ingName(o.index))}</th>${o.v.map((v, k) => `<td class="n fig${list[k].set === r.set ? ' is-now' : ''}">${v == null ? '–' : v > 1e-9 ? fmt(v, v < 0.1 ? 3 : 2) : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  const shareRows = (list) => [...new Set(list.flatMap((p) => p.index))].map((index) => ({ index, v: list.map((p) => (p.ok ? p.index.reduce((t, q, k) => t + (q === index ? p.pct[k] : 0), 0) : null)) })).filter((o) => o.v.some((v) => v > 1e-9)).sort((a, b) => Math.max(...b.v) - Math.max(...a.v));
  function sums(r, list) { // the cost and the feed of each phase for one animal, and the kg of each ingredient
    const mode = modeOf(list[0].set), per = app.SP.unit === 'kg' ? 1 : 1000, F = plan().feed, buy = new Map();
    const rows = list.map((p) => { const n = F[p.set]; if (!p.ok || !(n > 0) || !mode) return { p, kg: 0, cost: null }; const kg = mode === 'feed' ? n : (p.total / per) * n; p.index.forEach((q, k) => { if (p.pct[k] > 1e-9) buy.set(q, (buy.get(q) ?? 0) + (kg * p.pct[k]) / 100); }); return { p, n, kg, cost: mode === 'feed' ? (p.cost / 100) * n : p.cost * n }; });
    return { rows, kg: rows.reduce((t, o) => t + o.kg, 0), cost: rows.reduce((t, o) => t + (o.cost ?? 0), 0), days: rows.reduce((t, o) => t + (o.n ?? 0), 0), buy: [...buy].sort((a, b) => b[1] - a[1]), mode };
  }
  function totals(r) {
    const T = x(), list = r.phaseNow, box = $('#ph-buy'); if (!list || !box) return; const t = sums(r, list), n = plan().animals > 0 ? plan().animals : 1, price = new Map(r.st.ingredients.map((g) => [g.index, g.cost])); if (!t.mode) return;
    for (const o of t.rows) { const c = document.querySelector(`[data-ph-cost="${CSS.escape(o.p.set)}"]`); if (c) c.textContent = o.cost == null ? '' : fmt(o.cost, o.cost < 1 ? 3 : 2); }
    $('#ph-sum').textContent = t.cost ? fmt(t.cost, 2) : ''; $('#ph-sum-a').textContent = t.kg ? fmt(t.mode === 'feed' ? t.kg : t.days, t.mode === 'feed' ? 2 : 0).replace(/[.,]?0+$/, (m) => (/[.,]/.test(m) ? '' : m)) : '';
    const keep = document.activeElement?.id === 'ph-n'; if (keep && t.kg) { const b = $('#ph-buy-t'); if (b) b.innerHTML = buyRows(t, n, price); return; }
    box.innerHTML = t.kg ? `<h3 class="costs-h">${esc(T.phBuy)}</h3><div class="field inline"><label class="label" for="ph-n">${esc(T.phAnimals)}</label><div class="num"><input id="ph-n" inputmode="decimal" value="${esc(plain(n))}"><span class="unit">${esc(T.phAnimalsU)}</span></div></div>
      <table class="data" ><thead><tr><th scope="col">${esc(L().ingredient)}</th><th scope="col" class="n">kg</th><th scope="col" class="n">$</th></tr></thead><tbody id="ph-buy-t">${buyRows(t, n, price)}</tbody></table>` : '';
  }
  const buyRows = (t, n, price) => t.buy.map(([q, kg]) => `<tr><th scope="row">${esc(ingName(q))}</th><td class="n fig">${fmt(kg * n, kg * n < 10 ? 3 : 1)}</td><td class="n fig">${fmt(kg * n * (price.get(q) ?? 0), 2)}</td></tr>`).join('') + `<tr class="ph-sum"><th scope="row">${esc(x().phTotal)}</th><td class="n fig">${fmt(t.kg * n, 1)}</td><td class="n fig">${fmt(t.buy.reduce((s, [q, kg]) => s + kg * n * (price.get(q) ?? 0), 0), 2)}</td></tr>`;

  /* ---------- the price list ---------- */
  const pr = { mode: 'pct', by: null, off: new Set(), sheets: null, sheet: 0, rows: null, cols: null, unit: 'kg', name: null, price: null, found: [], use: new Set(), text: '' };
  const number = (v, point) => { // a cell or a piece of text as a number; NaN when it is not one
    if (typeof v === 'number') return v; const s = String(v ?? '').replace(/−/g, '-').replace(/^\s*(R\$|US\$|U\$S|\$|€)\s*/i, '').trim(); if (!s || !/^-?[\d.,\s]+$/.test(s)) return NaN;
    if (point) return Number(s); if (app.lang !== 'en' && /^-?\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, '')); const n = parseNum(s); return n === null ? NaN : n;
  };
  const wanted = () => app.state.ingredients.map((g, i) => ({ i, names: ['pt', 'en', 'es'].map((l) => ingName(g.index, l)) }));
  const cents = (v) => (v >= 0.1 ? Math.round(v * 100) / 100 : +v.toPrecision(2)); // a price has cents; the smallest ones keep two figures
  function openPrices() {
    const T = x(); Object.assign(pr, { by: null, off: new Set(), rows: null, sheets: null, found: [], use: new Set(), text: '', fname: '' }); // each time from the beginning
    app.ed().innerHTML = `<form class="ed" data-kind="prices" novalidate><header class="ed-head"><h2 id="ed-title">${esc(T.prTitle)}</h2><button type="button" class="icon" data-close aria-label="${esc(T.prCancel)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
      <div class="ed-body"><div class="pr-top"><div class="seg" role="radiogroup" aria-label="${esc(T.prTitle)}">${[['pct', T.prPct], ['file', T.prFile]].map(([k, s]) => `<label><input type="radio" name="pr-mode" value="${k}"${k === pr.mode ? ' checked' : ''}><span>${esc(s)}</span></label>`).join('')}</div>
        <button type="button" class="act" id="pr-list"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.8 7L8 10.2 11.2 7M2.5 13.5h11"/></svg>${esc(T.prList)}</button></div><div id="pr-body"></div></div>
      <footer class="ed-foot"><span class="grow"></span><button type="button" class="act" data-close>${esc(T.prCancel)}</button><button type="submit" class="act primary" id="pr-go">${esc(T.prApply)}</button></footer></form>`;
    pricesBody(); if (!app.ed().open) app.ed().showModal(); $(pr.mode === 'pct' ? '#pr-by' : '#pr-choose')?.focus();
  }
  function pricesBody() {
    const T = x(), box = $('#pr-body');
    box.innerHTML = pr.mode === 'pct' ? `<div class="field"><label class="label" for="pr-by">${esc(T.prBy)}</label><div class="num"><input id="pr-by" inputmode="text" autocomplete="off" value="${esc(plain(pr.by))}" aria-describedby="pr-by-r"><span class="unit">%</span></div><span class="range" id="pr-by-r">${esc(T.prByHint)}</span></div><div id="pr-out"></div>`
      : `<p class="note">${esc(T.prLead)} ${esc(T.prListNote)}</p><p class="pr-file"><button type="button" class="act" id="pr-choose">${esc(T.prChoose)}</button> <span id="pr-fname">${esc(pr.fname ?? '')}</span><input type="file" id="pr-file" accept=".xlsx,.xlsm,.csv,.txt,.tsv,.xls" hidden></p>
        <div class="field"><label class="label" for="pr-text">${esc(T.prPaste)}</label><textarea id="pr-text" rows="4" placeholder="${esc(T.prPasteEx)}">${esc(pr.text)}</textarea></div><div id="pr-out" aria-live="polite"></div>`;
    pricesList();
  }
  function changes() { // what applying would do: [{ i, now, next, from, sure }]
    if (pr.mode === 'pct') return app.state.ingredients.map((g, i) => ({ i, now: g.cost, next: g.cost > 0 && pr.by ? cents(g.cost * (1 + pr.by / 100)) : g.cost, sure: true })).filter((o) => o.now > 0);
    return pr.found;
  }
  const uses = (o) => (pr.mode === 'pct' ? !pr.off.has(o.i) : pr.use.has(o.i));
  function pricesList() {
    const T = x(), out = $('#pr-out'), list = changes(), file = pr.mode === 'file'; if (!out) return;
    const letter = (i) => (i > 25 ? String.fromCharCode(64 + Math.floor(i / 26)) : '') + String.fromCharCode(65 + (i % 26)), pickCol = (id, name, now, only) => `<div class="field"><label class="label" for="${id}">${esc(name)}</label><select id="${id}">${pr.cols.filter((c) => !only || c.nums || c.i === now).map((c) => `<option value="${c.i}"${c.i === now ? ' selected' : ''}>${esc(fill(T.prColumn, { l: letter(c.i), x: c.text.slice(0, 40) }))}</option>`).join('')}</select></div>`;
    const top = file && pr.rows ? `<div class="grid pr-cols">${pr.sheets.length > 1 ? `<div class="field"><label class="label" for="pr-sheet">${esc(T.prSheet)}</label><select id="pr-sheet">${pr.sheets.map((s, k) => `<option value="${k}"${k === pr.sheet ? ' selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div>` : ''}${pickCol('pr-name', T.prName, pr.name)}${pickCol('pr-price', T.prPrice, pr.price, true)}
      <div class="field"><label class="label" for="pr-unit">${esc(T.prUnit)}</label><select id="pr-unit">${Object.keys(KG).map((k) => `<option value="${k}"${k === pr.unit ? ' selected' : ''}>${esc(T.prUnits[k])}</option>`).join('')}</select></div></div>` : '';
    const miss = file && pr.rows ? app.state.ingredients.filter((_, i) => !list.some((o) => o.i === i)) : [];
    out.innerHTML = file && !pr.rows ? '' : `${top}${list.length ? `<p class="note">${esc(file ? T.prFound : T.prWhich)} <button type="button" class="link" data-pr-all="1">${esc(T.prAll)}</button> <button type="button" class="link" data-pr-all="0">${esc(T.prNone)}</button></p>
      <table class="data pr-t"><thead><tr><th scope="col">${esc(L().ingredient)} <small>${esc(L().perKg)}</small></th><th scope="col" class="n">${esc(T.prNow)}</th><th scope="col" class="n">${esc(T.prNew)}</th></tr></thead><tbody>${list.map((o) => `<tr><th scope="row"><label class="check"><input type="checkbox" data-pr-use="${o.i}"${uses(o) ? ' checked' : ''}><span>${esc(ingName(app.state.ingredients[o.i].index))}${o.from ? `<small>${esc(fill(T.prIn, { x: o.from }))}</small>` : ''}</span></label></th><td class="n fig">${o.now == null ? '–' : esc(+o.now.toFixed(2) === o.now ? fmt(o.now, 2) : plain(o.now))}</td><td class="n fig"><strong data-pr-new="${o.i}">${esc(priceText(o.next))}</strong></td></tr>`).join('')}</tbody></table>` : file ? `<p class="note"><strong>${esc(T.prNoneFound)}</strong></p>` : ''}
      ${miss.length && list.length ? `<p class="note"><strong>${esc(T.prMissing)}</strong> ${esc(miss.map((g) => ingName(g.index)).join('; '))}.</p>` : ''}`;
    app.wholeText(out); ready();
  }
  const priceText = (v) => (v == null ? '–' : +v.toFixed(2) === v ? fmt(v, 2) : plain(v));
  const ready = () => { $('#pr-go').disabled = !changes().some((o) => uses(o) && o.next !== o.now); };
  async function readSheet(k) {
    pr.sheet = k; pr.rows = await pr.sheets[k].rows(); const W = wanted(), c = columnsOf(pr.rows, W, number); Object.assign(pr, { cols: c.columns, name: c.name, price: c.price });
    findPrices(c.head);
  }
  function findPrices(head) { // head: the unit is to be worked out as well
    const st = app.state, rows = pr.rows, lines = rows.map((r, k) => ({ k, name: typeof r[pr.name] === 'string' ? r[pr.name] : '', v: number(r[pr.price]) })).filter((q) => q.name.trim() && q.v > 0), M = pr.name == null || pr.price == null ? [] : match(lines.map((q) => q.name), wanted());
    if (head !== undefined) pr.unit = unitOf(head, M.map((m) => lines[m.line].v / st.ingredients[m.i].cost));
    pr.found = M.map((m) => ({ i: m.i, now: st.ingredients[m.i].cost, next: +(lines[m.line].v / KG[pr.unit]).toPrecision(6), from: lines[m.line].name.trim(), sure: m.sure })).sort((a, b) => a.i - b.i);
    pr.use = new Set(pr.found.filter((o) => o.sure).map((o) => o.i)); pricesList();
  }
  async function readFile(file) {
    const T = x(); $('#pr-fname').textContent = pr.fname = file.name;
    try { if (file.size > 2e7) throw Error('size'); pr.sheets = await FILE.open(file, number); if (!pr.sheets.length) throw Error('empty');
      // the sheet with the most ingredients of the list
      let best = 0, most = -1; for (let k = 0; k < Math.min(pr.sheets.length, 12); k++) { const rows = await pr.sheets[k].rows(), W = wanted(), c = columnsOf(rows, W, number), n = c.name == null || c.price == null ? 0 : match(rows.filter((r) => number(r[c.price]) > 0).map((r) => String(r[c.name] ?? '')), W).length; if (n > most) { most = n; best = k; } }
      await readSheet(best);
    } catch (e) { console.warn(e); pr.rows = null; pr.found = []; $('#pr-out').innerHTML = `<p class="note"><strong>${esc(e.message === 'xls' ? T.prXls : T.prBad)}</strong></p>`; ready(); }
  }
  async function readText(s) { pr.text = s; if (!s.trim()) { pr.rows = null; pr.found = []; pricesList(); return; } const rows = FILE.table(s, number); pr.sheets = [{ name: '', rows: async () => rows }]; pr.fname = ''; $('#pr-fname').textContent = ''; await readSheet(0); }
  function savePrices() {
    const T = x(), list = changes().filter((o) => uses(o) && o.next !== o.now && o.next >= 0); if (!list.length) return; const st = app.state;
    app.setBefore({ text: pr.mode === 'pct' ? fill(T.prUsedPct, { x: `${pr.by > 0 ? '+' : '−'}${plain(Math.abs(pr.by))}` }) : T.prUsedFile, how: pr.mode, by: pr.by, costs: list.map((o) => [st.ingredients[o.i].index, o.now, o.next]), price: null });
    for (const o of list) st.ingredients[o.i].cost = o.next; app.ed().close(); app.renderIngredients(); app.touch(); app.renderMarket(); toast(T.prDone);
  }
  const usedText = (b) => (b.how === 'pct' ? fill(x().prUsedPct, { x: `${b.by > 0 ? '+' : '−'}${plain(Math.abs(b.by))}` }) : x().prUsedFile);

  /* ---------- Excel ---------- */
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  function give(blob, name) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); }
  function priceSheet(st) { const T = x(), u = limitText(st), lim = (v) => shownLimit(app.way(st), v); return { name: T.xPrices, rows: [[L().ingredient, T.xPrice, `${T.xMin} (${u})`, `${T.xMax} (${u})`, T.xUsed], ...st.ingredients.map((g) => [ingName(g.index), g.cost, lim(g.min), lim(g.max), g.off ? T.xNo : T.xYes])] }; }
  async function priceFile() { give(await FILE.write([priceSheet(app.state)]), `ppfr-${app.SP.id}-${x().xPriceFile}-${today()}.xlsx`); toast(x().xDone); }
  function sheets(r) {
    app.use(r); const T = x(), { st, s } = r, ct = costText(r), round = (v) => (typeof v === 'number' ? +v.toPrecision(10) : v), out = [];
    const used = st.ingredients.map((g, i) => ({ g, e: s.E[i], pct: (s.E[i] / r.total) * 100 })).filter((o) => o.e > 1e-9).sort((a, b) => b.e - a.e), daily = app.isDaily(r.set), way = app.way(st), amt = way === 'gkg' || app.SP.unit !== '%', per = `${L().amount} (${way === 'gkg' ? 'g/kg' : daily ? L().amountUnitDay : L().amountUnitDiet})`, qty = way === 'gkg' ? 1000 / r.total : 1;
    const head = [[T.source], [T.xProgram, app.programName()], [T.xNeed, `${L().g[app.groupOf(r.set).id]} · ${setName(r.set)}`], ...(st.risk && st.risk.mode !== 'none' ? [[T.xWay, `${L().risk[st.risk.mode]}, ${plain(st.risk.p)}%`]] : []), [ct.profit ? T.profit : T.cost, round(r.s.profit?.value ?? app.costOf(r, st)), ct.unit], [T.xDate, today()], []];
    out.push({ name: T.xFormula, rows: [...head, [L().ingredient, T.xPct, ...(amt ? [per] : []), T.xPrice], ...used.map((o) => [ingName(o.g.index), round(o.pct), ...(amt ? [round(o.e)] : []), o.g.cost]), [T.phTotal, 100, ...(amt ? [round(r.total)] : [])]], heads: [0, head.length, head.length + 1 + used.length] });
    { const kgs = used.map((o) => (app.batchKg(r) * o.pct) / 100), m = app.state.mix ?? {}, b = batches(kgs, m.cap, (m.step ?? 0) / 1000);
      out.push({ name: T.xMix, rows: [[L().ingredient, T.xEach, T.xTotal, '%'], ...used.map((o, k) => [ingName(o.g.index), round(b.rows[k].kg), round(b.rows[k].kg * b.n), round(o.pct)]), [T.phTotal, round(b.each), round(b.each * b.n), 100], [], [T.xBatches, b.n]], heads: [0, used.length + 1] }); }
    { const cons = app.constraintRows(r.p), rows = []; for (const fr of app.nutRows()) { const name = nutName(fr); if (!name || /^Nutriente?\s*-?$/i.test(name)) continue; const [I, J, K] = app.shown(fr), c = cons.get(fr) || {}; const { k, u } = app.meas(fr); rows.push([trim(name), u, c.min ? round(I * k) : null, round(J * k), c.max && K < 1e9 && !app.noTop(fr, K) ? round(K * k) : null]); }
      out.push({ name: T.xNutrients, rows: [[L().nutrient, T.xUnit, T.xMin, T.xGiven, T.xMax], ...rows] }); }
    if (s.resp?.length) { const rows = app.respSheet(r); if (rows) out.push({ name: T.xResp, rows }); }
    if (r.costs) out.push({ name: T.xCosts, rows: [[L().nutrient, T.xLimit, T.xUnit, `${T.xUp} (${ct.unit})`], ...r.costs.rows.map((c) => [trim(nutName(c.fr)), round(c.limit), c.unit, c.delta == null ? T.noFeed : round(c.delta)]), [], [L().ingredient, T.xNowPrice, T.xEnters], ...r.costs.out.map((c) => [ingName(c.index), c.cost, c.price == null ? '–' : round(c.price)])], heads: [0, r.costs.rows.length + 2] });
    let n = 0; for (const c of r.curves?.values() ?? []) { const v = view(r, c); if (++n > 20) break; out.push({ name: `${T.xCurve} ${n}`, rows: [[v.x, ...v.top.map((q) => (v.top.length > 1 ? `${q.name} (${v.y})` : v.y)), ...v.shares.map((q) => `${q.name} (%)`)], ...v.xs.map((q, k) => [round(q), ...(v.ok[k] || c.key === 'all' ? [...v.top, ...v.shares].map((z) => (z.ys[k] == null ? null : round(z.ys[k]))) : [T.noFeed])])] }); }
    if (r.phaseNow) { const l = r.phaseNow, t = sums(r, l), rows = shareRows(l), cu = costText({ ...r, set: l[0].set }).unit, extra = t.kg > 0; out.push({ name: L().tabPhases, rows: [[T.phName, ...l.map((p) => setName(p.set))], [cu, ...l.map((p) => (p.ok ? round(valueOf(p)) : T.phNoFeed))], ...(extra ? [[t.mode === 'feed' ? `${T.phFeed} (kg)` : T.phDays, ...t.rows.map((o) => o.n ?? null)], [T.phAnimal, ...t.rows.map((o) => (o.cost == null ? null : round(o.cost)))], [`${T.phAnimal} (${T.phTotal})`, round(t.cost)]] : []), [], [`${L().ingredient} (%)`, ...l.map((p) => setName(p.set))], ...rows.map((o) => [ingName(o.index), ...o.v.map((v) => (v == null ? null : round(v)))])], heads: [0, extra ? 6 : 3] }); }
    out.push(priceSheet(st)); return out;
  }
  async function excel(r) { give(await FILE.write(sheets(r)), `ppfr-${app.SP.id}-${x().xFile}-${today()}.xlsx`); toast(x().xDone); }

  /* ---------- events ---------- */
  document.addEventListener('click', (e) => {
    const r = app.last, on = (q) => e.target.closest(q);
    if (on('#cv-go')) return takeRange(r); if (on('#cv-back')) { const { it } = chosen(r); delete ui.range[rangeKey(it)]; curves(r).then(() => $('#cv-go')?.focus()); return; }
    const all = on('[data-ph-all]'); if (all) { const g = groupNow(); plan().pick[g.id] = +all.dataset.phAll ? [...g.cols] : []; app.save(); ph.open = true; phases(r); return; }
    const go = on('[data-ph-open]'); if (go) { app.openSet(go.dataset.phOpen); return; }
    if (on('#pr-list')) return priceFile(); if (on('#pr-choose')) return $('#pr-file').click();
    const p = on('[data-pr-all]'); if (p) { const yes = +p.dataset.prAll; for (const o of changes()) { if (pr.mode === 'pct') yes ? pr.off.delete(o.i) : pr.off.add(o.i); else yes ? pr.use.add(o.i) : pr.use.delete(o.i); } pricesList(); }
  });
  document.addEventListener('change', (e) => {
    const el = e.target, r = app.last;
    if (el.name === 'cv-kind') { ui.kind = el.value; curves(r).then(() => $('input[name="cv-kind"]:checked')?.focus({ preventScroll: true })); }
    else if (el.id === 'cv-item') { ui.item[ui.kind] = el.value; curves(r).then(() => $('#cv-item')?.focus({ preventScroll: true })); }
    else if (el.id === 'cv-mcal') { ui.mcal = el.checked; draw(r); }
    else if (el.id === 'ph-group') { ph.group = el.value; ph.open = false; phases(r).then(() => $('#ph-group')?.focus({ preventScroll: true })); }
    else if (el.dataset.ph) { const g = groupNow(), set = new Set(picked(g)); el.checked ? set.add(el.dataset.ph) : set.delete(el.dataset.ph); plan().pick[g.id] = g.cols.filter((c) => set.has(c)); app.save(); ph.open = true; const id = el.dataset.ph; phases(r); document.querySelector(`[data-ph="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); }
    else if (el.name === 'pr-mode') { pr.mode = el.value; pricesBody(); }
    else if (el.id === 'pr-file') { if (el.files[0]) readFile(el.files[0]); el.value = ''; }
    else if (el.id === 'pr-sheet') readSheet(+el.value); else if (el.id === 'pr-name') { pr.name = +el.value; findPrices(); } else if (el.id === 'pr-price') { pr.price = +el.value; findPrices(pr.cols.find((c) => c.i === pr.price)?.text); } else if (el.id === 'pr-unit') { pr.unit = el.value; const keep = new Set(pr.use); findPrices(); pr.use = keep; pricesList(); }
    else if (el.dataset.prUse) { const i = +el.dataset.prUse; if (pr.mode === 'pct') el.checked ? pr.off.delete(i) : pr.off.add(i); else el.checked ? pr.use.add(i) : pr.use.delete(i); ready(); }
  });
  let typing;
  document.addEventListener('input', (e) => {
    const el = e.target, r = app.last;
    if (el.dataset.phFeed || el.id === 'ph-n') { const v = parseNum(el.value), bad = Number.isNaN(v) || v < 0; el.setAttribute('aria-invalid', bad); if (bad) return; if (el.id === 'ph-n') plan().animals = v ?? 1; else if (v) plan().feed[el.dataset.phFeed] = v; else delete plan().feed[el.dataset.phFeed]; app.save(); totals(r); }
    else if (el.id === 'pr-by') { const v = parseNum(el.value.replace(/−/g, '-').replace('%', '')), bad = Number.isNaN(v) || v <= -100 || v > 1000; el.setAttribute('aria-invalid', bad && v !== null); pr.by = bad ? null : v; for (const o of changes()) { const c = document.querySelector(`[data-pr-new="${o.i}"]`); if (c) c.textContent = priceText(o.next); } ready(); }
    else if (el.id === 'pr-text') { clearTimeout(typing); typing = setTimeout(() => readText(el.value), 250); }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('#cv-a, #cv-b')) { e.preventDefault(); takeRange(app.last); } });
  document.addEventListener('dragover', (e) => { if (e.target.closest?.('#editor form[data-kind="prices"]')) e.preventDefault(); });
  document.addEventListener('drop', (e) => { if (!e.target.closest?.('#editor form[data-kind="prices"]') || !e.dataTransfer.files[0]) return; e.preventDefault(); if (pr.mode !== 'file') { pr.mode = 'file'; $('input[name="pr-mode"][value="file"]').checked = true; pricesBody(); } readFile(e.dataTransfer.files[0]); });
  return { curves, phases, openPrices, savePrices, excel, usedText, sheets };
}
