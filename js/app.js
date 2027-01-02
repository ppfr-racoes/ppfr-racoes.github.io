import { startSolver, call, costs, stopCosts } from './solver.js?v=20270102b';
import { applyToBook } from './sheet.js?v=20270102b';
import { tr, load as loadText, LANGS, LOCALE, fill } from './i18n.js?v=20270102b';
import { SPECIES, served, okNum, okCalc } from './species.js?v=20270102b';
import { STRAINS, CUTS } from '../engine/cortes.js?v=20270102b';
import { guessPrice, costOf, nutOff, configure } from './run.js?v=20270102b';
import * as MINE from './mine.js?v=20270102b';
import { loadMarket, hasMarket, compare, days, oldDays, ABROAD, REGIONS, STATES } from './mercado.js?v=20270102b';
import { withProfit } from '../engine/lucro.js?v=20270102b';
import { ROWS as SAFE } from './limites-dados.js?v=20270102b';
import { batches } from './ficha.js?v=20270102b';
import { withSet, syncMilk as milkFor, syncExtra as extraFor, maxIngs as roomFor } from './curvas.js?v=20270102b';
import * as UNIT from './unidade.js?v=20270102b';
import { normsinv } from '../engine/xl.js?v=20270102b';
import { okCurves } from '../engine/resposta.js?v=20270102b';
import { RISK_RANGE, RISK_P, CV_RANGE, bookSd, leastCols, tableCount } from './zscore.js?v=20270102b';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const MINERALS = ['cu', 'fe', 'mn', 'se', 'zn']; // the species' mineral source cells, in this order (see species.js)
const LANG = 'ppfr-lang';

// SP: the species on this page (?a=suinos, ?a=frango, ?a=lucro, ?a=poedeiras, ?a=leite, ?a=leitelucro, ?a=corte, ?a=caes, ?a=gatos, ?a=equinos, ?a=peixes, ?a=coelhos, ?a=avestruz, ?a=exoticas, ?a=mineral, ?a=vitaminico or ?a=minvit; none: the choice screen). Its groups, cells and names: species.js.
let SP = null, LIB = [], GROUPS, CALCS, groupOf, familyOf, isDaily, setLabel;
let json, book, state, last = null, stale = true, lang;
let loading; // the worker's start: the workbook, the Google Sheet and the solver
let ready = false, working = false, edits = 0, runs = 0; // the solver has loaded; it is formulating; changes to the inputs; formulations asked for
let fromSheet = []; // the workbook cells that the Google Sheet changed
let base, mine, COMP; // the workbook as loaded (no user rows), what the user added (js/mine.js), the composition columns
const t = () => tr(lang, SP?.id);
// The animals: one tag each on the first screen and one tab each in the top bar. An animal with several programs shows them
// as a second row; a program with a second goal (broilers, dairy: least cost or maximum profit, two workbooks) shows a goal switch.
const ANIMALS = [
  { id: 'suinos', color: 'yellow', note: 'pickSuinos', progs: [{ id: 'suinos' }] },
  { id: 'aves', color: 'pink', note: 'pickAves', progs: [{ id: 'frango', goals: ['frango', 'lucro'] }, { id: 'poedeiras' }, { id: 'avestruz' }, { id: 'exoticas' }] },
  { id: 'bovinos', color: 'green', note: 'pickBovinos', progs: [{ id: 'leite', goals: ['leite', 'leitelucro'] }, { id: 'corte' }] },
  { id: 'pets', color: 'blue', note: 'pickPets', progs: [{ id: 'caes', goals: ['caes', 'gatos'] }] },
  { id: 'equinos', color: 'orange', note: 'pickEquinos', progs: [{ id: 'equinos' }] },
  { id: 'peixes', color: 'teal', note: 'pickPeixes', progs: [{ id: 'peixes' }] },
  { id: 'coelhos', color: 'purple', note: 'pickCoelhos', progs: [{ id: 'coelhos' }] },
  { id: 'suplementos', color: 'red', note: 'pickSuplementos', progs: [{ id: 'mineral' }, { id: 'vitaminico' }, { id: 'minvit' }] },
];
const progOf = (id) => ANIMALS.flatMap((a) => a.progs).find((p) => p.id === id || p.goals?.includes(id));
const animalOf = (id) => ANIMALS.find((a) => a.progs.includes(progOf(id)));
const animalName = (L, a) => ({ suinos: L.spSuinos, aves: L.spAves, bovinos: L.spBovinos, pets: L.spPets, equinos: L.spEquinos, peixes: L.spPeixes, coelhos: L.spCoelhos, suplementos: L.spSuplementos })[a.id];
const spName = (L, id) => ({ suinos: L.spSuinos, frango: L.spFrango, lucro: L.pickLucroName, poedeiras: L.spPoedeiras, leite: L.spLeite, leitelucro: L.pickLucroName, corte: L.spCorte, caes: L.spCaes, gatos: L.spGatos, equinos: L.spEquinos, peixes: L.spPeixes, coelhos: L.spCoelhos, avestruz: L.spAvestruz, exoticas: L.spExoticas, mineral: L.spMineral, vitaminico: L.spVitaminico, minvit: L.spMinvit })[id];
const loc = () => LOCALE[lang];
function useSpecies(id) {
  SP = SPECIES[id];
  ({ GROUPS, CALCS, groupOf, familyOf, isDaily, setLabel } = SP);
}

// ---------- numbers ----------
function parseNum(s) {
  s = String(s ?? '').trim().replace(/\s/g, '');
  if (s === '') return null;
  const c = s.lastIndexOf(','), d = s.lastIndexOf('.');
  if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  else if (c >= 0) s = lang === 'en' && /^-?[1-9]\d{0,2}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.'); // in English "2,850" is 2850
  const n = Number(s);
  return Number.isFinite(n) ? n : NaN;
}
const formats = {}; // building a number format is slow and the tables show hundreds of numbers: keep each one
const fmt = (v, d) => (typeof v === 'number' && Number.isFinite(v)
  ? (formats[loc() + d] ??= new Intl.NumberFormat(loc(), { minimumFractionDigits: d, maximumFractionDigits: d })).format(v) : '');
function auto(v) { // table figures: digits by magnitude, like the workbook's display
  if (typeof v !== 'number' || !Number.isFinite(v)) return v == null ? '' : String(v);
  const a = Math.abs(v);
  return fmt(v, a === 0 ? 0 : a >= 1000 ? 0 : a >= 100 ? 1 : a >= 1 ? 2 : a >= 0.01 ? 3 : 4);
}
const short = (v) => v.toLocaleString(loc(), { maximumSignificantDigits: 5 });
const plain = (v) => (v == null || Number.isNaN(v) ? '' : v.toLocaleString(loc(), { useGrouping: false, maximumFractionDigits: 6 }));

// ---------- workbook lookups ----------
const cell = (s, a) => book.get(s, a);
const trim = (v) => String(v ?? '').trim();
const kg = (s) => String(s ?? '').replace(/\bK(g|cal)\b/g, 'k$1'); // the workbooks also write Kg and Kcal
const label = (s) => esc(s).replace(/\bk(g|cal)\b/g, '<span class="lc">$&</span>'); // units keep their case in labels set in capitals
const baseCell = (s, a) => base.get(s, a);
const mineIng = (index) => mine.ings.find((x) => x.index === index);
const point = (s, l) => (l === 'en' ? s.replace(/(\d),(?=\d{1,2}(?!\d))/g, '$1.') : s); // a few workbook names carry a decimal comma: "7,86%"
const riskOn = () => !!state?.risk && state.risk.mode !== 'none'; // a Z-score way of formulating is chosen (js/zscore.js)
const ingName = (index, l = lang) => (mineIng(index)?.z ? `${ingName(mineIng(index).z.from, l)} · ${riskOn() ? t().riskOwn : `Z-score ${plain(mineIng(index).z.p)}%`}` : mineIng(index)?.name) ?? point(kg(SP.ingName(cell, index, l)), l);
const nutName = (fr) => mine.nuts.find((n) => n.fr === fr)?.name ?? kg(SP.nutName(cell, fr, lang));
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// ---------- state ----------
// The example: always from the workbook as saved, never from a solved copy. `prices`: the site's example prices (js/precos.js) or, given {}, the workbook's.
function defaults(prices = SP.examplePrices) {
  const pristine = new SP.Engine(json, null).book, cell = (s, a) => pristine.get(s, a), ings = [], scale = SP.limitScale ?? 1; // supplements: the workbook's limits are in kg per kg, the site's in %
  for (let r = 5; r < 5 + maxIngs(); r++) {
    const saved = cell('Ingredientes', 'B' + r), index = saved > 1 ? SP.listIndex?.(r, saved) ?? saved : saved;
    if (SP.isFeed ? SP.isFeed(index) : index > 1) ings.push({ index, cost: prices?.[index] ?? cell('Ingredientes', 'C' + r), min: (cell('Ingredientes', 'D' + r) ?? 0) * scale, max: (cell('Ingredientes', 'E' + r) ?? SP.defMax / scale) * scale });
  }
  const calc = {};
  for (const [col, c] of Object.entries(CALCS)) calc[col] = Object.fromEntries(c.fields.map((f) => [f.id, f.def ?? cell(c.sheet, f.cell) ?? 0]));
  return {
    v: 1, species: SP.id, set: SP.DEFAULT_SET, calc, ingredients: ings,
    ...SP.defaults(cell), batch: cell('Ficha de Mistura', SP.batchCell ?? 'D5') ?? 1000,
  };
}
function load() {
  const d = defaults();
  try {
    const s = JSON.parse(localStorage.getItem(SP.store));
    if (s && s.v === 1) { delete s.lang; if (s.resp) s.resp = goodCurves(s.resp); const st = { ...d, ...s, species: SP.id, calc: { ...d.calc, ...s.calc } }; freshPrices(st, d); return SP.upgrade?.(st) ?? st; }
  } catch {}
  return d;
}
// Response curves (engine/resposta.js): state.resp, a list; those with `off` are kept but not used.
const hasCurves = () => !SP.cvs; // not in the supplements: there the ingredients are sources of pure nutrients
const goodCurves = (list, has = (i) => LIB.includes(i)) => (hasCurves() ? okCurves(list, has, MINE.respCols(json, SP).map((c) => c.col)) : []);
function takeCurves(list) { const id = (c) => JSON.stringify({ ...c, off: undefined }), got = new Set(list.map(id)); return [...list, ...(state.resp ?? []).filter((c) => !got.has(id(c))).map((c) => ({ ...c, off: true }))]; } // with those of a link or a saved formula, the person's own stay, out of use
const curvesOn = (st) => (st.resp ?? []).filter((c) => !c.off && st.ingredients.some((x) => !x.off && (x.index === c.index || st.custom?.ings.some((y) => y.index === x.index && y.z?.from === c.index))));
// A visitor whose ingredients and prices are still those of the workbook's example gets the present example's prices.
function freshPrices(st, d) {
  if (!SP.examplePrices || JSON.stringify(st.ingredients) !== JSON.stringify(defaults({}).ingredients) || SP.oldPrices?.(st) === false) return;
  st.ingredients = d.ingredients; SP.resetPrices?.(st);
}
function loadLang() { // one language for the whole site; older visits kept it in the swine state
  let l = null;
  try { l = localStorage.getItem(LANG) || JSON.parse(localStorage.getItem(SPECIES.suinos.store))?.lang; } catch {}
  return LANGS[l] ? l : 'pt'; // not the browser's language: search engines ask in English and would index the site in English
}
let wanted; // the last language asked for: its text may still be on the way
async function setLang(l) {
  wanted = l;
  try { await loadText(l); } catch (e) { console.error(e); return; }
  if (wanted !== l) return;
  lang = l; try { localStorage.setItem(LANG, lang); } catch {} renderAll();
}
const save = () => { try { localStorage.setItem(SP.store, JSON.stringify(state)); } catch {} };
function touch() { edits++; save(); if (!stale) { stale = true; markStale(); } }

// ---------- formulate ----------
function validate() {
  const noPrice = state.ingredients.filter((x) => !x.off && (x.cost == null || Number.isNaN(x.cost)));
  if (noPrice.length) return fill(t().noPrice, { x: noPrice.map((x) => ingName(x.index)).join(', ') });
  const day = isDaily(state.set) ? [] : curvesOn({ ...state, custom: mine }).filter((c) => c.u === 'day');
  if (day.length) return fill(t().respDay, { x: day.map((c) => ingName(c.index)).join(', ') });
  const miss = state.skin ? SP.skinMissing(cell, state.ingredients.filter((x) => !x.off)) : [];
  if (miss.length) return t().skinMissing[miss.length === 2 ? 'both' : miss[0]];
  return null;
}
async function formulate() { // the solving runs in the worker; the page stays usable meanwhile
  const run = ++runs, asked = edits, err = validate();
  if (err) { setBusy(false); renderResult({ error: err }); return; }
  const st = { ...structuredClone(state), maker: true }; // the inputs this result belongs to: saving, sharing and the Costs tab use them
  if (mine.ings.length || mine.nuts.length) st.custom = structuredClone(mine);
  setBusy(true);
  try {
    const { s, diag, inputs, cache } = await call('solve', { st });
    if (run !== runs) return; // a newer formulation was asked for: its answer is the one to show
    const p = new SP.Engine(json, null);
    Object.assign(p.book, { inputs, cache });
    book = p.book; // the result screens read the workbook in its solved state
    const out = { s, p, st, diag, set: st.set, daily: isDaily(st.set), total: SP.total(p.book.get.bind(p.book)) };
    stopCosts();
    last = out; stale = false;
    renderResult(out);
    if (edits !== asked) { stale = true; markStale(); } // something was changed while it was formulating
  } catch (e) {
    if (run !== runs) return;
    console.error(e); renderResult({ error: String(e.message || e) });
  }
  setBusy(false);
}

// ---------- share link: the inputs travel in the URL hash, nothing is sent anywhere ----------
function shareURL() {
  const st = last.st, d = { ...(SP.hash ? { a: SP.hash } : {}), s: st.set, m: st.minerals, b: st.batch, i: st.ingredients.map((x) => [x.index, x.cost, x.min, x.max, ...(x.off ? [1] : [])]), ...SP.encode(st) };
  if (CALCS[st.set]) d.c = st.calc[st.set];
  if (UNIT.converted(SP, st)) d.q = st.unit;
  if (st.safe) d.y = (st.safe.n ? 1 : 0) + (st.safe.i ? 2 : 0);
  if (st.custom) d.u = MINE.pack(st.custom, new Set(st.ingredients.map((x) => x.index)));
  const rc = curvesOn(st); if (rc.length) d.w = rc;
  return location.href.split('#')[0] + '#f=' + btoa(JSON.stringify(d)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
function readHash() { // the link's data, or null (no link) or false (damaged); links without "a" are swine links
  const m = /^#f=([\w-]+)$/.exec(location.hash);
  if (!m) return null;
  try { const d = JSON.parse(atob(m[1].replace(/-/g, '+').replace(/_/g, '/'))); return d && typeof d === 'object' ? d : false; } catch { return false; }
}
const hashSpecies = (d) => (d ? (Object.values(SPECIES).find((x) => x.hash && x.hash === d.a)?.id ?? 'suinos') : null);
function fromHash() { // null: no link; false: a damaged link; else the inputs it carries, checked like typed ones
  const d = readHash();
  if (d === null) return null;
  history.replaceState(null, '', location.pathname + location.search);
  if (!d || hashSpecies(d) !== SP.id) return false;
  const ok = groupOf(d.s) && Array.isArray(d.m) && d.m.length === 5 && d.m.every((v) => v === 1 || v === 2)
    && Array.isArray(d.i) && d.i.length <= (SP.maxIngs ?? 30) && d.i.every((x) => Array.isArray(x) && Number.isInteger(x[0]) && (okNum(x[1]) || (x[4] === 1 && x[1] === null)) && okNum(x[2]) && okNum(x[3]) && x[3] >= x[2]);
  const extra = ok && SP.decode(d);
  if (!extra) return false;
  const added = d.u == null ? { m: mine, map: new Map() } : adopt(MINE.unpack(d.u));
  if (!added) return false;
  const ings = d.i.map(([index, cost, min, max, off]) => ({ index: added.map.get(index) ?? index, cost, min, max, ...(off === 1 ? { off: true } : {}) }));
  if (!ings.every((x) => SP.lib(baseCell).includes(x.index) || added.m.ings.some((y) => y.index === x.index))) return false;
  if (added.m !== mine) { mine = added.m; saveMine(); refreshLib(); }
  const bring = goodCurves((Array.isArray(d.w) ? d.w : []).map((c) => c && { ...c, off: undefined, index: added.map.get(c.index) ?? c.index }), (i) => LIB.includes(i) || added.m.ings.some((y) => y.index === i));
  if (Array.isArray(d.w) && bring.length !== d.w.length) return false;
  const st = { set: d.s, resp: takeCurves(bring), unit: ['pct', 'amt'].includes(d.q) ? d.q : undefined, safe: [1, 2, 3].includes(d.y) ? { n: d.y & 1, i: d.y >> 1 } : undefined, minerals: d.m, ingredients: ings, ...extra };
  if (okNum(d.b, 1e-9, 1e9)) st.batch = d.b;
  const calc = CALCS[d.s];
  if (calc) {
    if (!okCalc(calc, d.c)) return false;
    st.calc = { ...state.calc, [d.s]: Object.fromEntries(calc.fields.map((f) => [f.id, d.c[f.id]])) };
  }
  return st;
}
async function copyLink() {
  const url = shareURL();
  try { await navigator.clipboard.writeText(url); toast(t().linkCopied); } catch { prompt(t().linkShow, url); }
}
let toastTimer;
function toast(msg) {
  const el = $('#toast'); el.hidden = false; el.textContent = msg;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 4500);
}

// ---------- saved formulas (this browser only) ----------
function readSaved() { try { const a = JSON.parse(localStorage.getItem(SP.saved)); return Array.isArray(a) ? a.filter((f) => groupOf(f.set)) : []; } catch { return []; } }
function writeSaved(a) { try { localStorage.setItem(SP.saved, JSON.stringify(a)); } catch {} }
function saveFormula() {
  const { s, st, p, total } = last, L = t();
  const items = st.ingredients.map((x, i) => [x.index, (s.E[i] / total) * 100]).filter(([, pct]) => pct > 1e-9);
  const inputs = st;
  const list = readSaved();
  list.unshift({ id: Date.now().toString(36), name: (SP.savedName?.(setLabel(st.set, null, L), p.book.get.bind(p.book), L, fmt) ?? setLabel(st.set, (a) => p.book.get('Nutrientes', a), L, loc())) + (st.risk && st.risk.mode !== 'none' ? ` · ${L.risk[st.risk.mode]} ${plain(st.risk.p)}%` : ''), date: Date.now(), set: st.set, per100: num(p.book.get('Formular', 'I1')), items, st: inputs });
  writeSaved(list); renderSaved(); refreshCompare(); toast(L.savedOk);
}
function renderSaved() {
  const L = t(), list = readSaved();
  $('#saved').hidden = !list.length;
  $('#saved-count').textContent = list.length ? String(list.length) : '';
  $('#saved-list').innerHTML = list.map((f) => `<li data-id="${esc(f.id)}">
      <input class="saved-name" value="${esc(f.name)}" maxlength="80" aria-label="${esc(L.nameLabel)}">
      <span class="saved-meta">${esc(L.g[groupOf(f.set).id])} · <span class="fig">${fmt(f.per100, costDec())}</span> ${esc(costUnit(f.set))} · ${esc(new Date(f.date).toLocaleDateString(loc()))}</span>
      <span class="saved-act"><button type="button" class="link" data-open>${esc(L.open)}</button><button type="button" class="link" data-del>${esc(L.del)}</button></span></li>`).join('');
}

// The skin colour wheel: the no-pigmentation band at the bottom, then Low 1 to High 2 clockwise. The colours are those of the six
// carcass photos in the workbook's CorPele sheet (hue and saturation of the skin's median pixel, at the brightness of lit skin).
const SKIN = { '': 'F2E2D2', Low1: 'F2D3A3', Low2: 'F2CC94', Medium1: 'F2C785', Medium2: 'F2C078', High1: 'F2BA66', High2: 'F2B555' };
const skinName = (k) => k ? t().skinNames[k] : t().skinOff;
function skinWheel() {
  const L = t(), keys = ['', ...SP.skins], step = 360 / keys.length;
  const at = (r, deg) => [50 + r * Math.sin(deg * Math.PI / 180), 50 - r * Math.cos(deg * Math.PI / 180)].map((x) => x.toFixed(2) + '%');
  const bands = keys.map((k, i) => {
    const mid = 180 + i * step, arc = (r, gap) => Array.from({ length: 13 }, (_, n) => at(r, mid - step / 2 + gap + (step - 2 * gap) * n / 12).join(' '));
    const [x, y] = at(36.5, mid), [dx, dy] = at(2, mid).map((v) => (parseFloat(v) - 50).toFixed(2) + '%');
    return `<label class="band" style="--b:#${SKIN[k]};--x:${x};--y:${y};--dx:${dx};--dy:${dy};clip-path:polygon(${[...arc(47.5, 0.7), ...arc(23.5, 1.4).reverse()].join(',')})"><input type="radio" name="skin" value="${k}"${(state.skin || '') === k ? ' checked' : ''}><span>${esc(skinName(k))}</span></label>`;
  });
  return `<div class="field wide" id="skin"><span class="label" id="skin-l">${esc(L.skin)}</span>
      <div class="wheel" role="radiogroup" aria-labelledby="skin-l" style="--c:#${SKIN[state.skin || '']}">${bands.join('')}
        <span class="skin-hub" aria-hidden="true">${esc(skinName(state.skin))}</span></div>
      <p class="meta">${esc(L.skinNote)} ${esc(L.skinWheelNote)}</p></div>`;
}

// The yolk colour fan, 0 to 14: blades 2 to 14 are the colours of the fan pictured in the workbook's CorGema sheet; its blade 1
// is hidden, so 1 follows the sequence, and 0 (no minimum) is a pale yolk. In between (the formula's colour), a mix of the two.
const FAN = ['F8E9B8', 'F7D65C', 'F6CF44', 'F6CB2F', 'F5C620', 'F4C00A', 'F5B900', 'F3B401', 'F4AE00', 'F3A900', 'F19F00', 'ED9800', 'EA8D00', 'E77F02', 'E47305'];
function yolkColor(v) {
  const x = Math.min(Math.max(v, 0), 14), i = Math.floor(x), rgb = (h) => [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16));
  const a = rgb(FAN[i]), b = rgb(FAN[Math.min(i + 1, 14)]);
  return `rgb(${a.map((c, k) => Math.round(c + (b[k] - c) * (x - i)))})`;
}
const yolkText = (v) => v ? fill(t().yolkMin, { v }) : t().yolkOff;
function yolkFan() {
  const L = t();
  return `<div class="field wide" id="yolk"><span class="label" id="yolk-l">${esc(L.yolk)}</span>
      <div class="fan" role="radiogroup" aria-labelledby="yolk-l" style="--c:${yolkColor(state.yolk)}">${FAN.map((_, v) =>
    `<label class="blade" style="--i:${v};--b:${yolkColor(v)}"><input type="radio" name="yolk" value="${v}" aria-label="${esc(v ? v : `0, ${L.yolkOff}`)}"${v === state.yolk ? ' checked' : ''}><span aria-hidden="true">${v}</span></label>`).join('')}
        <span class="yolk-hub" aria-hidden="true">${state.yolk}</span></div>
      <p class="fan-now" aria-hidden="true">${esc(yolkText(state.yolk))}</p>
      <p class="meta">${esc(L.yolkNote)} ${esc(L.yolkFanNote)}</p></div>`;
}

// ---------- rendering: setup column ----------
const segs = (name, opts, cur, attrs = '') => opts.map(([v, txt]) => `<label><input type="radio" name="${name}" value="${v}"${cur === v ? ' checked' : ''}${attrs}><span>${esc(txt)}</span></label>`).join('');
function numField(id, label, v, [min, max], unit, attrs = '') {
  return `<div class="field"><label class="label" for="${id}">${esc(label)}</label><div class="num"><input id="${id}" inputmode="decimal" value="${esc(plain(v))}" aria-describedby="${id}-r" data-min="${min}" data-max="${max}"${attrs}><span class="unit">${esc(unit)}</span></div><span class="range" id="${id}-r">${fmt(min, 0)}–${fmt(max, 0)}</span></div>`;
}
function renderAnimal() {
  const L = t(), get = (a) => cell('Nutrientes', a);
  const opts = GROUPS.map((g) => `<optgroup label="${esc(L.g[g.id])}">${g.cols.map((c) =>
    `<option value="${c}"${c === state.set ? ' selected' : ''}>${esc((SP.groupInLabel?.(c) ? L.g[g.id] + ' · ' : '') + setLabel(c, get, L, loc()))}</option>`).join('')}</optgroup>`).join('');
  const daily = isDaily(state.set), calc = CALCS[state.set];
  const fields = calc ? calc.fields.map((f) => {
    const v = state.calc[state.set][f.id], id = 'f-' + f.id;
    if (f.select) return `<div class="field wide"><label class="label" for="${id}">${esc(L[f.id])}</label><select id="${id}" data-calc="${f.id}">${f.options.map(([val, k]) =>
      `<option value="${val}"${v === val ? ' selected' : ''}>${esc(L[k])}</option>`).join('')}</select></div>`;
    if (f.options) return `<div class="field${f.wide ? ' wide' : ''}"><span class="label" id="${id}">${esc(L[f.id])}</span><div class="seg" role="radiogroup" aria-labelledby="${id}">${f.options.map(([val, k]) =>
      `<label><input type="radio" name="${id}" data-calc="${f.id}" value="${val}"${v === val ? ' checked' : ''}><span>${esc(L[k])}</span></label>`).join('')}</div></div>`;
    const sc = f.scale || 1, shown = v / sc, dec = Math.log10(sc);
    return `<div class="field"><label class="label" for="${id}">${esc(f.name?.(lang) ?? L[f.id])}</label><div class="num"><input id="${id}" inputmode="decimal" data-calc="${f.id}" value="${esc(plain(shown))}" aria-describedby="${id}-r"><span class="unit">${esc({ days: L.days, week: L.week }[f.unit] ?? f.unit)}</span></div><span class="range" id="${id}-r">${fmt(f.min / sc, dec)}–${fmt(f.max / sc, dec)}</span></div>`;
  }).join('') : '';
  const ref = SP.intakeRef ? SP.intakeRef : SP.intakeOf ? SP.intakeOf(json, state.set) : get(state.set + '6'), IR = SP.intakeRange ?? [200, 20000];
  const pr = state.profit, PR = SP.profitRange;
  const segField = (k, label, opts, cur) => `<div class="field"><span class="label" id="pr-${k}-l">${esc(label)}</span><div class="seg" role="radiogroup" aria-labelledby="pr-${k}-l">${segs('pr-' + k, opts, cur, ` data-pr="${k}"`)}</div></div>`;
  const profit = PR?.milk ? `<fieldset class="calc profit"><legend>${esc(L.profitInputs)}</legend><div class="grid">
      ${numField('pr-price', L.milkPrice, pr.price, PR.price, L.perKg, ' data-pr="price"')}${numField('pr-milk', L.milkMax, pr.milk, PR.milk, L.kgDay, ' data-pr="milk"')}</div>
      <p class="note">${esc(L.profitNote)}</p></fieldset>` : pr ? `<fieldset class="calc profit"><legend>${esc(L.profitInputs)}</legend><div class="grid">
      ${numField('pr-age', L.birdAge, pr.age, PR.age, L.days, ' data-pr="age"')}
      <div class="field"><label class="label" for="pr-strain">${esc(L.strain)}</label><select id="pr-strain" data-pr="strain">${Object.keys(STRAINS).map((id) => `<option value="${id}"${id === pr.strain ? ' selected' : ''}>${esc(strainName(id))}</option>`).join('')}</select><span class="range" id="pr-strain-h">${esc(strainHint(pr.strain))}</span></div></div>
      ${segField('lot', L.lot, [[1, L.lotM], [2, L.lotF], [3, L.lotA]], pr.lot)}
      ${segField('feed', L.feedForm, [[1, L.mash], [2, L.pellets]], pr.feed)}
      ${segField('weight', L.priceOn, [[1, L.body], [2, L.carcass], [3, L.parts]], pr.weight)}
      <div class="grid">${(pr.weight === 1 ? [['price', L.birdPrice]] : pr.weight === 2 ? [['pCarcass', L.carcassPrice]] : [...CUTS, 'rest'].map((k) => ['p' + k[0].toUpperCase() + k.slice(1), L.cutNames[k]]))
        .map(([k, name]) => numField('pr-' + k, name, pr[k], PR.price, L.perKg, ` data-pr="${k}"`)).join('')}</div>
      ${pr.weight === 1 ? '' : `<p class="meta">${esc(pr.weight === 2 ? L.carcassHint : L.partsHint)}</p>
      <div class="grid">${((k) => numField('pr-' + k, pr.weight === 2 ? L.workCarcass : L.workParts, pr[k], PR.price, L.perKgCarcass, ` data-pr="${k}"`))(pr.weight === 2 ? 'wCarcass' : 'wParts')}</div>
      <p class="meta">${esc(pr.weight === 2 ? L.workCarcassHint : L.workPartsHint)}</p>`}
      ${segField('emode', L.energyMode, [[0, L.energyBest], [1, L.energyFixed]], pr.energy == null ? 0 : 1)}
      ${pr.energy == null ? '' : `<div class="grid">${numField('pr-energy', L.energyAt, pr.energy, PR.energy, 'kcal/kg', ' data-pr="energy"')}</div>`}
      <p class="note">${esc(L.profitNote)}</p></fieldset>` : '';
  const minerals = `<table class="minerals"><caption>${esc(L.minerals)}</caption><tbody>${MINERALS.map((m, i) => `<tr><th scope="row">${esc(L[m])}</th><td><div class="seg" role="radiogroup" aria-label="${esc(L[m])}">
        ${segs('min-' + m, [[1, L.inorganic], [2, L.organic]], state.minerals[i], ` data-mineral="${i}"`)}</div></td></tr>`).join('')}</tbody></table>`;
  const energy = (opts) => `<div class="field"><span class="label" id="en-l">${esc(L.energy)}</span><div class="seg" role="radiogroup" aria-labelledby="en-l">
        ${segs('energy', opts, state.energy)}</div></div>`;
  const settings = SP.noSettings ? '' : SP.id === 'suinos' ? `${energy([['suinos', L.energySwine], ['porcas', L.energySows]])}${minerals}`
    : SP.id === 'poedeiras' ? `${energy([['galinhas', L.energyHens], ['aves', L.energyYoung]])}${minerals}
      <div class="field"><span class="label" id="phy-l">${esc(L.phytase)}</span><div class="seg" role="radiogroup" aria-labelledby="phy-l">
        ${segs('po-phy', SP.phytases.map((v) => [v, `${fmt(v, 0)} FTU/g`]), state.phytase)}</div></div>`
    : `${minerals}<div class="grid">${numField('phytase', L.phytase, state.phytase, SP.phytaseRange, 'FTU/g')}</div>`;
  const names = L.probNames.slice(0, state.prob?.length); // Z-score: in every animal's library but the supplements', which have only the user's own
  const probs = !state.prob && !riskOn() && mine.ings.some((x) => x.z) ? `<fieldset class="calc">${ownZ()}</fieldset>` : state.prob && !riskOn() ? `<fieldset class="calc"><legend>${esc(L.prob)}</legend><div class="grid">${names.map((n, i) => numField('prob-' + i, n, state.prob[i], SP.probRange, '%', ` data-prob="${i}"`)).join('')}</div>
      <p class="note">${esc(fill(L.probNote, { x: new Intl.ListFormat(loc(), { type: 'conjunction' }).format(names.map((n) => n.toLowerCase())) }))}${SP.zEnergy ? ' ' + esc(L.probEnergy[SP.zEnergy]) : ''}</p>${ownZ()}</fieldset>` : '';
  const goals = progOf(SP.id).goals; // least cost (?a=frango, ?a=leite) or maximum profit (?a=lucro, ?a=leitelucro), each its own workbook; or dogs | cats, one workbook
  const pets = goals?.includes('caes');
  $('#animal').innerHTML = `
    ${goals ? `<div class="field wide"><span class="label" id="goal-l">${esc(pets ? L.petSp : L.goal)}</span><nav class="seg" aria-labelledby="goal-l">${goals.map((id) =>
      `<a href="?a=${id}"${id === SP.id ? ' aria-current="page"' : ''}>${esc(pets ? spName(L, id) : id === 'lucro' || id === 'leitelucro' ? L.pickLucroName : L.goalCost)}</a>`).join('')}</nav></div>` : ''}
    <div class="field wide"><label class="label" for="set">${esc(L.requirement)}</label>
      <select id="set">${opts}</select>
      <p class="meta">${esc(daily ? L.basisDaily : L.basisDiet)} · ${esc(L.source)}: ${esc(SP.source(get, state.set, L))}${SP.notInExcel?.(state.set) ? '' : ` · Excel <span class="code">${esc(SP.excelRef?.(state.set) ?? `Nutrientes!${state.set}`)}</span>`}</p></div>
    ${unitField()}
    ${profit}
    ${calc ? `<fieldset class="calc"><legend>${esc(SP.calcTitle?.(state.set, L) ?? L.calcInputs)}</legend><div class="grid">${fields}</div></fieldset>` : ''}
    ${(SP.setNote?.(state.set, L, cell, lang) || '').split('\n').filter(Boolean).map((x) => `<p class="note">${esc(x)}</p>`).join('')}
    ${state.risk ? riskField() : ''}
    ${SP.skins ? skinWheel() : ''}
    ${daily && !SP.noIntake ? `<div class="field"><label class="label" for="maxIntake">${esc(L.maxIntake)}</label><div class="num"><input id="maxIntake" inputmode="decimal" value="${esc(plain(state.maxIntake))}" aria-describedby="maxIntake-r"><span class="unit">${esc(L.amountUnitDay)}</span></div><span class="range" id="maxIntake-r">${fmt(IR[0], 0)}–${fmt(IR[1], 0)} · ${esc(fill(L.maxIntakeHint, { v: fmt(ref, ref < 100 ? 2 : 1).replace(/[.,]?0+$/, '') }))}</span></div>` : ''}
    ${SP.yolkRange && SP.hasYolk(state.set) ? yolkFan() : ''}
    ${settings || probs ? `<details class="settings"><summary>${esc(settings ? L.settings : L.probTitle)}</summary>${settings}${probs}</details>` : ''}`;
  wholeText($('#animal')); checkFields();
}
// "Formular em": % of the feed or amounts (js/unidade.js).
const amtText = (way) => (way === 'day' ? t().unitDay : t().unitKg);
function unitField() {
  const L = t(), now = UNIT.unitNow(SP, state), twin = UNIT.twinOf(SP, state.set), daily = isDaily(state.set);
  return `<div class="field wide" id="unit"><span class="label" id="unit-l">${esc(L.unitTitle)}</span><div class="seg" role="radiogroup" aria-labelledby="unit-l" aria-describedby="unit-h">
      ${segs('unit', [['pct', L.unitPct], ['amt', amtText(daily || twin ? 'day' : 'gkg')]], now)}</div>
      <p class="meta" id="unit-h">${esc(twin ? L.unitTwin : now === 'pct' ? (daily && SP.herd ? L.unitHintDm : L.unitHint) : daily ? L.unitHintDay : L.unitHintKg)}</p></div>`;
}
// What the animal eats in a day, to turn amounts into percentages and back: from the formula shown, or from one made for it.
async function feedADay() {
  if (last && !stale && last.set === state.set && last.total > 0) return last.total;
  try {
    await loading;
    const st = { ...structuredClone(state), maker: true }; st.ingredients.forEach((x) => { x.cost ??= 0; }); if (mine.ings.length || mine.nuts.length) st.custom = structuredClone(mine);
    const { s, diag } = await call('solve', { st }), v = (s.E ?? diag?.E ?? []).slice(0, st.ingredients.length).reduce((a, b) => a + b, 0);
    if (v > 0) return v;
  } catch (e) { console.error(e); }
  return state.maxIntake ?? num(new SP.Engine(json, null).book.get('Formular', 'K8'));
}
let turning = 0, turned = null; // turned: the limits before and after the last change of unit, so that going back gives the very figures typed
async function setUnit(unit) {
  if (unit === UNIT.unitNow(SP, state)) return;
  const job = ++turning, twin = UNIT.twinOf(SP, state.set), fresh = last && !stale, set = state.set, was = { set, unit: UNIT.unitNow(SP, state), ings: structuredClone(state.ingredients) };
  if (twin) Object.assign(state, withSet(state, twin, json, baseCell, true));
  else {
    const from = UNIT.wayOf(SP, state), to = UNIT.wayOf(SP, state, unit), total = isDaily(set) && UNIT.hasLimits(SP, state) ? await feedADay() : 1;
    if (job !== turning || state.set !== set) return;
    state.ingredients = state.ingredients.map((x) => UNIT.convert(SP, x, from, to, total));
    if (unit === UNIT.own(SP, set)) delete state.unit; else state.unit = unit;
  }
  if (turned && turned.from.set === state.set && turned.from.unit === unit && turned.to.set === set) state.ingredients = state.ingredients.map((x, i) => {
    const now = was.ings[i], k = turned.to.ings.findIndex((y) => y.index === now?.index && y.min === now.min && y.max === now.max), y = k >= 0 && x.index === now.index && turned.from.ings[k]; return y ? { ...x, min: y.min, max: y.max } : x;
  });
  turned = { from: was, to: { set: state.set, ings: structuredClone(state.ingredients) } };
  renderAnimal(); renderIngredients(); renderUnits(); touch(); $('input[name="unit"]:checked').focus();
  if (ready && fresh) formulate(); // the same question in another unit: the result follows
}
// The way of formulating. With a Z-score, one probability for the whole formulation, and what has a standard deviation.
function riskField() {
  const L = t(), { mode, p } = state.risk, on = mode !== 'none';
  return `<fieldset class="calc risk" id="risk"><legend>${esc(L.riskTitle)}</legend>
      <div class="seg col" role="radiogroup" aria-label="${esc(L.riskTitle)}">${['none', 'ing', 'feed'].map((m) => `<label><input type="radio" name="risk" value="${m}"${m === mode ? ' checked' : ''}><span><b>${esc(L.risk[m])}</b> ${esc(L.riskText[m])}</span></label>`).join('')}</div>
      ${on ? `<div class="risk-p">${numField('risk-p', L.riskP, p, RISK_RANGE, '%', ' data-risk-p')}
        <div class="seg" role="radiogroup" aria-label="${esc(L.riskP)}">${segs('risk-q', RISK_P.map((v) => [v, `${v}%`]), p)}</div></div>
      <div id="risk-with">${riskWith()}</div>${ownZ()}` : ''}</fieldset>`;
}
function riskWith() { // which ingredients of the list have standard deviations, and for which nutrients
  const L = t(), and = (xs) => new Intl.ListFormat(loc(), { type: 'conjunction' }).format(xs), p = new SP.Engine(json, null); configure(p, structuredClone({ ...state, custom: mine, ...atMean() }));
  const cols = leastCols(p, SP); // the chosen table's minimums
  const list = state.ingredients.map((x) => ({ name: ingName(mineIng(x.index)?.z?.from ?? x.index), sd: mineIng(x.index)?.z?.sd ?? bookSd(base, SP, SP.zFeeds.find(([, z]) => z === x.index)?.[0] ?? x.index) })).filter((x) => x.sd);
  if (SP.cvs) { // supplements: the published coefficients of variation, and one for all the other sources
    const has = [...new Set(state.ingredients.filter((x) => SP.cvs[x.index]).map((x) => ingName(x.index)))];
    return `${has.length ? `<p class="note"><strong>${esc(L.riskPub)}</strong> ${esc(and(has))}. ${esc(L.riskPubFrom)}</p>` : ''}
      ${numField('risk-cv', has.length ? L.riskCv : L.riskCvAll, state.risk.cv, CV_RANGE, '%')}<p class="note">${esc(L.riskCvNote)}</p>`;
  }
  if (!list.length) return `<p class="note"><strong>${esc(fill(L.riskNo, { n: tableCount(SP), x: sdFeeds() }))}</strong></p>`;
  const nuts = [...new Set(list.flatMap((x) => Object.keys(x.sd)))].map((c) => cols.get(c) ?? cols.get(SP.alsoIn?.[c])).filter(Boolean).sort((a, b) => a - b).map((fr) => trim(nutName(fr)).replace(/\s*,?\s*%$/, ''));
  return `<p class="note"><strong>${esc(L.riskHas)}</strong> ${esc(and(list.map((x) => x.name)))}. ${nuts.length ? esc(fill(L.riskNuts, { x: and(nuts) })) : ''}</p><p class="note">${esc(L.riskRest)}${SP.zEnergy ? ' ' + esc(L.riskEnergy[SP.zEnergy]) : ''}</p><p class="note">${esc(L.riskSource)}</p>`;
}
const atMean = () => (SP.cvs ? { risk: { ...state.risk, mode: 'none' } } : {}); // supplements: with the Z-score of the ingredients the library itself is lowered
const sdFeeds = () => new Intl.ListFormat(loc(), { type: 'conjunction' }).format(SP.zFeeds.map(([i]) => ingName(i))); // the commonest of the library's feeds with standard deviations
const isZFeed = (index) => SP.zFeeds?.some(([, z]) => z === index);
function plainFeeds() { // the Z-score is applied by itself: the workbook's Z-score feeds give their place to the plain ones
  const had = state.ingredients.some((x) => isZFeed(x.index)); if (!had) return false;
  const here = new Set(state.ingredients.filter((x) => !isZFeed(x.index)).map((x) => x.index));
  state.ingredients = state.ingredients.flatMap((x) => { const from = SP.zFeeds.find(([, z]) => z === x.index)?.[0]; if (!from) return [x]; if (here.has(from)) return []; here.add(from); return [{ ...x, index: from }]; });
  return true;
}
function setRisk(mode) {
  state.risk = { ...state.risk, mode };
  const moved = riskOn() && plainFeeds();
  renderAnimal(); renderIngredients(); touch(); if (moved) toast(t().riskMoved);
}
function ownZ() { // the ingredients the user gave a Z-score of their own (js/mine.js, z)
  const L = t(), list = mine.ings.filter((x) => x.z), on = riskOn(); // on: one probability for all, so none of its own here
  return `<h3 class="mine-h">${esc(on ? L.riskOwnTitle : L.zOwn)}</h3>
    ${list.length ? `<div class="grid">${list.map((x) => `<div class="z-own">${on ? `<span class="label">${esc(ingName(x.z.from))}</span>` : numField('zprob-' + x.index, ingName(x.z.from), x.z.p, SP.probRange ?? [1, 99], '%', ` data-zprob="${x.index}"`)}
      <div class="z-act"><button type="button" class="link" data-edit-z="${x.index}" aria-label="${esc(`${L.edit}: ${ingName(x.index)}`)}">${esc(L.edit)}</button><button type="button" class="link" data-del-ing="${x.index}" aria-label="${esc(`${L.del}: ${ingName(x.index)}`)}">${esc(L.del)}</button></div></div>`).join('')}</div>` : ''}
    <p class="note">${esc(on ? fill(L.riskOwnNote, { n: tableCount(SP) }) : L.zOwnNote)}</p>
    <div class="mine-actions"><button type="button" class="act" id="new-z"${MINE.freeIndexes(SP, baseCell, mine) ? '' : ' disabled'}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg><span>${esc(on ? L.riskOwnAdd : L.zAdd)}</span></button></div>`;
}

function rangeError(input, min, max, dec = 0) {
  const v = parseNum(input.value), bad = v === null || Number.isNaN(v) || v < min || v > max;
  input.setAttribute('aria-invalid', bad);
  const r = input.closest('.field')?.querySelector('.range');
  if (r) r.dataset.err = bad ? fill(t().outOfRange, { a: fmt(min, dec), b: fmt(max, dec) }) : '';
  return bad;
}
function checkFields() {
  const calc = CALCS[state.set];
  if (calc) for (const f of calc.fields) if (!f.options) { const el = $('#f-' + f.id); if (el) rangeError(el, f.min / (f.scale || 1), f.max / (f.scale || 1), Math.log10(f.scale || 1)); }
  const mi = $('#maxIntake'); if (mi) rangeError(mi, ...(SP.intakeRange ?? [200, 20000]));
  document.querySelectorAll('#animal [data-min]').forEach((el) => rangeError(el, +el.dataset.min, +el.dataset.max));
}
function fieldsOk() { return !document.querySelector('#animal [aria-invalid="true"]'); }

function renderIngredients() {
  if (state.resp?.length) renderResp(); // says which curves are of an ingredient out of the list
  const L = t(), n = state.ingredients.length, way = UNIT.wayOf(SP, state), lim = (v) => plain(UNIT.shortLimit(UNIT.shownLimit(way, v)));
  $('#ing-count').textContent = fill(L.of30, { n, m: maxIngs() });
  $('#ing-body').innerHTML = state.ingredients.map((x, i) => {
    const name = ingName(x.index), gaps = SP.gaps?.(cell, x.index, state.set, L, lang);
    const use = x.index === SP.milk ? '' : `<input type="checkbox" class="use" data-use="${i}"${x.off ? '' : ' checked'} aria-label="${esc(fill(L.useIng, { x: name }))}" title="${esc(fill(L.useIng, { x: name }))}">`; // beef: the calf's milk is not a choice
    return `<tr data-i="${i}"${x.off ? ' class="is-off"' : ''}>
      <th scope="row">${use}<span class="ing-name">${esc(name)}</span>${mineIng(x.index) ? ` <span class="chip">${esc(L.yours)}</span>` : ''}${gaps?.length ? `<span class="gap">${esc(fill(L.gap, { x: gaps.join(', ') }))}</span>` : ''}</th>
      <td><input inputmode="decimal" data-k="cost" value="${esc(plain(x.cost))}" aria-label="${esc(L.price + ' ' + L.perKg + ': ' + name)}" placeholder="${fmt(0, 2)}"></td>
      <td><input inputmode="decimal" data-k="min" value="${esc(lim(x.min))}" aria-label="${esc(`${L.min} ${limitUnit()}: ${name}`)}"></td>
      <td><input inputmode="decimal" data-k="max" value="${esc(lim(x.max))}" aria-label="${esc(`${L.max} ${limitUnit()}: ${name}`)}"></td>
      <td><button class="icon" data-remove="${i}" aria-label="${esc(fill(L.remove, { x: name }))}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></td></tr>`;
  }).join('');
  if ($('#risk-with')) $('#risk-with').innerHTML = riskWith(); // what of the list has a deviation
  const add = $('#add');
  add.disabled = n >= maxIngs(); add.placeholder = n >= maxIngs() ? fill(L.full, { m: maxIngs() }) : fill(L.searchPh, { n: LIB.length });
}

// ---------- ingredient search (combobox) ----------
let matches = [], active = -1;
function search(q) {
  const f = fold(q.trim());
  matches = f ? LIB.filter((i) => !(riskOn() && isZFeed(i)) && (i !== SP.milk || (SP.milkSet.includes(state.set) && !hasMilk())) && ['pt', 'en', 'es'].some((l) => fold(ingName(i, l)).includes(f))).slice(0, 40) : [];
  active = matches.length ? 0 : -1;
  const list = $('#add-list'), add = $('#add');
  list.innerHTML = matches.length ? matches.map((i, k) => `<li role="option" id="opt-${i}" data-index="${i}" aria-selected="${k === active}">${esc(ingName(i))}${mineIng(i) ? ` <span class="chip">${esc(t().yours)}</span>` : ''}</li>`).join('')
    : f ? `<li class="none" role="presentation">${esc(t().noMatch)}</li>` : '';
  list.hidden = !f; add.setAttribute('aria-expanded', !!f);
  add.setAttribute('aria-activedescendant', active >= 0 ? 'opt-' + matches[active] : '');
}
function pick(index) {
  if (state.ingredients.length >= maxIngs()) return;
  state.ingredients.push({ index, cost: null, min: 0, max: UNIT.libLimit(SP, state, SP.libMax(cell, index)) });
  $('#add').value = ''; search(''); renderIngredients(); touch();
  const rows = document.querySelectorAll('#ing-body tr'); rows[rows.length - 1]?.querySelector('input')?.focus();
}

// ---------- market prices by state, and in other countries (js/mercado.js) ----------
const MARKET = 'ppfr-mercado'; // the region, the state and the freight last used, for every animal
let market = null, before = null; // the quotations; the prices replaced, for "undo"
function marketPick() {
  let p = {}; try { p = JSON.parse(localStorage.getItem(MARKET)) ?? {}; } catch {}
  return { region: regionOf(p.region) ? p.region : 'BR', uf: market.states[p.uf] ? p.uf : '', freight: okNum(p.freight, 0, 5000) ? p.freight : 0 };
}
const regionOf = (id) => (REGIONS.includes(id) ? market.world?.regions?.[id] : null);
const regionNow = () => (abroad() ? null : regionOf($('#mk-region input:checked')?.value)); // null: Brazil, by state
const abroad = () => ABROAD.includes(SP.id); // the supplements: one international reference, no state to choose
async function openMarket() {
  const L = t();
  try { market = await loadMarket(); if (!Object.keys(abroad() ? market.imported?.prices ?? {} : market.states).length) throw new Error('no state'); } catch (e) { console.error(e); toast(L.mkFail); return; }
  const p = marketPick(), group = (name, test) => { // the states in alphabetical order, as STATES has them
    const list = Object.keys(STATES).filter((k) => market.states[k] && test(market.states[k]));
    return list.length ? `<optgroup label="${esc(name)}">${list.map((k) => `<option value="${k}"${k === p.uf ? ' selected' : ''}>${esc(STATES[k])}</option>`).join('')}</optgroup>` : '';
  };
  ed().innerHTML = `<form class="ed" data-kind="market" novalidate>
    <header class="ed-head"><h2 id="ed-title">${esc(L.mkTitle)}</h2><button type="button" class="icon" data-close aria-label="${esc(L.cancel)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
    <div class="ed-body">
      ${abroad() ? '' : `<fieldset class="mk-region"><legend class="label">${esc(L.mkRegion)}</legend><div class="seg" id="mk-region">${['BR', ...REGIONS.filter(regionOf)].map((r) => `<label><input type="radio" name="mk-region" value="${r}"${r === p.region ? ' checked' : ''}><span>${esc(L.mkRegions[r])}</span></label>`).join('')}</div></fieldset>`}
      <div class="grid mk-in">${abroad() ? '' : `<div class="field" id="mk-state"><label class="label" for="mk-uf">${esc(L.mkState)}</label><select id="mk-uf"><option value="" disabled${p.uf ? '' : ' selected'}>${esc(L.mkPick)}</option>${group(L.mkQuoted, (s) => !s.estimate)}${group(L.mkEstimated, (s) => s.estimate)}</select></div>`}
        ${numField('mk-freight', L.mkFreight, p.freight, [0, 5000], L.mkPerTon)}</div>
      <p class="note">${esc(L.mkOther)}</p>
      <div id="mk-list" aria-live="polite"></div>
    </div>
    <footer class="ed-foot"><span class="grow"></span><button type="button" class="act" data-close>${esc(L.cancel)}</button><button type="submit" class="act primary" id="mk-go">${esc(L.mkApply)}</button></footer></form>`;
  marketList();
  wholeText(ed()); ed().showModal(); $(abroad() ? '#mk-freight' : regionNow() ? '#mk-region input:checked' : '#mk-uf').focus();
}
function marketRows() { // what would change: the ingredients' prices and, on the profit pages, the price of what is sold
  const s = abroad() ? market.imported : regionNow() ?? market.states[$('#mk-uf').value], freight = parseNum($('#mk-freight').value) ?? 0;
  const c = compare(SP.id, state.ingredients, s, freight >= 0 ? freight : 0, (i) => mineIng(i)?.z?.from ?? i);
  const live = c.sell && !(SP.id === 'lucro' && state.profit.weight !== 1); // carcass and cuts have no quotation
  return { ...c, s, sell: live ? c.sell : null };
}
function marketList() {
  const L = t(), region = regionNow(), picked = abroad() || !!region || !!$('#mk-uf').value;
  if (!abroad()) $('#mk-state').hidden = !!region;
  $('#mk-go').disabled = !picked;
  if (!picked) { $('#mk-list').innerHTML = ''; return; }
  const { quoted, rest, sell, s } = marketRows(), date = (d) => new Date(d + 'T12:00:00').toLocaleDateString(loc());
  const land = new Intl.DisplayNames([loc()], { type: 'region' }), when = (q) => (q.parts && q.start < q.date ? `${date(q.start)} – ${date(q.date)}` : date(q.date));
  const level = (q) => { const c = Object.keys(q.parts ?? {}); return fill(L.mkLevels[q.level], { n: c.length }) + (c.length && c.length <= 5 ? ` (${c.map((x) => land.of(x)).join(', ')})` : ''); };
  const row = (name, now, next, q) => `<tr${now === next ? ' class="same"' : ''}><th scope="row">${esc(name)}<small>${esc(`${q.cur ?? 'R$'} ${fmt(q.value, 2)}/${L.mkUnits[q.unit] ?? q.unit} · ${level(q)} · ${when(q)}`)}${days(q.date) > oldDays(q) ? ` <span class="chip">${esc(L.mkOld)}</span>` : ''}</small></th>
    <td class="n fig">${now == null || Number.isNaN(now) ? '–' : esc(+now.toFixed(2) === now ? fmt(now, 2) : plain(now))}</td><td class="n fig"><strong>${esc(fmt(next, 2))}</strong></td></tr>`;
  $('#mk-list').innerHTML = `${quoted.length || sell ? `<table class="data mk"><thead><tr><th scope="col">${esc(L.mkPerKg)}</th><th scope="col" class="n">${esc(L.mkNow)}</th><th scope="col" class="n">${esc(L.mkNew)}</th></tr></thead><tbody>
      ${quoted.map((r) => row(ingName(state.ingredients[r.i].index), r.now, r.next, r.q)).join('')}
      ${sell ? row(SP.id === 'lucro' ? L.birdPrice : L.milkPrice, state.profit.price, sell.kg, sell) : ''}</tbody></table>` : `<p class="note">${esc(abroad() ? L.mkNoneAbroad : region ? L.mkNoneRegion : L.mkNone)}</p>`}
    ${rest.length ? `<p class="note"><strong>${esc(abroad() ? L.mkRestAbroad : region ? L.mkRestRegion : L.mkRest)}</strong> ${esc(rest.map((i) => ingName(state.ingredients[i].index)).join('; '))}.</p>` : ''}
    ${s.estimate || abroad() ? `<p class="note"><strong>${esc(L.mkEstTitle)}</strong> ${esc(abroad() ? fill(L.mkAbroadNote, { d: fmt(s.dollar, 2), x: date(s.fx) }) : L.mkEstNote)}</p>` : ''}
    ${region ? `<p class="note">${esc(fill(L.mkRegionNote, { d: fmt(market.world.dollar, 2), x: date(market.world.fx) }))}${Object.values(s.prices).some((q) => q.parts) ? ` ${esc(L.mkMeanNote)}` : ''}</p>` : ''}
    <p class="note">${esc(L.mkSource)} ${(s.sources ?? [{ name: s.source, url: s.url }]).map((x) => `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(L.mkSources[x.name] ?? x.name)}</a>`).join(', ')}. ${s.estimate || abroad() || region ? '' : esc(L.mkNote) + ' '}${esc(L.mkCheck)}</p>`;
  $('#mk-go').disabled = !(quoted.length || sell);
}
function applyMarket() {
  if (rangeError($('#mk-freight'), 0, 5000)) { $('#mk-freight').focus(); return; }
  const uf = abroad() ? marketPick().uf : $('#mk-uf').value, region = abroad() ? marketPick().region : regionNow() ? $('#mk-region input:checked').value : 'BR', { quoted, sell } = marketRows();
  try { localStorage.setItem(MARKET, JSON.stringify({ region, uf, freight: parseNum($('#mk-freight').value) })); } catch {}
  before = { place: abroad() ? null : region === 'BR' ? uf : region, costs: quoted.map((r) => [state.ingredients[r.i].index, r.now, r.next]), price: sell ? [state.profit.price, sell.kg] : null };
  for (const r of quoted) state.ingredients[r.i].cost = r.next;
  if (sell) { state.profit.price = sell.kg; renderAnimal(); }
  ed().close(); renderIngredients(); touch(); renderMarket(); toast(t().mkDone);
}
function undoMarket() { // only the prices still as they came: what the user has typed since stays
  for (const [index, old, came] of before.costs) { const x = state.ingredients.find((y) => y.index === index); if (x && x.cost === came) x.cost = old; }
  if (before.price && state.profit.price === before.price[1]) { state.profit.price = before.price[0]; renderAnimal(); }
  before = null; renderIngredients(); touch(); renderMarket(); $(hasMarket(SP.id) ? '#market' : '#prices').focus();
}
function renderMarket() {
  const L = t();
  $('#market').hidden = !hasMarket(SP.id);
  $('#market-note').innerHTML = before ? `${esc(before.how ? extras.now.usedText(before) : fill(L.mkUsed, { x: !before.place ? L.mkAbroad : L.mkRegions[before.place] ?? STATES[before.place] + (market.states[before.place].estimate ? ` (${L.mkLevels.estimativa})` : '') }))} <button type="button" class="link" id="market-undo">${esc(L.mkUndo)}</button>` : '';
}

// ---------- what the user adds: new ingredients and nutrients (js/mine.js) ----------
const hasMilk = () => state?.ingredients.some((x) => x.index === SP.milk);
const maxIngs = () => roomFor(SP, state); // beef: the 25th place is the calf's milk
function syncMilk() { if (milkFor(SP, state, baseCell)) renderIngredients(); }
function syncExtra(before) { if (extraFor(SP, state, before)) renderIngredients(); }
const kin = () => SP.kin ?? SP.id; // the profit page shares the broiler page's own ingredients and nutrients
const mineKey = () => SPECIES[kin()].store + '-mine';
function loadMine() {
  try { const m = JSON.parse(localStorage.getItem(mineKey())); if (m && MINE.check(m, SP, COMP)) return m; } catch {}
  return MINE.empty();
}
const saveMine = () => { try { localStorage.setItem(mineKey(), JSON.stringify(mine)); } catch {} };
function refreshLib() { LIB = [...SP.lib(baseCell), ...mine.ings.map((x) => x.index)]; }
// What a link, saved formula or file brings, checked and merged into a copy: { m, map } or null.
const adopt = (inc) => (inc && MINE.check(inc, SP, COMP) ? MINE.merge(SP, baseCell, mine, inc) : null);
function commitMine() {
  saveMine(); refreshLib(); renderMine(); renderResp(); renderIngredients();
  if (state.prob) { const open = $('details.settings')?.open; renderAnimal(); $('details.settings').open = open; } // the Z-score list is there
  touch();
}

function renderMine() {
  const L = t(), rows = MINE.freeIndexes(SP, baseCell, mine), slots = SP.nutSlots.length - mine.nuts.length;
  const lim = (v) => (v == null ? L.noLimit : plain(v));
  const plus = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg>', ings = mine.ings.filter((x) => !x.z); // those with a Z-score are listed in its section
  $('#mine-body').innerHTML = `<p class="note lead">${esc(L.mineLead)}</p>
    ${ings.length ? `<h3 class="mine-h">${esc(L.ingredients)}</h3><ul class="saved-list mine-list">${ings.map((x) => `<li>
      <span class="mine-name">${esc(x.name)}</span><span class="saved-meta">${esc(fill(L.nValues, { n: Object.keys(x.v).length }))}</span>
      <span class="saved-act"><button type="button" class="link" data-edit-ing="${x.index}">${esc(L.edit)}</button><button type="button" class="link" data-del-ing="${x.index}">${esc(L.del)}</button></span></li>`).join('')}</ul>` : ''}
    ${mine.nuts.length ? `<h3 class="mine-h">${esc(L.tabNutrients)}</h3><ul class="saved-list mine-list">${mine.nuts.map((n) => `<li>
      <span class="mine-name">${esc(n.name)}${n.unit ? ` <small>${esc(n.unit)}</small>` : ''}</span>
      <span class="saved-meta">${esc(L.minLabel)} ${esc(lim(n.min))}${SP.nutMax ? ` · ${esc(L.maxLabel)} ${esc(lim(n.max))}` : ''}</span>
      <span class="saved-act"><button type="button" class="link" data-edit-nut="${n.fr}">${esc(L.edit)}</button><button type="button" class="link" data-del-nut="${n.fr}">${esc(L.del)}</button></span></li>`).join('')}</ul>` : ''}
    <div class="mine-actions"><button type="button" class="act" id="new-ing"${rows ? '' : ' disabled'}>${plus}<span>${esc(L.newIng)}</span></button>
      ${SP.nutSlots.length ? `<button type="button" class="act" id="new-nut"${slots ? '' : ' disabled'}>${plus}<span>${esc(L.newNut)}</span></button>` : ''}</div>
    <p class="note">${esc(fill(L.mineSlots, { a: rows, b: slots }))} ${esc(L.mineOnly)}</p>
    <p class="mine-files">${mine.ings.length || mine.nuts.length ? `<button type="button" class="link" id="mine-export">${esc(L.exportMine)}</button>` : ''}
      <button type="button" class="link" id="mine-import">${esc(L.importMine)}</button></p>`;
}

const ENZYMES = new Set(['suinos', 'frango', 'poedeiras']); // those with enzymes of the market in js/enzimas.js
// The response curves: the list; the editor and the results are in js/rendimentos.js, loaded when wanted.
function renderResp() {
  const L = t(), box = $('#resp'), list = state.resp ?? []; box.hidden = !hasCurves(); if (box.hidden) return;
  const on = new Set(curvesOn({ ...state, custom: mine })), unit = (c) => ({ pct: '%', gkg: 'g/kg', gt: 'g/t', act: `${c.un || 'U'}/kg`, day: L.respDayU })[c.u];
  $('#resp-body').innerHTML = `<p class="note lead">${esc(L.respLead)}${ENZYMES.has(kin()) ? ` ${esc(L.respLeadEnz)}` : ''}</p>
    ${list.length ? `<ul class="saved-list mine-list">${list.map((c, k) => `<li><label class="check mine-name"><input type="checkbox" data-resp="${k}"${c.off ? '' : ' checked'}><span>${esc(ingName(c.index))}</span></label>
      <span class="saved-meta">${esc(fill(c.mk && Object.values(c.eq).every((e) => !/x(?!p)/.test(e.t)) ? L.respMetaOne : L.respMeta, { a: short(c.min), b: short(c.max), u: unit(c), n: Object.keys(c.eq).length }))}${c.off || on.has(c) ? '' : ` · ${esc(L.respOut)}`}</span>
      <span class="saved-act"><button type="button" class="link" data-edit-resp="${k}">${esc(L.edit)}</button><button type="button" class="link" data-del-resp="${k}">${esc(L.del)}</button></span></li>`).join('')}</ul>` : ''}
    <div class="mine-actions"><button type="button" class="act" id="new-resp"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10"/></svg><span>${esc(L.respNew)}</span></button>${ENZYMES.has(kin()) ? `<button type="button" class="act" id="market-enz">${esc(L.respEnz)}</button>` : ''}</div>`;
}
const respChanged = () => { save(); renderResp(); touch(); };

// The editor: one dialog for a new or changed ingredient or nutrient.
const ed = () => $('#editor');
// A select shows one line and cuts the rest: its chosen text goes over it, in as many lines as it needs (.sel in app.css).
function wholeText(root) {
  for (const s of root.querySelectorAll('select')) {
    if (!s.parentNode.classList.contains('sel')) {
      const box = document.createElement('div'), text = document.createElement('span');
      box.className = 'sel'; text.setAttribute('aria-hidden', 'true'); s.before(box); box.append(s, text);
    }
    s.nextElementSibling.textContent = s.selectedOptions[0]?.text ?? '';
  }
}
function numInput(attrs, v, label) { return `<input inputmode="decimal" ${attrs} value="${esc(plain(v))}" aria-label="${esc(label)}">`; }
function editIng(index) {
  const L = t(), x = index == null ? null : mineIng(index);
  const used = new Set(), groups = SP.chartRows.map(([a, b], g) => {
    const cols = COMP.filter(({ fr }) => (SP.chartByList ? SP.chartLists[g].includes(fr - SP.chartOff) : fr - SP.chartOff >= a && fr - SP.chartOff <= b));
    cols.forEach((c) => used.add(c));
    return { name: L.chartGroups[g], cols };
  });
  const rest = COMP.filter((c) => !used.has(c));
  if (rest.length) groups.push({ name: L.otherGroup, cols: rest });
  const field = (name, unit, input) => `<label class="ef"><span class="ef-n">${esc(name)}</span><span class="ef-u">${esc(unit)}</span>${input}</label>`;
  const comp = groups.filter((g) => g.cols.length).map((g, k) => `<details class="ed-group"${k === 0 ? ' open' : ''}><summary>${esc(g.name)}</summary><div class="ef-grid">
    ${g.cols.map(({ fr, col }) => { const n = nutName(fr), u = kg(trim(baseCell('Ingredientes', col + '4'))).replace(/^-$/, ''); return field(n, u, numInput(`data-col="${col}"`, x?.v[col], `${n} ${u}`)); }).join('')}</div></details>`).join('');
  const nuts = mine.nuts.length ? `<details class="ed-group" open><summary>${esc(L.yourNuts)}</summary><div class="ef-grid">
    ${mine.nuts.map((n) => field(n.name, n.unit, numInput(`data-nut="${n.fr}"`, x ? n.v[x.index] : null, `${n.name} ${n.unit}`))).join('')}</div></details>` : '';
  const lib = [...SP.lib(baseCell), ...mine.ings.filter((y) => !y.z).map((y) => y.index)].filter((i) => i !== index)
    .map((i) => [i, ingName(i)]).sort((a, b) => a[1].localeCompare(b[1], loc()));
  ed().innerHTML = `<form class="ed" data-kind="ing"${x ? ` data-index="${x.index}"` : ''} novalidate>
    <header class="ed-head"><h2 id="ed-title">${esc(x ? L.edIngEdit : L.newIng)}</h2><button type="button" class="icon" data-close aria-label="${esc(L.cancel)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
    <div class="ed-body">
      <div class="field wide"><label class="label" for="ed-name">${esc(L.ingNameLabel)}</label><input id="ed-name" maxlength="80" value="${esc(x?.name ?? '')}" autocomplete="off"><span class="range" id="ed-name-r"></span></div>
      <div class="field wide"><label class="label" for="ed-copy">${esc(L.copyFrom)}</label><select id="ed-copy"><option value="">${esc(L.copyNone)}</option>${lib.map(([i, n]) => `<option value="${i}">${esc(n)}</option>`).join('')}</select></div>
      <p class="note">${esc(L.compNote)}${L.compEnergy ? ` ${esc(L.compEnergy)}` : ''}</p>
      <div class="combo ed-filter"><svg class="search" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg><input id="ed-filter" type="search" placeholder="${esc(L.filterNut)}" aria-label="${esc(L.filterNut)}" autocomplete="off"></div>
      ${nuts}${comp}
    </div>
    <footer class="ed-foot">${x ? `<button type="button" class="link danger" data-del-ing="${x.index}">${esc(L.del)}</button>` : ''}<span class="grow"></span>
      <button type="button" class="act" data-close>${esc(L.cancel)}</button><button type="submit" class="act primary">${esc(L.saveBtn)}</button></footer></form>`;
  wholeText(ed()); ed().showModal(); $('#ed-name').focus();
}
function editNut(fr) {
  const L = t(), n = fr == null ? null : mine.nuts.find((y) => y.fr === fr);
  const list = [...new Set([...state.ingredients.map((x) => x.index), ...mine.ings.map((x) => x.index)])];
  const rows = list.map((i) => `<tr><th scope="row">${esc(ingName(i))}</th><td>${numInput(`data-index="${i}"`, n?.v[i], ingName(i))}</td></tr>`).join('');
  const lim = (id, label, v) => `<div class="field"><label class="label" for="${id}">${esc(label)}</label><div class="num"><input id="${id}" inputmode="decimal" value="${esc(plain(v))}" placeholder="${esc(L.noLimit)}" aria-describedby="${id}-r"></div><span class="range" id="${id}-r"></span></div>`;
  ed().innerHTML = `<form class="ed" data-kind="nut"${n ? ` data-fr="${n.fr}"` : ''} novalidate>
    <header class="ed-head"><h2 id="ed-title">${esc(n ? L.edNutEdit : L.newNut)}</h2><button type="button" class="icon" data-close aria-label="${esc(L.cancel)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
    <div class="ed-body">
      <div class="grid"><div class="field"><label class="label" for="ed-name">${esc(L.nutNameLabel)}</label><input id="ed-name" maxlength="80" value="${esc(n?.name ?? '')}" autocomplete="off"><span class="range" id="ed-name-r"></span></div>
        <div class="field"><label class="label" for="ed-unit">${esc(L.unitLabel)}</label><input id="ed-unit" maxlength="20" value="${esc(n?.unit ?? '')}" autocomplete="off"></div>
        ${lim('ed-min', L.minLabel, n?.min)}${SP.nutMax ? lim('ed-max', L.maxLabel, n?.max) : ''}</div>
      <p class="note">${esc(L.nutBasis)}</p>
      <h3 class="mine-h">${esc(L.nutValues)}</h3>
      ${rows ? `<table class="data ed-vals"><tbody>${rows}</tbody></table>` : `<p class="note">${esc(L.nutNoIngs)}</p>`}
      <p class="note">${esc(L.nutValuesNote)}</p>
    </div>
    <footer class="ed-foot">${n ? `<button type="button" class="link danger" data-del-nut="${n.fr}">${esc(L.del)}</button>` : ''}<span class="grow"></span>
      <button type="button" class="act" data-close>${esc(L.cancel)}</button><button type="submit" class="act primary">${esc(L.saveBtn)}</button></footer></form>`;
  wholeText(ed()); ed().showModal(); $('#ed-name').focus();
}
// The editor of a Z-score ingredient: which one, the probability and the standard deviation of each nutrient.
const zSources = () => [...SP.lib(baseCell).filter((i) => i !== SP.milk && !/z.?score/i.test(SP.ingName(baseCell, i, 'pt'))), ...mine.ings.filter((x) => !x.z).map((x) => x.index)].filter((i) => trim(ingName(i))); // all but those that already are Z-scores
let zBook; // the workbook with the user's settings: the means shown are the ones the formulation uses
function editZ(index) {
  const L = t(), x = index == null ? null : mineIng(index);
  const p = new SP.Engine(json, null), st = structuredClone(state); st.custom = structuredClone(mine); configure(p, Object.assign(st, atMean())); zBook = p.book;
  const byName = (a, b) => a[1].localeCompare(b[1], loc()), all = zSources(), inList = new Set(state.ingredients.map((y) => y.index));
  const opts = (list) => list.map((i) => [i, ingName(i)]).sort(byName).map(([i, n]) => `<option value="${i}"${x?.z.from === i ? ' selected' : ''}>${esc(n)}</option>`).join('');
  const used = all.filter((i) => inList.has(i)), rest = all.filter((i) => !inList.has(i));
  ed().innerHTML = `<form class="ed" data-kind="z"${x ? ` data-index="${x.index}"` : ''} novalidate>
    <header class="ed-head"><h2 id="ed-title">${esc(riskOn() ? L.riskOwnTitle : x ? L.zEdit : L.zNew)}</h2><button type="button" class="icon" data-close aria-label="${esc(L.cancel)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
    <div class="ed-body">
      <div class="field wide"><label class="label" for="ed-from">${esc(L.zFrom)}</label><select id="ed-from" aria-describedby="ed-from-r"><option value="">${esc(L.zPick)}</option>${used.length ? `<optgroup label="${esc(L.zInList)}">${opts(used)}</optgroup>` : ''}<optgroup label="${esc(L.zInLib)}">${opts(rest)}</optgroup></select><span class="range" id="ed-from-r"></span></div>
      <div class="grid">${riskOn() ? `<input type="hidden" id="ed-p" value="${esc(plain(state.risk.p))}">` : numField('ed-p', L.zProb, x?.z.p ?? 80, [1, 99], '%')}
        <div class="field"><label class="label" for="ed-cv">${esc(L.zCv)}</label><div class="num"><input id="ed-cv" inputmode="decimal" aria-describedby="ed-cv-r"><span class="unit">%</span><button type="button" class="act" id="ed-cv-go">${esc(L.zCvGo)}</button></div><span class="range" id="ed-cv-r">${esc(L.zCvHint)}</span></div></div>
      <p class="note">${esc(L.zSdNote)}</p>
      <div class="combo ed-filter"><svg class="search" viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/></svg><input id="ed-filter" type="search" placeholder="${esc(L.filterNut)}" aria-label="${esc(L.filterNut)}" autocomplete="off"></div>
      <p class="range" id="ed-sd-r" role="alert"></p>
      <div id="ed-z"></div>
      <label class="z-use" id="ed-use-l"${x ? ' hidden' : ''}><input type="checkbox" id="ed-use" checked><span></span></label>
    </div>
    <footer class="ed-foot">${x ? `<button type="button" class="link danger" data-del-ing="${x.index}">${esc(L.del)}</button>` : ''}<span class="grow"></span>
      <button type="button" class="act" data-close>${esc(L.cancel)}</button><button type="submit" class="act primary">${esc(L.saveBtn)}</button></footer></form>`;
  zTable(x?.z.sd);
  wholeText(ed()); ed().showModal(); $(x ? '#ed-p' : '#ed-from').focus();
}
function zTable(sd = (SP.zFeeds && +$('#ed-from').value && bookSd(SP.cvs ? zBook : base, SP, +$('#ed-from').value, state.risk.cv)) ?? {}) { // to begin with, the workbook's own deviations // the chosen ingredient's nutrients: mean, standard deviation, and the content the formulation will use
  const L = t(), from = +$('#ed-from').value, inList = state.ingredients.some((y) => y.index === from), room = state.ingredients.length < maxIngs();
  $('#ed-use-l span').textContent = from && inList ? fill(L.zReplace, { x: ingName(from) }) : L.zUse;
  $('#ed-use').disabled = !inList && !room;
  document.querySelector('.ed-filter').hidden = !from;
  if (!from) { $('#ed-z').innerHTML = ''; return; }
  const mix = riskOn() && state.risk.mode === 'feed'; // the margin is the whole feed's: no content of its own to show
  const rows = COMP.filter((c) => !SP.compOver?.includes(c.col)).map(({ fr, col }) => ({ col, name: nutName(fr), unit: kg(trim(baseCell('Ingredientes', col + '4'))).replace(/^-$/, ''), mean: zBook.get('Ingredientes', col + SP.rowOf(from)) })).filter((r) => typeof r.mean === 'number' && r.mean !== 0);
  $('#ed-z').innerHTML = rows.length ? `<table class="data ed-vals z-vals"><thead><tr><th scope="col">${esc(L.zNut)}</th><th scope="col" class="n">${esc(L.zMean)}</th><th scope="col" class="n">${esc(L.zSd)}</th><th scope="col" class="n"${mix ? ' hidden' : ''}>${esc(L.zUsed)}</th></tr></thead>
    <tbody>${rows.map((r) => `<tr class="ef-row"><th scope="row">${esc(r.name)} <small>${esc(r.unit)}</small></th><td class="n fig">${auto(r.mean)}</td><td>${numInput(`data-sd="${r.col}" data-mean="${r.mean}"`, sd[r.col], `${L.zSd}: ${r.name} ${r.unit}`)}</td><td class="n fig" data-out${mix ? ' hidden' : ''}></td></tr>`).join('')}</tbody></table>` : `<p class="note">${esc(L.zNoComp)}</p>`;
  zUpdate(); filterEditor($('#ed-filter').value);
}
function zUpdate() { // as js/mine.js: the mean less z deviations, never below zero
  const p = parseNum($('#ed-p').value), z = p >= 1 && p <= 99 ? normsinv(p / 100) : NaN;
  ed().querySelectorAll('[data-sd]').forEach((el) => {
    const d = parseNum(el.value), out = el.closest('tr').querySelector('[data-out]'), mean = +el.dataset.mean;
    out.textContent = Number.isNaN(z) || Number.isNaN(d) ? '' : auto(d ? Math.max(0, mean - z * d) : mean); out.classList.toggle('moved', !!d);
  });
}
function zFill() { // one coefficient of variation for every nutrient: a starting point the user may correct
  const el = $('#ed-cv'), cv = parseNum(el.value), bad = cv === null || Number.isNaN(cv) || cv < 0 || cv > 100;
  el.setAttribute('aria-invalid', bad); $('#ed-cv-r').dataset.err = bad ? fill(t().outOfRange, { a: 0, b: 100 }) : '';
  if (bad) { el.focus(); return; }
  if (!$('#ed-from').value) { needFrom(); return; }
  ed().querySelectorAll('[data-sd]').forEach((x) => { x.value = cv ? plain(+(Math.abs(+x.dataset.mean) * cv / 100).toPrecision(4)) : ''; x.removeAttribute('aria-invalid'); });
  $('#ed-sd-r').dataset.err = ''; zUpdate();
}
function needFrom() { const no = !$('#ed-from').value; $('#ed-from').setAttribute('aria-invalid', no); $('#ed-from-r').dataset.err = no ? t().zNeedFrom : ''; if (no) $('#ed-from').focus(); return no; }
function saveZ(form) {
  const L = t(), from = +$('#ed-from').value, pEl = $('#ed-p'), sd = {};
  if (needFrom()) return;
  if (rangeError(pEl, 1, 99)) { pEl.focus(); return; }
  let bad = null;
  form.querySelectorAll('[data-sd]').forEach((el) => { const v = readNum(el); if (Number.isNaN(v)) bad ??= el; else if (v) sd[el.dataset.sd] = v; });
  if (bad) { bad.closest('tr').hidden = false; bad.focus(); return; }
  if (!Object.keys(sd).length) { $('#ed-sd-r').dataset.err = L.zNeedSd; (form.querySelector('.ef-row:not([hidden]) [data-sd]') ?? pEl).focus(); return; }
  const z = { from, p: parseNum(pEl.value), sd };
  if (form.dataset.index) mineIng(+form.dataset.index).z = z;
  else {
    const index = MINE.newIndex(SP, baseCell, mine);
    if (index == null) { toast(L.mineFull); return; }
    mine.ings.push({ index, name: 'Z-score', v: {}, z }); // shown by its ingredient's name (ingName)
    const at = $('#ed-use').checked && !$('#ed-use').disabled ? state.ingredients.findIndex((x) => x.index === from) : null;
    if (at >= 0 && at !== null) state.ingredients[at] = { ...state.ingredients[at], index };
    else if (at === -1) { state.ingredients.push({ index, cost: null, min: 0, max: UNIT.libLimit(SP, state, SP.libMax(baseCell, from)) }); toast(fill(L.zPrice, { x: ingName(index) })); }
  }
  ed().close(); commitMine();
}
// Reads a number field: undefined when empty, NaN (and marked) when not a number.
function readNum(el) { const v = parseNum(el.value); el.setAttribute('aria-invalid', Number.isNaN(v)); return v === null ? undefined : v; }
function saveEditor(form) {
  if (form.dataset.kind === 'market') { applyMarket(); return; }
  if (form.dataset.kind === 'stock') return; // js/estoque.js takes it
  if (form.dataset.kind === 'resp') { resps.now.save(); return; }
  if (form.dataset.kind === 'enz') { resps.now.addMarket(); return; }
  if (form.dataset.kind === 'prices') { extras.now.savePrices(); return; }
  if (form.dataset.kind === 'z') { saveZ(form); return; }
  const L = t(), name = $('#ed-name').value.trim();
  $('#ed-name').setAttribute('aria-invalid', !name); $('#ed-name-r').dataset.err = name ? '' : L.needName;
  let bad = !name;
  if (form.dataset.kind === 'ing') {
    const v = {}, nv = {};
    form.querySelectorAll('[data-col]').forEach((el) => { const x = readNum(el); if (Number.isNaN(x)) bad = true; else if (x !== undefined && x !== 0) v[el.dataset.col] = x; });
    form.querySelectorAll('[data-nut]').forEach((el) => { const x = readNum(el); if (Number.isNaN(x)) bad = true; else nv[el.dataset.nut] = x; });
    if (bad) { form.querySelector('[aria-invalid="true"]')?.focus(); return; }
    let index = form.dataset.index ? +form.dataset.index : null;
    if (index == null) { index = MINE.newIndex(SP, baseCell, mine); if (index == null) { toast(L.mineFull); return; } mine.ings.push({ index, name, v }); }
    else Object.assign(mineIng(index), { name, v });
    for (const n of mine.nuts) { const x = nv[n.fr]; if (x === undefined) delete n.v[index]; else n.v[index] = x; }
  } else {
    const min = readNum($('#ed-min')), max = SP.nutMax ? readNum($('#ed-max')) : undefined, vals = {};
    if (Number.isNaN(min) || Number.isNaN(max)) bad = true;
    if (min !== undefined && max !== undefined && max < min) { bad = true; $('#ed-max').setAttribute('aria-invalid', true); $('#ed-max-r').dataset.err = L.maxBelowMin; }
    form.querySelectorAll('[data-index]').forEach((el) => { const x = readNum(el); if (Number.isNaN(x)) bad = true; else vals[el.dataset.index] = x; });
    if (bad) { form.querySelector('[aria-invalid="true"]')?.focus(); return; }
    let n = form.dataset.fr ? mine.nuts.find((y) => y.fr === +form.dataset.fr) : null;
    if (!n) { const fr = MINE.newSlot(SP, mine); if (fr == null) { toast(L.mineFull); return; } n = { fr, v: {} }; mine.nuts.push(n); }
    Object.assign(n, { name, unit: $('#ed-unit').value.trim(), min: min ?? null, max: max ?? null });
    for (const [i, x] of Object.entries(vals)) { if (x === undefined || x === 0) delete n.v[i]; else n.v[i] = x; }
  }
  ed().close(); commitMine();
}
function copyInto(src) { // the editor's fields take another ingredient's composition
  const custom = mineIng(src);
  ed().querySelectorAll('[data-col]').forEach((el) => {
    const v = custom ? custom.v[el.dataset.col] : baseCell('Ingredientes', el.dataset.col + SP.rowOf(src));
    el.value = typeof v === 'number' && v !== 0 ? plain(v) : ''; el.removeAttribute('aria-invalid');
  });
  ed().querySelectorAll('[data-nut]').forEach((el) => { el.value = plain(mine.nuts.find((n) => n.fr === +el.dataset.nut)?.v[src]); });
}
function filterEditor(q) {
  const f = fold(q.trim());
  ed().querySelectorAll('.ed-group').forEach((g) => {
    let any = false;
    g.querySelectorAll('.ef').forEach((el) => { const on = !f || fold(el.textContent).includes(f); el.hidden = !on; any ||= on; });
    g.hidden = !any; if (f && any) g.open = true;
  });
  ed().querySelectorAll('.ef-row').forEach((el) => { el.hidden = !!f && !fold(el.cells[0].textContent).includes(f); });
}
function delIng(index) {
  const x = mineIng(index), gone = new Set([index, ...mine.ings.filter((y) => y.z?.from === index).map((y) => y.index)]); // and the Z-scores made from it
  if (!x || !confirm(fill(x.z ? t().zDelAsk : t().delIngAsk, { x: ingName(index) }) + (gone.size > 1 ? ' ' + t().zDelToo : ''))) return false;
  if (x.z && !state.ingredients.some((y) => y.index === x.z.from)) state.ingredients.forEach((y) => { if (y.index === index) y.index = x.z.from; }); // the original takes its place back
  mine.ings = mine.ings.filter((y) => !gone.has(y.index));
  mine.nuts.forEach((n) => gone.forEach((i) => delete n.v[i]));
  state.ingredients = state.ingredients.filter((y) => !gone.has(y.index)); if (state.resp) state.resp = state.resp.filter((c) => !gone.has(c.index));
  return true;
}
function delNut(fr) {
  const n = mine.nuts.find((y) => y.fr === fr);
  if (!n || !confirm(fill(t().delNutAsk, { x: n.name }))) return false;
  mine.nuts = mine.nuts.filter((y) => y !== n);
  return true;
}
function exportMine() {
  const blob = new Blob([JSON.stringify({ app: 'PPFR', species: kin(), v: 1, ings: mine.ings, nuts: mine.nuts }, null, 1)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `ppfr-${SP.id}-${t().fileName}.json`;
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
async function importMine(file) {
  const L = t();
  let d = null;
  try { d = JSON.parse(await file.text()); } catch {}
  if (!d || d.app !== 'PPFR' || d.species !== kin()) { toast(L.importBad); return; }
  const inc = { ings: d.ings, nuts: d.nuts };
  if (!MINE.check(inc, SP, COMP)) { toast(L.importBad); return; }
  const added = MINE.merge(SP, baseCell, mine, inc);
  if (!added) { toast(L.mineFull); return; }
  mine = added.m; commitMine();
  toast(fill(L.importOk, { a: inc.ings.length, b: inc.nuts.length }));
}

// ---------- rendering: result column ----------
const TAG = 'M180 0A30 30 0 0 1 210 30V40H322A38 38 0 0 1 360 78V202A38 38 0 0 1 322 240H38A38 38 0 0 1 0 202V78A38 38 0 0 1 38 40H150V30A30 30 0 0 1 180 0Z';
function tagSVG() { // a panel ear tag: neck with the stud through its hole, rounded body
  return `<svg class="tag-shape" viewBox="0 0 360 240" aria-hidden="true" preserveAspectRatio="none"><path class="shade" d="${TAG}"/><path class="face" d="${TAG}"/><path class="rim" fill="none" d="M42 50H318A30 30 0 0 1 348 80V200A30 30 0 0 1 318 228H42A30 30 0 0 1 12 200V80A30 30 0 0 1 42 50Z"/><circle class="stud" cx="180" cy="28" r="15"/><circle class="stud-core" cx="180" cy="28" r="7"/></svg>`;
}
function constraintRows(p) {
  const m = new Map();
  for (const [lc, lr, , rc] of p.pairs()) {
    if (lc === 'I' && rc === 'J') (m.get(lr) || m.set(lr, {}).get(lr)).min = true;
    if (lc === 'J' && rc === 'K') (m.get(lr) || m.set(lr, {}).get(lr)).max = true;
  }
  return m;
}
// A nutrient's factor and unit as shown in the last result (js/unidade.js). The user's own nutrients keep the unit typed.
const feedOf = () => (SP.herd ? num(cell('Formular', 'J8')) * 1000 : last.total); // in g; cattle and horses: the dry matter
const meas = (fr) => { const u = trim(cell('Formular', 'L' + fr)); return mine.nuts.some((n) => n.fr === fr) ? { k: 1, u } : UNIT.measure(SP, last.st, fr, u, String(json.sheets.Formular['J' + fr]?.[0] ?? ''), feedOf(), t().dm); };
const noTop = (fr, K, m = meas(fr)) => SP.noMax?.(cell, fr) || UNIT.overWhole(trim(cell('Formular', 'L' + fr)), m, K);
const bare = (u) => u.replace(/^-$/, '');
const near = (a, b) => Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b));
const num = (v) => (typeof v === 'number' ? v : Number(v) || 0);

const factRows = (xs) => xs.map(([k, v, u]) => `<div><dt>${label(k)}</dt><dd class="fig">${v} <small>${esc(u)}</small></dd></div>`).join('');
// A nutrient's figures as shown: requirement, supplied, maximum; and the workbook's shortfall stars (no meaning for a negative requirement).
// The phytase's row: the units of those with a curve (js/run.js takes them out of the workbook's count), up to the largest dose of their table.
function phytaseRow() {
  const [I, J, K] = ['I', 'J', 'K'].map((c) => num(cell('Formular', c + SP.activity.rows[0]))), k = SP.unit === '%' ? 1 : last.total / 1000, on = (last.s.resp ?? []).filter((o) => o.kinds.includes('fit') && o.curve.u === 'act' && last.s.E[o.i] > 1e-9);
  return on.length ? [I, J + on.reduce((a, o) => a + o.x, 0) * k, Math.max(...on.map((o) => o.curve.max)) * k] : [I, J, K];
}
const shown = (fr) => (fr === SP.activity?.rows[0] && last?.s.resp ? phytaseRow() : null) ?? SP.shown?.(cell, fr) ?? ['I', 'J', 'K'].map((c) => num(cell('Formular', c + fr)));
// With a requirement of 0, a rounding leftover just under it (-4e-16) is not a shortfall either.
const starsOf = (fr) => { const I = num(cell('Formular', 'I' + fr)); return SP.noStars || I < 0 || (I === 0 && num(cell('Formular', 'J' + fr)) > -1e-6) ? '' : trim(cell('Formular', 'M' + fr)); };

function renderResult(r) {
  const L = t(), box = $('#result');
  box.classList.remove('is-stale');
  if (r.error) { box.innerHTML = `<div class="alert" role="alert"><p>${esc(r.error)}</p></div>`; return; }
  const { s, p, set, daily } = r, fam = familyOf(set);
  const setName = setLabel(set, (a) => cell('Nutrientes', a), L, loc());
  const J8 = r.total;
  const optimal = s.status === 'Optimal', pf = optimal ? s.profit : undefined; // pf: the profit page's figures (engine/lucro.js)
  const [tagV, tagU] = pf ? [pf.value, L.profitPer1000] : [num(cell('Formular', 'I1')), costUnit(set)];
  const tag = optimal ? `
    <figure class="tag tag--${SP.famTag[fam]}" aria-label="${esc(tagU)}: ${esc(fmt(tagV, costDec()))}">
      ${tagSVG()}
      <div class="tag-ink">
        <span class="tag-fam">${esc(L.tagShort[fam])}</span>
        <span class="tag-num">${fmt(tagV, costDec())}</span>
        <span class="tag-unit">${esc(tagU)}</span>
      </div>
    </figure>` : '';
  const facts = optimal ? `<dl class="facts">
      <div><dt>${esc(L.requirement)}</dt><dd>${esc(L.g[groupOf(set).id])}<br>${esc(setName)}</dd></div>
      ${pf && SP.profitFacts ? factRows(SP.profitFacts(pf, cell, L, fmt)) : pf ? `<div><dt>${esc(r.st.profit.energy == null ? L.bestEnergy : L.energyAt)}</dt><dd class="fig">${fmt(pf.energy * 1000, 0)} <small>kcal/kg</small></dd></div>
      <div><dt>${label(L.costPerKg)}</dt><dd class="fig">${fmt(num(cell('Formular', 'I1')) / 100, 4)}</dd></div>
      <div><dt>${esc(L.bodyWeight)}</dt><dd class="fig">${fmt(pf.weight, 0)} <small>g</small></dd></div>
      <div><dt>${esc(L.feedIntake)}</dt><dd class="fig">${fmt(pf.intake, 0)} <small>g</small></dd></div>
      <div><dt>${esc(L.fcr)}</dt><dd class="fig">${fmt(pf.fcr, 3)}</dd></div>
      <div><dt>${esc(L.priceOn)}</dt><dd>${esc([L.body, L.carcass, L.parts][pf.basis - 1])}</dd></div>
      ${pf.cuts ? `<div><dt>${esc(L.cuts)}</dt><dd>${esc(strainName(pf.strain))}: ${esc(fill(L.cutsTxt, { c: fmt(pf.cuts.carcass, 0), b: fmt(pf.cuts.breast, 0), t: fmt(pf.cuts.thigh + pf.cuts.drum, 0) }))}</dd></div>` : ''}` :
      SP.facts ? factRows(SP.facts(cell, L, fmt, set)) :
      daily ? `<div><dt>${esc(L.intake)}</dt><dd class="fig">${fmt(J8, 0)} <small>${esc(L.intakeDay)}</small></dd></div>
      <div><dt>${esc(L.costDay)}</dt><dd class="fig">${fmt(s.cost, s.cost < 1 ? 4 : 2)}</dd></div>` :
      `<div><dt>${label(L.costPerKg)}</dt><dd class="fig">${fmt(num(cell('Formular', 'I1')) / 100, 4)}</dd></div>`}
      ${SP.yolkRange && SP.hasYolk(r.st.set) ? ((v) => `<div><dt>${esc(L.yolk)}</dt><dd class="fig"><span class="sw-dot sm" style="--c:${yolkColor(v)}" aria-hidden="true"></span>${fmt(v, 1)}${r.st.yolk > 0 ? ` <small>${esc(fill(L.yolkMin, { v: fmt(r.st.yolk, 0) }))}</small>` : ''}</dd></div>`)(num(cell('Formular', 'J94'))) : ''}
      ${r.st.risk && r.st.risk.mode !== 'none' ? `<div><dt>${esc(L.riskTitle)}</dt><dd>${esc(L.risk[r.st.risk.mode])}<br>${esc(fill(L.riskAt, { p: plain(r.st.risk.p) }))}</dd></div>` : ''}
      ${s.skin ? `<div><dt>${esc(L.skin)}</dt><dd><span class="sw-dot sm" style="--c:#${SKIN[s.skin.color]}" aria-hidden="true"></span>${esc(L.skinNames[s.skin.color])}<br>${esc(fill(L.skinSupp, { y: fmt(s.skin.yellow, 0), r: fmt(s.skin.red, 0), f: fmt(s.skin.feed, 1) }))}</dd></div>` : ''}
    </dl>` : '';
  let body = '';
  if (!optimal) body = diagnosis(r);
  else body = `${SAFE[SP.id] ? '<div id="safe-banner" hidden></div>' : ''}
    <div class="tabs" role="tablist" aria-label="${esc(L.result)}">
      ${[['formula', L.tabFormula], ['mix', L.tabMix], ['nutrients', L.tabNutrients], ['charts', L.tabCharts], pf?.sold && ['income', L.tabIncome], pf?.curve.length > 1 && ['profit', L.tabProfit], ['curves', L.tabCurves], tableTotal() > 1 && ['phases', L.tabPhases], !SP.noCosts && ['costs', L.tabCosts], SAFE[SP.id] && ['safe', L.tabSafe], r.st.risk && ['risk', 'Z-score']].filter(Boolean).map(([id, s], k) =>
        `<button role="tab" id="tab-${id}" aria-controls="panel-${id}" aria-selected="${k === 0}" tabindex="${k === 0 ? 0 : -1}">${esc(s)}${id === 'safe' ? ' <b class="safe-n" id="safe-n" hidden></b>' : ''}</button>`).join('')}
    </div>
    <section role="tabpanel" id="panel-formula" aria-labelledby="tab-formula">${formulaPanel(r)}</section>
    <section role="tabpanel" id="panel-mix" aria-labelledby="tab-mix" hidden>${mixTable(r)}</section>
    <section role="tabpanel" id="panel-nutrients" aria-labelledby="tab-nutrients" hidden>${nutrientTable(r)}</section>
    <section role="tabpanel" id="panel-charts" aria-labelledby="tab-charts" hidden>${charts(r)}</section>
    ${pf?.sold ? `<section role="tabpanel" id="panel-income" aria-labelledby="tab-income" hidden>${incomeTable(pf)}</section>` : ''}
    ${pf?.curve.length > 1 ? `<section role="tabpanel" id="panel-profit" aria-labelledby="tab-profit" hidden>${profitCurve(r)}</section>` : ''}
    <section role="tabpanel" id="panel-curves" aria-labelledby="tab-curves" hidden data-pending></section>
    ${tableTotal() > 1 ? '<section role="tabpanel" id="panel-phases" aria-labelledby="tab-phases" hidden data-pending></section>' : ''}
    ${SP.noCosts ? '' : `<section role="tabpanel" id="panel-costs" aria-labelledby="tab-costs" hidden${r.costs ? '' : ' data-pending'}>${costsPanel(r)}</section>`}
    ${SAFE[SP.id] ? '<section role="tabpanel" id="panel-safe" aria-labelledby="tab-safe" hidden data-pending></section>' : ''}
    ${r.st.risk ? `<section role="tabpanel" id="panel-risk" aria-labelledby="tab-risk" hidden${r.modes ? '' : ' data-pending'}>${riskPanel(r)}</section>` : ''}`;
  const actions = optimal ? `<div class="actions">
      <button type="button" class="act" id="save"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 1.8h8v12.4l-4-3-4 3z"/></svg><span class="act-t">${esc(L.save)}</span></button>
      <button type="button" class="act" id="share"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M6.6 9.4l2.8-2.8M7.2 4.4l1-1a2.6 2.6 0 0 1 3.7 3.7l-1 1M8.8 11.6l-1 1a2.6 2.6 0 0 1-3.7-3.7l1-1"/></svg><span class="act-t">${esc(L.share)}</span></button>
      <button type="button" class="act" id="print"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 6V1.5h8V6M4 12H2.5V6.5h11V12H12M4.5 9.5h7v5h-7z"/></svg><span class="act-t">${esc(L.print)}</span></button>
      <button type="button" class="act" id="excel" title="${esc(L.excelHint)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2v8M4.8 7L8 10.2 11.2 7M2.5 13.5h11"/></svg><span class="act-t">Excel</span></button></div>` : '';
  box.innerHTML = `${actions}<div class="result-head">${tag}${facts}</div><p class="stale-note" aria-live="polite">${esc(L.stale)}</p>${body}
    <p class="print-only print-id">${esc(L.identification)}: ${esc(L.g[groupOf(set).id])} · ${esc(setName)} · ${esc(fill(L.printedOn, { d: new Date().toLocaleString(loc()) }))}</p>`;
  wholeText(box); if (optimal && SAFE[SP.id]) { if (safes.now) safes.now.show(r); else withSafes((X) => { if (last === r) X.show(r); }); } if (safeAt) backToSafe(); if (optimal) stocks.now?.mix(); if (optimal && s.resp?.length) withResp((X) => X.result(r));
  if (pf?.curve.length > 1) bindCurve($('.pcurve', box), pf);
  if (optimal) {
    const tg = $('.tag', box);
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) { tg.classList.add('is-applied'); tg.addEventListener('animationend', () => tg.classList.remove('is-applied'), { once: true }); }
  }
}

// The result's amounts in the unit chosen: for each way, the heading and the figure of an amount e of a formula that adds up to total.
const wayNow = (st) => UNIT.wayOf(SP, st);
const figure = (way, e, total) => (way === 'pct' ? fmt((e / total) * 100, 3) : way === 'gkg' ? fmt((e / total) * 1000, 2) : amount(e));
const amount = (v) => (SP.unit === 'kg' && v < 1 ? `${auto(v * 1000)} <small>g</small>` : SP.unit === 'kg' ? `${fmt(v, 3)} <small>kg</small>` : auto(v)); // dairy: kg, and grams below 1 kg as in the Ficha de Mistura
let compareId = null;
const signed = (v, d) => (Math.abs(v) < 0.5 * 10 ** -d ? fmt(0, d) : (v > 0 ? '+' : '−') + fmt(Math.abs(v), d));
function formulaTable({ s, st, daily, total }) {
  const L = t(), J8 = total, saved = readSaved(), cmp = saved.find((f) => f.id === compareId), way = wayNow(st), amt = way === 'gkg' || SP.unit !== '%', first = way !== 'pct'; // broilers: amounts are already %. first: the amount comes before the percentage
  const rows = st.ingredients.map((x, i) => ({ x, i, e: s.E[i] })).filter((o) => o.e > 1e-9).sort((a, b) => b.e - a.e);
  const lo = s.model.lo, hi = s.model.hi;
  const maxPct = Math.max(...rows.map((o) => o.e / J8 * 100), 1);
  const was = new Map(); for (const [index, pct] of cmp?.items ?? []) was.set(index, (was.get(index) ?? 0) + pct);
  const gone = cmp ? [...was].filter(([index]) => !rows.some((o) => o.x.index === index)).sort((a, b) => b[1] - a[1]) : [];
  const cmpCells = (index, pct) => (cmp ? `<td class="n fig was">${fmt(was.get(index) ?? 0, 3)}</td><td class="n fig diff${Math.abs(pct - (was.get(index) ?? 0)) < 5e-4 ? ' zero' : ''}">${signed(pct - (was.get(index) ?? 0), 3)}</td>` : '');
  const select = saved.length ? `<div class="field inline compare"><label class="label" for="compare">${esc(L.compareWith)}</label>
      <select id="compare"><option value="">${esc(L.compareNone)}</option>${saved.map((f) => `<option value="${esc(f.id)}"${f.id === compareId ? ' selected' : ''}>${esc(f.name)}</option>`).join('')}</select></div>` : '';
  const two = (pct, q) => (!amt ? pct : first ? q + pct.replace('class="n', 'class="opt alt n') : pct + q.replace('class="n', 'class="opt alt n')), qty = (e) => (way === 'gkg' ? figure(way, e, J8) : amount(e));
  const per100 = num(cell('Formular', 'I1'));
  return `${select}<table class="data formula${cmp ? ' cmp' : ''}"><thead><tr><th scope="col">${esc(L.ingredient)}</th>${two(`<th scope="col" class="n">${esc(L.inclusion)}</th>`, `<th scope="col" class="n">${esc(L.amount)} <small>${esc(way === 'gkg' ? 'g/kg' : daily ? L.amountUnitDay : L.amountUnitDiet)}</small></th>`)}<th scope="col" class="n opt">${esc(L.perKg)}</th>
    ${cmp ? `<th scope="col" class="n">${esc(L.savedCol)} <small>%</small></th><th scope="col" class="n">${esc(L.diffCol)}</th>` : ''}</tr></thead>
    <tbody>${rows.map(({ x, i, e }) => {
      const pct = e / J8 * 100, [a, b] = daily && way === 'pct' ? [x.min / 100 * J8, x.max < 100 ? x.max / 100 * J8 : Infinity] : [lo[i], hi[i]], bound = b < Infinity && near(e, b) ? L.atMax : a > 0 && near(e, a) ? L.atMin : '';
      return `<tr><th scope="row">${esc(ingName(x.index))}${bound ? ` <span class="chip">${esc(bound)}</span>` : ''}<span class="incl" style="--w:${(pct / maxPct * 100).toFixed(2)}" aria-hidden="true"></span></th>
        ${two(`<td class="n fig">${fmt(pct, 3)}</td>`, `<td class="n fig">${qty(e)}</td>`)}<td class="n fig opt">${fmt(x.cost, 2)}</td>${cmpCells(x.index, pct)}</tr>`;
    }).join('')}${gone.map(([index]) => `<tr class="gone"><th scope="row">${esc(ingName(index))}</th>${two(`<td class="n fig">${fmt(0, 3)}</td>`, '<td class="n"></td>')}<td class="opt"></td>${cmpCells(index, 0)}</tr>`).join('')}</tbody>
    <tfoot><tr><th scope="row">${esc(L.total)}</th>${two(`<td class="n fig">${fmt(100, 3)}</td>`, `<td class="n fig">${qty(J8)}</td>`)}<td class="opt"></td>${cmp ? `<td class="n fig">${fmt(100, 3)}</td><td></td>` : ''}</tr></tfoot></table>
    ${cmp ? `<p class="legend cost-vs">${esc(fill(L.costVs, { a: fmt(per100, costDec()), b: fmt(cmp.per100, costDec()), n: cmp.name, d: signed(per100 - cmp.per100, costDec()) }))}</p>` : ''}`;
}
const formulaPanel = (r) => formulaTable(r) + (r.s.resp?.length ? '<div id="resp-out"></div>' : '');
function refreshCompare() { // the saved list changed: redraw the Formula tab if a result is showing
  if (!readSaved().some((f) => f.id === compareId)) compareId = null;
  const panel = $('#panel-formula');
  if (panel && last?.s.status === 'Optimal') { book = last.p.book; panel.innerHTML = formulaPanel(last); wholeText(panel); if (last.s.resp?.length) withResp((X) => X.result(last)); }
}

const mixState = () => (state.mix ??= { cap: 0, step: 0, n: 0, kg: 0, days: 0 }); // the mixer, the scale and the animals: they belong to the farm, not to the formula
const batchKg = (r) => (SP.herd ? state.batch * r.total : state.batch); // herds: the batch is a number of animals, for one day
const MIX_STEPS = [0, 1, 5, 10, 50, 100, 500, 1000]; // the scale's division, in g
function mixOf(r) { // the kg of each ingredient in the whole mixture, as the scale shows them (herds: for one day)
  const total = r.s.E.reduce((a, b) => a + b, 0), B = batchKg({ total }), M = state.mix ?? {}, rows = r.st.ingredients.map((x, i) => ({ index: x.index, e: r.s.E[i] })).filter((o) => o.e > 1e-9), b = batches(rows.map((o) => (B * o.e) / total), M.cap, (M.step ?? 0) / 1000);
  return rows.map((o, k) => ({ index: o.index, kg: b.rows[k].kg * b.n })).filter((o) => o.kg > 0);
}
function mixTable(r) {
  const { s, st } = r, L = t(), total = s.E.reduce((a, b) => a + b, 0), herd = SP.herd, B = batchKg({ total }), M = state.mix ?? {};
  const rows = st.ingredients.map((x, i) => ({ x, e: s.E[i] })).filter((o) => o.e > 1e-9).sort((a, b) => b.e - a.e), b = batches(rows.map((o) => (B * o.e) / total), M.cap, (M.step ?? 0) / 1000), many = b.n > 1, step = (M.step ?? 0) / 1000;
  const off = (v) => (Math.abs(v) < 0.005 ? '' : `<small class="mix-off">${esc(fill(v === -1 ? L.mixZero : L.mixOff, { x: signed(v * 100, 1) }))}</small>`), dec = step > 0 ? 3 : 3;
  const animals = herd || SP.cvs ? '' : `<details class="mix-calc"${mixOpen ? ' open' : ''}><summary>${esc(L.mixAnimals)}</summary><div class="grid">
      ${[['n', L.mixN, ''], ['kg', L.mixKg, 'kg'], ['days', L.mixDays, L.days]].map(([k, name, u]) => `<div class="field"><label class="label" for="mix-${k}">${esc(name)}</label><div class="num"><input id="mix-${k}" inputmode="decimal" data-mix="${k}" value="${esc(plain(M[k] || (k === 'kg' && r.daily ? +(r.total / 1000).toPrecision(4) : null)))}"><span class="unit">${esc(u)}</span></div></div>`).join('')}</div>
      <button type="button" class="act" id="mix-use"${M.n * (M.kg || (r.daily ? 1 : 0)) * M.days > 0 ? '' : ' disabled'}>${esc(L.mixUse)}</button></details>`;
  return `<div class="mix-top"><div class="field"><label class="label" for="batch">${esc(L.batch)}</label><div class="num"><input id="batch" inputmode="decimal" value="${esc(plain(state.batch))}"><span class="unit">${esc(herd ? L.herdUnit : 'kg')}</span></div></div>
      <div class="field"><label class="label" for="mix-cap">${esc(L.mixCap)}</label><div class="num"><input id="mix-cap" inputmode="decimal" value="${esc(plain(M.cap || null))}" placeholder="–"><span class="unit">kg</span></div></div>
      <div class="field"><label class="label" for="mix-step">${esc(L.mixStep)}</label><select id="mix-step">${MIX_STEPS.map((g) => `<option value="${g}"${g === (M.step ?? 0) ? ' selected' : ''}>${esc(g ? `${fmt(g < 1000 ? g : g / 1000, 0)} ${g < 1000 ? 'g' : 'kg'}` : L.mixNoStep)}</option>`).join('')}</select></div></div>${animals}
    ${many ? `<p class="mix-n"><strong>${esc(fill(L.mixBatches, { n: fmt(b.n, 0), kg: fmt(b.each, 3) }))}</strong></p>` : ''}
    <table class="data mix"><thead><tr><th scope="col">${esc(L.ingredient)}</th><th scope="col" class="n">${esc(many ? L.mixEach : 'kg')}</th><th scope="col" class="n">g</th>${many ? `<th scope="col" class="n">${esc(L.mixAll)}</th>` : ''}<th scope="col" class="n opt">%</th></tr></thead>
    <tbody>${rows.map(({ x, e }, k) => { const { kg, off: o } = b.rows[k]; return `<tr><th scope="row">${esc(ingName(x.index))}${off(o)}</th><td class="n fig">${fmt(kg, dec)}</td><td class="n fig">${kg <= 1 ? fmt(kg * 1000, step > 0 ? 0 : kg < 0.01 ? 3 : 1) : ''}</td>${many ? `<td class="n fig">${fmt(kg * b.n, 3)}</td>` : ''}<td class="n fig opt">${fmt(e * 100 / total, 3)}</td></tr>`; }).join('')}</tbody>
    <tfoot><tr><th scope="row">${esc(L.total)}</th><td class="n fig">${fmt(b.each, 3)}</td><td></td>${many ? `<td class="n fig">${fmt(b.each * b.n, 3)}</td>` : ''}<td class="n fig opt">${fmt(100, 3)}</td></tr></tfoot></table>
    ${step > 0 ? `<p class="legend">${esc(L.mixNote)}</p>` : ''}<div class="stk-mix" id="stock-mix">${stocks.now ? '' : `<button type="button" class="act" data-stk-first>${esc(stockKept() ? L.stOpen : L.stStart)}</button><span class="stk-hint">${esc(L.stHint)}</span>`}</div>`;
}
let mixOpen = false;
function reMix(el) { // the sheet again, with the cursor where it was
  const p = $('#panel-mix'); if (!p || !last) return; const keep = el?.selectionStart, id = el?.id; book = last.p.book; mixOpen = !!$('.mix-calc', p)?.open; p.innerHTML = mixTable(last); wholeText(p); stocks.now?.mix();
  const b = id && $('#' + id); if (b) { b.focus(); if (keep != null && b.setSelectionRange) b.setSelectionRange(keep, keep); }
}
function useAnimals() { const M = mixState(), v = M.n * (M.kg || (last?.daily ? last.total / 1000 : 0)) * M.days; if (!(v > 0)) return; state.batch = +v.toPrecision(6); save(); reMix(null); $('#mix-use')?.focus(); }

// ---------- what loads only when wanted (js/extras.js): curves, phases, price list, Excel ----------
const tableTotal = () => GROUPS.reduce((n, g) => n + g.cols.length, 0);
const extras = { now: null, coming: null };
const theApp = { // what js/extras.js sees of this page
  $, esc, fmt, auto, plain, parseNum, fill, num, trim: (v) => trim(v), ingName, nutName, signed: (v, d) => signed(v, d), shown: (fr) => shown(fr), meas: (fr) => meas(fr), noTop: (fr, K) => noTop(fr, K), way: (st) => wayNow(st), figureOf: (r) => ({ pct: 100 / r.total, gkg: 1000 / r.total, day: 1 })[wayNow(r.st)], constraintRows, costUnit: (s) => costUnit(s), limitUnit: () => limitUnit(), costOf, toast, call, touch, save, t, ed: () => ed(), wholeText: (el) => wholeText(el), cell, batchKg,
  isDaily: (s) => isDaily(s), groupOf: (s) => groupOf(s), renderIngredients: () => renderIngredients(), renderMarket: () => renderMarket(), use: (r) => { book = r.p.book; }, setBefore: (b) => { before = b; }, setName: (c) => setLabel(c, (a) => cell('Nutrientes', a), t(), loc()), programName: () => id2name(t()),
  nutRows: () => SP.nutList ?? Array.from({ length: SP.nutRows[1] - SP.nutRows[0] + 1 }, (_, i) => SP.nutRows[0] + i),
  openSet(c) { const el = $('#set'); el.value = c; el.dispatchEvent(new Event('change', { bubbles: true })); if (ready) $('#setup').requestSubmit(); },
  short, baseCell: (s, a) => baseCell(s, a), mineIng: (i) => mineIng(i), respCols: () => MINE.respCols(json, SP), respSources: () => zSources(), respChanged: () => respChanged(), libUnit: (col) => kg(trim(baseCell('Ingredientes', col + '4'))).replace(/^-$/, ''), room: () => state.ingredients.length < maxIngs(), respSheet: (r) => resps.now?.sheet(r),
  newIng: (name) => { const index = MINE.newIndex(SP, baseCell, mine); if (index != null) mine.ings.push({ index, name, v: {} }); return index; }, commitMine: () => commitMine(),
  addIng: (index) => { state.ingredients.push({ index, cost: null, min: 0, max: UNIT.libLimit(SP, state, SP.libMax(baseCell, index)) }); renderIngredients(); toast(fill(t().zPrice, { x: ingName(index) })); },
  kin: () => kin(), prog: (id) => progOf(id)?.id ?? id, progName: (id) => { const a = ANIMALS.find((q) => q.progs.some((p) => p.id === id)), p = progOf(id); return !a ? id : p.goals?.includes('gatos') ? animalName(t(), a) : spName(t(), id); }, mixOf: (r) => mixOf(r), formulaName: (r) => `${t().g[groupOf(r.set).id]} · ${setLabel(r.set, (a) => cell('Nutrientes', a), t(), loc())}`,
  get SP() { return SP; }, get lang() { return lang; }, get state() { return state; }, get last() { return last; }, get json() { return json; }, get GROUPS() { return GROUPS; }, get CALCS() { return CALCS; },
};
const resps = { now: null, coming: null };
async function withResp(go) {
  try { resps.now ??= await (resps.coming ??= import('./rendimentos.js?v=20270102b').then((m) => m.setup(theApp))); } catch (e) { resps.coming = null; console.error(e); toast(t().extraFail); return; }
  return go(resps.now);
}
async function withExtras(go) {
  try { extras.now ??= await (extras.coming ??= import('./extras.js?v=20270102b').then((m) => m.setup(theApp))); } catch (e) { extras.coming = null; console.error(e); toast(t().extraFail); return; }
  return go(extras.now);
}
// The stock of ingredients (js/estoque.js): loaded at the opening only by who keeps one.
const stocks = { now: null, coming: null };
const stockKept = () => { try { return localStorage.getItem('ppfr-estoque') !== null; } catch { return false; } };
async function withStock(go) {
  try { stocks.now ??= await (stocks.coming ??= import('./estoque.js?v=20270102b').then((m) => m.setup(theApp))); } catch (e) { stocks.coming = null; console.error(e); if (go) toast(t().extraFail); return; }
  stocks.now.refresh(); return go?.(stocks.now);
}
// The safety limits (js/limites.js): the tab and the warning above the tabs.
const safes = { now: null, coming: null };
async function withSafes(go) {
  try { safes.now ??= await (safes.coming ??= import('./limites.js?v=20270102b').then((m) => m.setup(theApp))); } catch (e) { safes.coming = null; console.error(e); const p = $('#panel-safe'); if (p) p.innerHTML = `<p class="legend">${esc(t().extraFail)}</p>`; return; }
  return go?.(safes.now);
}
function setSafe(k, on) { const s = { ...state.safe, [k]: on ? 1 : 0 }; if (s.n || s.i) state.safe = s; else delete state.safe; touch(); if (ready) { safeAt = k; $('#setup').requestSubmit(); } }
let safeAt = null; // the option just changed: the new result opens on its tab, with the cursor on it
function backToSafe() { const k = safeAt; safeAt = null; const b = $('#tab-safe'); if (b) selectTab(b); (b ? $(`[data-safe="${k}"]`) : $('[data-safe-off]'))?.focus(); }
function openExtra(id) { const r = last, p = $('#panel-' + id); if (p && !extras.now) p.innerHTML = `<p class="legend" role="status">${esc(t().loading)}</p>`; return withExtras((X) => X[id](r)); }

let onlyActive = false;
function nutrientTable({ p, s, st }) {
  const L = t(), mg = s.margins, cons = constraintRows(p), rows = [];
  for (const fr of SP.nutList ?? Array.from({ length: SP.nutRows[1] - SP.nutRows[0] + 1 }, (_, i) => SP.nutRows[0] + i)) {
    const name = nutName(fr);
    if (!name || /^Nutriente?\s*-?$/i.test(name)) continue; // the workbooks' unused placeholder rows
    const I = cell('Formular', 'I' + fr), J = cell('Formular', 'J' + fr), K = cell('Formular', 'K' + fr), c = cons.get(fr) || {};
    const stars = starsOf(fr), [vI, vJ, vK] = shown(fr);
    const bindMin = c.min && num(SP.shown ? vI : I) !== 0 && near(num(J) - (mg?.[fr] ?? 0), num(I)), bindMax = c.max && near(...(fr === SP.activity?.rows[0] ? [vJ, vK] : [num(J), num(K)]));
    const active = bindMin || bindMax || !!stars, m = meas(fr);
    const N = SP.perKgFeed && cell('Especif. Ração', 'N' + (fr + 2)), O = SP.perKgFeed && trim(cell('Especif. Ração', 'O' + (fr + 2)));
    rows.push(`<tr class="${active ? 'is-active' : ''}"${!active ? ' data-quiet' : ''}><th scope="row">${esc(name)}</th><td class="u">${esc(m.u)}</td>
      <td class="n fig ${c.min ? '' : 'info'}">${auto(vI * m.k)}</td><td class="n fig prov">${auto(vJ * m.k)}${bindMin || bindMax ? `<span class="mark" title="${esc(L.binding)}"><span class="sr">${esc(L.binding)}</span></span>` : ''}${c.min && mg?.[fr] ? `<small class="mg-in">${esc(L.riskCol)}: ${auto((num(J) - mg[fr]) * m.k)}</small>` : ''}</td>${mg ? `<td class="n fig mg">${c.min && mg[fr] ? auto((num(J) - mg[fr]) * m.k) : ''}</td>` : ''}
      <td class="n fig ${c.max ? '' : 'info'}">${num(K) >= MINE.NO_MAX || noTop(fr, K, m) ? '—' : auto(vK * m.k)}</td><td class="n stars">${esc(stars)}</td>
      ${SP.perKgFeed ? `<td class="n fig per">${typeof N === 'number' ? `${auto(N)} <small>${esc(O === '-' ? '' : O)}</small>` : ''}</td>` : ''}</tr>`);
  }
  return `<div class="filter seg" role="radiogroup" aria-label="${esc(L.tabNutrients)}">
      <label><input type="radio" name="nf" value="all"${onlyActive ? '' : ' checked'}><span>${esc(L.all)}</span></label>
      <label><input type="radio" name="nf" value="active"${onlyActive ? ' checked' : ''}><span>${esc(L.onlyActive)}</span></label></div>
    <table class="data nutrients${onlyActive ? ' only-active' : ''}"><thead><tr><th scope="col">${esc(L.nutrient)}</th><th scope="col">${esc(L.unit)}</th><th scope="col" class="n">${esc(L.requirementCol)}</th>
      <th scope="col" class="n">${esc(L.provided)}</th>${mg ? `<th scope="col" class="n mg">${esc(L.riskCol)}</th>` : ''}<th scope="col" class="n">${esc(L.maximum)}</th><th scope="col"><span class="sr">*</span></th>${SP.perKgFeed ? `<th scope="col" class="n per">${esc(L.perKgFeed)}</th>` : ''}</tr></thead>
    <tbody>${rows.join('')}</tbody></table><p class="legend">${st.risk && st.risk.mode !== 'none' ? esc(fill(L.riskLegend[st.risk.mode], { p: plain(st.risk.p) })) + ' ' : ''}${esc(L.legend)}</p>`;
}

// The workbook's Gráficos sheet: P = Q / R * 100 (provided over requirement; swine intake over its maximum), 9 charts by row range.
const CHART_MAX = 200;
function charts({ p, s }) {
  const L = t(), cons = constraintRows(p);
  const groups = SP.chartRows.map(([a, b], g) => {
    const rows = [];
    for (const gr of SP.chartLists?.[g] ?? Array.from({ length: b - a + 1 }, (_, i) => a + i)) {
      const fr = gr + SP.chartOff, own = SP.shown && shown(fr), Q = own ? own[1] : num(cell('Gráficos', 'Q' + gr)), R = own ? own[0] : num(cell('Gráficos', 'R' + gr)), P = own ? (Q / R) * 100 : cell('Gráficos', 'P' + gr);
      if (typeof P !== 'number' || !Number.isFinite(P) || R < 0) continue; // #DIV/0!: no requirement, as in Excel
      const c = cons.get(fr) || {};
      const stars = starsOf(fr), lim = own ?? ['I', 'J', 'K'].map((k) => num(cell('Formular', k + fr)));
      const bound = (c.min && near(Q - (s.margins?.[fr] ?? 0), lim[0])) || (c.max && near(Q, lim[2]));
      const state = stars ? 'short' : bound ? 'bound' : 'ok', { k, u: raw } = meas(fr), u = bare(raw);
      const w = Math.min(P, CHART_MAX) / CHART_MAX * 100;
      const status = state === 'short' ? `${stars} ${L.chartShort}` : state === 'bound' ? L.chartBound : '';
      rows.push(`<li class="cbar is-${state}" tabindex="0">
        <span class="cname">${esc(nutName(fr))}</span>
        <span class="ctrack"><span class="cfill" style="width:${w.toFixed(2)}%"></span>${P > CHART_MAX ? '<span class="cover" aria-hidden="true">›</span>' : ''}</span>
        <span class="cval fig">${fmt(P, 1)}%${gr === SP.chartMaxRow ? ` <small>${esc(L.ofMax)}</small>` : ''}${status ? ` <span class="cstate">${esc(status)}</span>` : ''}</span>
        <span class="ctip" role="tooltip">${esc(L.provided)} ${auto(Q * k)} ${esc(u)} · ${esc(gr === SP.chartMaxRow ? L.maximum : L.requirementCol)} ${auto(R * k)} ${esc(u)}</span></li>`);
    }
    return rows.length ? `<figure class="chart"><figcaption>${esc(L.chartGroups[g])}</figcaption>
      <div class="cplot"><span class="cref" aria-hidden="true"><span>100%</span></span><ul>${rows.join('')}</ul></div></figure>` : '';
  }).join('');
  return `<p class="legend chart-note">${esc(L.chartNote)}</p><div class="charts">${groups}</div>`;
}

// Broilers, maximum profit: the bird divided into carcass and cuts, what is sold at its price, and the profit.
function incomeTable(pf) {
  const L = t(), kg = (v) => fmt(v, 2), g = { live: pf.weight, ...pf.cuts };
  const rows = ['live', 'carcass', ...CUTS, 'rest'].filter((k) => g[k] != null).map((k) => `<tr${pf.sold[k] ? ' class="sold"' : ''}><th scope="row">${esc({ live: L.body, carcass: L.carcass }[k] ?? L.cutNames[k])}</th>
      <td class="n fig">${fmt((g[k] / pf.weight) * 100, 1)}</td><td class="n fig">${fmt(g[k], 0)}</td><td class="n fig">${pf.sold[k] ? kg(pf.sold[k].price) : '–'}</td><td class="n fig">${pf.sold[k] ? kg(pf.sold[k].income) : '–'}</td></tr>`).join('');
  const sum = (name, v, cls = '') => `<tr${cls}><th scope="row" colspan="4">${esc(name)}</th><td class="n fig">${kg(v)}</td></tr>`;
  return `<p class="legend lead">${esc(fill(L.incomeNote, { s: strainName(pf.strain) }))}${pf.cuts ? '' : ' ' + esc(fill(L.noCuts, { a: fmt(pf.range[0], 2), b: fmt(pf.range[1], 2) }))}</p>
    <table class="data income"><thead><tr><th scope="col">${esc(L.incomeItem)}</th><th scope="col" class="n">${esc(L.pctLive)}</th><th scope="col" class="n">${esc(L.gBird)}</th><th scope="col" class="n">${esc(L.priceKg)}</th><th scope="col" class="n">${esc(L.per1000)}</th></tr></thead>
    <tbody>${rows}</tbody><tfoot>${sum(L.incomeTotal, pf.income)}${pf.work ? sum(`${pf.basis === 2 ? L.workCarcass : L.workParts} (${kg(pf.work.price)} ${L.perKgCarcass})`, 0 - pf.work.total) : ''}${sum(L.feedTotal, -pf.feedTotal)}${sum(L.profitShort, pf.value, ' class="total"')}</tfoot></table>`;
}
const strainName = (id) => STRAINS[id].name + (STRAINS[id].like ? ` (${t().estimate})` : ''); // estimated from a trial, not from the breeder's tables
const strainHint = (id) => (STRAINS[id].like ? t().strainEst : t().strainHint);
// The profit pages' curve: the profit at each energy of the feed (broilers) or amount of milk (dairy); each point is a least-cost formulation.
const axis = () => SP.curve ?? { k: 1000, step: 100, d: 0, unit: 'kcal/kg' }, bestAt = (pf) => pf.milk ?? pf.energy; // Mcal/kg shown as kcal/kg
const CW = 640, CH = 270, CM = { l: 70, r: 18, t: 18, b: 44 };
function curveScale(pf) {
  const pts = [...pf.curve].sort((a, b) => a.E - b.E), ys = pts.map((p) => p.profit), { k } = axis();
  const x0 = pts[0].E * k, x1 = Math.max(pts.at(-1).E, bestAt(pf)) * k;
  let y0 = Math.min(...ys, pf.value), y1 = Math.max(...ys, pf.value);
  const raw = (y1 - y0) / 4 || Math.abs(y1) / 10 || 1, mag = 10 ** Math.floor(Math.log10(raw)), step = [1, 2, 2.5, 5, 10].find((m) => m * mag >= raw) * mag;
  y0 = Math.floor(y0 / step) * step; y1 = Math.ceil(y1 / step) * step; if (y1 === y0) y1 = y0 + step;
  const X = (e) => CM.l + ((e * k - x0) / (x1 - x0)) * (CW - CM.l - CM.r), Y = (v) => CH - CM.b - ((v - y0) / (y1 - y0)) * (CH - CM.t - CM.b);
  return { pts, x0, x1, y0, y1, step, X, Y };
}
function profitCurve({ s }) {
  const L = t(), pf = s.profit, { pts, x0, x1, y0, y1, step, X, Y } = curveScale(pf), ax = axis();
  const yt = []; for (let v = y0; v <= y1 + step / 2; v += step) yt.push(v);
  const xt = []; for (let v = Math.ceil(x0 / ax.step) * ax.step; v <= x1 + 1e-6; v += ax.step) xt.push(v);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.E).toFixed(1)},${Y(p.profit).toFixed(1)}`).join('');
  const bx = X(bestAt(pf)), by = Y(pf.value), right = bx > CW * 0.62;
  return `<p class="legend lead">${esc(L.curveNote)}${pf.cut ? ' ' + esc(fill(L.curveCut, { s: strainName(pf.strain), a: fmt(pf.range[0], 2), b: fmt(pf.range[1], 2) })) : ''}</p>
    <div class="pcurve"><svg viewBox="0 0 ${CW} ${CH}" role="img" aria-label="${esc(fill(L.curveAria, { e: fmt(bestAt(pf) * ax.k, ax.d), v: fmt(pf.value, 2) }))}">
      ${yt.map((v) => `<line class="pc-grid" x1="${CM.l}" x2="${CW - CM.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}"/><text class="pc-tick" x="${CM.l - 8}" y="${(Y(v) + 4).toFixed(1)}" text-anchor="end">${fmt(v, step < 1 ? 2 : 0)}</text>`).join('')}
      ${xt.map((v) => `<text class="pc-tick" x="${X(v / ax.k).toFixed(1)}" y="${CH - CM.b + 20}" text-anchor="middle">${fmt(v, 0)}</text>`).join('')}
      <text class="pc-axis" x="${(CM.l + CW - CM.r) / 2}" y="${CH - 6}" text-anchor="middle">${esc(L.curveX)}</text>
      <text class="pc-axis" transform="translate(16 ${(CM.t + CH - CM.b) / 2}) rotate(-90)" text-anchor="middle">${esc(L.profitPer1000)}</text>
      <path class="pc-line" d="${line}"/>
      <circle class="pc-best" cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="5.5"/>
      <text class="pc-label" x="${(bx + (right ? -10 : 10)).toFixed(1)}" y="${(by < CM.t + 24 ? by + 22 : by - 12).toFixed(1)}" text-anchor="${right ? 'end' : 'start'}">${esc(L.curveBest)}</text>
      <g class="pc-hover" hidden><line class="pc-cross" y1="${CM.t}" y2="${CH - CM.b}"/><circle class="pc-dot" r="5"/></g>
      <rect class="pc-hit" x="${CM.l}" y="${CM.t}" width="${CW - CM.l - CM.r}" height="${CH - CM.t - CM.b}"/>
    </svg><div class="pc-tip" hidden></div></div>
    <details class="pc-table"><summary>${esc(L.curveTable)}</summary><table class="data"><thead><tr><th scope="col" class="n">${esc(L.curveX)}</th><th scope="col" class="n">${esc(L.profitPer1000)}</th><th scope="col" class="n">${esc(L.costPer100)}</th></tr></thead>
      <tbody>${pts.map((p) => `<tr><td class="n fig">${fmt(p.E * ax.k, 1)}</td><td class="n fig">${fmt(p.profit, 2)}</td><td class="n fig">${fmt(p.cost, 2)}</td></tr>`).join('')}</tbody></table></details>`;
}
function bindCurve(box, pf) { // crosshair and tooltip at the nearest point
  const svg = $('svg', box), g = $('.pc-hover', svg), tip = $('.pc-tip', box), { pts, X, Y } = curveScale(pf), L = t(), ax = axis();
  const show = (e) => {
    const rc = svg.getBoundingClientRect(), vx = ((e.clientX - rc.left) / rc.width) * CW;
    const p = pts.reduce((a, b) => (Math.abs(X(b.E) - vx) < Math.abs(X(a.E) - vx) ? b : a)), px = X(p.E), py = Y(p.profit);
    g.hidden = false; $('.pc-cross', g).setAttribute('x1', px); $('.pc-cross', g).setAttribute('x2', px); $('.pc-dot', g).setAttribute('cx', px); $('.pc-dot', g).setAttribute('cy', py);
    tip.hidden = false;
    tip.innerHTML = `<b>${fmt(p.E * ax.k, ax.d)} ${ax.unit}</b><span>${esc(L.profitShort)}: ${fmt(p.profit, 2)}</span><span>${esc(L.costShort)}: ${fmt(p.cost, 2)}</span>`;
    const left = (px / CW) * rc.width, top = (py / CH) * rc.height;
    tip.style.left = `${left}px`; tip.style.top = `${top}px`; tip.classList.toggle('flip', left > rc.width * 0.6);
  };
  const hide = () => { g.hidden = true; tip.hidden = true; };
  svg.addEventListener('pointermove', show); svg.addEventListener('pointerdown', show); svg.addEventListener('pointerleave', hide);
}

// The Costs tab: every figure is a new formulation from the same inputs (js/run.js), worked out when the tab opens.
function costsPanel(r) {
  const L = t(), c = r.costs;
  if (!c) return `<p class="legend costs-wait" id="costs-progress" role="status">${esc(fill(L.computing, { n: 0, t: '…' }))}</p>`;
  const unit = r.daily ? L.costDay : L.costPer100, dd = r.daily ? 4 : 3;
  const top = Math.max(...c.rows.map((x) => x.delta ?? 0), 1e-12);
  const pf = (v) => fmt(v, v < 1 ? 3 : 2);
  const drivers = c.rows.length ? `<table class="data costs"><thead><tr><th scope="col">${esc(L.nutrient)}</th><th scope="col" class="opt">${esc(L.limitCol)}</th><th scope="col" class="n">${esc(L.requirementCol)}</th>
      <th scope="col" class="n opt">${esc(L.costUp)} <small>${esc(unit)}</small></th><th scope="col" class="n">${esc(L.ofCost)}</th></tr></thead>
    <tbody>${c.rows.map((x) => `<tr><th scope="row">${esc(nutName(x.fr))}<span class="incl" style="--w:${x.delta == null ? 100 : Math.max(0, (x.delta / top) * 100).toFixed(2)}" aria-hidden="true"></span></th>
      <td class="opt">${esc(x.side === 'min' ? L.minShort : L.maxShort)}</td><td class="n fig">${auto(x.limit)} <small>${esc(x.unit)}</small></td>
      <td class="n fig opt">${x.delta == null ? esc(L.noFeed) : signed(x.delta, dd)}</td><td class="n fig">${x.delta == null ? esc(L.noFeed) : signed((x.delta / c.base) * 100, 2) + '%'}</td></tr>`).join('')}</tbody></table>`
    : `<p class="legend">${esc(L.noneBinding)}</p>`;
  const out = c.out.length ? `<table class="data costs"><thead><tr><th scope="col">${esc(L.ingredient)}</th><th scope="col" class="n">${esc(L.priceNow)} <small>${esc(L.perKg)}</small></th>
      <th scope="col" class="n">${esc(L.entersBelow)} <small>${esc(L.perKg)}</small></th><th scope="col" class="n opt">${esc(L.cutCol)}</th></tr></thead>
    <tbody>${c.out.map((x) => `<tr><th scope="row">${esc(ingName(x.index))}</th><td class="n fig">${fmt(x.cost, 2)}</td>
      ${x.price == null ? `<td class="n never" colspan="2">${esc(L.neverFree)}</td>` : `<td class="n fig prov">${fmt(x.price, 2)}</td><td class="n fig opt">${x.cost > 0 ? '−' + fmt((1 - x.price / x.cost) * 100, 1) + '%' : ''}</td>`}</tr>`).join('')}</tbody></table>`
    : `<p class="legend">${esc(L.noneOut)}</p>`;
  return `<h3 class="costs-h">${esc(L.drivers)}</h3><p class="legend lead">${esc(L.driversNote)}</p>${drivers}
    <h3 class="costs-h">${esc(L.outTitle)}</h3><p class="legend lead">${esc(L.outNote)}</p>${out}`;
}
async function computeCosts(r) {
  if (r.costs || r.busy) return;
  r.busy = true;
  const { p, s, st } = r, g = (sh, a) => num(p.book.get(sh, a)), jobs = [];
  for (const [fr, c] of constraintRows(p)) {
    if (SP.skipCost.includes(fr)) continue; // swine intake: its limits come from the requirement table's consumption row
    if (st.skin && (fr === 100 || fr === 101)) continue; // pigment minimums come from the skin colour lookup, not the table
    const J = g('Formular', 'J' + fr), { k, u } = meas(fr), unit = bare(u);
    for (const side of ['min', 'max']) {
      const lim = g('Formular', (side === 'min' ? 'I' : 'K') + fr);
      if (c[side] && near(side === 'min' ? J - (s.margins?.[fr] ?? 0) : J, lim) && g('Nutrientes', (side === 'min' ? 'C' : 'D') + (fr - nutOff(SP))) !== 0) jobs.push({ fr, side, limit: (SP.shown ? shown(fr)[side === 'min' ? 0 : 2] : lim) * k, unit });
    }
  }
  const outs = st.ingredients.map((x, i) => ({ i, index: x.index, cost: x.cost })).filter(({ i }) => s.E[i] <= 1e-9 && s.model.lo[i] === 0 && s.model.hi[i] > 0);
  const total = jobs.length + outs.length, base = costOf(r, st);
  const progress = (n) => { const el = $('#costs-progress'); if (el && last === r) el.textContent = fill(t().computing, { n, t: total }); };
  let done;
  try {
    done = await costs({ st, base, jobs: jobs.map(({ fr, side }) => ({ fr, side })), outs: outs.map(({ i }) => ({ i, guess: guessPrice(s, i, st) })) }, { species: SP.id, changed: fromSheet }, progress);
  } catch (e) { console.error(e); r.busy = false; const el = $('#costs-progress'); if (el && last === r) el.textContent = String(e.message || e); return; }
  if (!done || last !== r) return;
  jobs.forEach((x, k) => { x.delta = done.deltas[k]; });
  outs.forEach((x, k) => { x.price = done.prices[k]; });
  jobs.sort((a, b) => (b.delta ?? Infinity) - (a.delta ?? Infinity));
  outs.sort((a, b) => (a.price == null) - (b.price == null) || (b.price ?? 0) / b.cost - (a.price ?? 0) / a.cost);
  r.costs = { base, rows: jobs, out: outs };
  const panel = $('#panel-costs');
  if (panel && last === r) { book = r.p.book; panel.innerHTML = costsPanel(r); panel.removeAttribute('data-pending'); }
}

// The Z-score tab: the three ways of formulating with the same ingredients, prices and probability (js/run.js, compareModes).
const MODE_AT = { none: 'mean', ing: 'ing', feed: 'feed' };
function riskPanel(r) {
  const L = t(), c = r.modes, { mode, p } = r.st.risk;
  if (!c) return `<p class="legend" id="risk-wait" role="status">${esc(L.riskWait)}</p>`;
  const way = wayNow(r.st), unit = way === 'pct' ? '%' : way === 'gkg' ? 'g/kg' : L.amountUnitDay, dec = r.daily && !SP.noCosts ? (SP.unit === 'kg' ? 3 : 4) : 2;
  const lucro = c.some((x) => x.profit != null), val = (x) => (lucro ? x.profit : x.cost), by = Object.fromEntries(c.map((x) => [x.mode, x])), all = Object.entries(MODE_AT).map(([m, k]) => ({ m, x: by[k], ok: by[k].status === 'Optimal' })), ref = all[0];
  const same = r.st.ingredients.map((x) => SP.zFeeds.find(([, z]) => z === x.index)?.[0] ?? mineIng(x.index)?.z?.from ?? x.index), rows = [...new Set(same)].map((index) => ({ index, v: all.map(({ x, ok }) => (ok ? x.E.reduce((t, e, i) => t + (same[i] === index ? e : 0), 0) : null)) })).filter((o) => o.v.some((v) => v > 1e-9)).sort((a, b) => Math.max(...b.v) - Math.max(...a.v));
  const sums = all.map(({ x, ok }) => (ok ? x.E.slice(0, r.st.ingredients.length).reduce((a, b) => a + b, 0) : 1));
  const manual = mode === 'none' && r.st.ingredients.some((x, i) => (isZFeed(x.index) || mineIng(x.index)?.z) && r.s.E[i] > 1e-9);
  return `<h3 class="costs-h">${esc(L.riskCompare)}</h3><p class="legend lead">${esc(fill(L.riskCompareNote, { p: plain(p) }))}${manual ? ' ' + esc(L.riskManual) : ''}</p>
    <table class="data risk-t"><thead><tr><th scope="col">${esc(L.riskTitle)}</th><th scope="col" class="n">${esc(lucro ? L.profitPer1000 : r.daily ? L.costDay : costUnit(r.set))}</th><th scope="col" class="n opt">${esc(L.diffCol)}</th><th scope="col" class="n">${esc(L.riskLow)}</th></tr></thead>
    <tbody>${all.map(({ m, x, ok }) => `<tr${m === mode ? ' class="is-now"' : ''}><th scope="row">${esc(L.risk[m])}${m === mode ? ` <span class="chip">${esc(L.riskNow)}</span>` : ` <button type="button" class="link" data-use-risk="${m}" aria-label="${esc(`${L.riskUse}: ${L.risk[m]}`)}">${esc(L.riskUse)}</button>`}</th>
      ${ok ? `<td class="n fig prov">${fmt(val(x), dec)}</td><td class="n fig opt">${m === 'none' || !ref.ok ? '' : signed(val(x) - val(ref.x), dec)}</td><td class="n fig">${x.chance == null ? '–' : `${fmt(Math.floor(x.chance * 1000 + 1e-4) / 10, 1)}% <small>${esc(trim(nutName(x.fr)).replace(/\s*,?\s*%$/, ''))}</small>`}</td>` : `<td class="n never" colspan="3">${esc(L.noFeed)}</td>`}</tr>`).join('')}</tbody></table>
    <p class="legend">${esc(L.riskLowNote)}</p>
    <h3 class="costs-h">${esc(L.riskFormulas)}</h3>
    <table class="data risk-f"><thead><tr><th scope="col">${esc(L.ingredient)} <small>${esc(unit)}</small></th>${all.map(({ m }) => `<th scope="col" class="n">${esc(L.riskShort[m])}</th>`).join('')}</tr></thead>
    <tbody>${rows.map((o) => `<tr><th scope="row">${esc(ingName(o.index))}</th>${o.v.map((v, k) => `<td class="n fig">${v == null ? '–' : figure(way, v, sums[k])}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
async function computeModes(r) {
  if (r.modes || r.asking) return;
  r.asking = true;
  try { r.modes = await call('compare', { st: r.st }); } catch (e) { console.error(e); r.asking = false; const el = $('#risk-wait'); if (el && last === r) el.textContent = String(e.message || e); return; }
  const panel = $('#panel-risk');
  if (panel && last === r) { book = r.p.book; panel.innerHTML = riskPanel(r); panel.removeAttribute('data-pending'); }
}

function diagnosis({ diag, s, st }) {
  const L = t();
  if (s.status === 'Weight') { // broilers sold as carcass or cuts, at a weight outside the yield equations
    const [a, b] = s.weights.map((v) => fmt(v / 1000, 2)), [lo, hi] = s.range.map((v) => fmt(v / 1000, 2));
    return `<div class="alert" role="alert"><p class="alert-title">${esc(L.weightOut)}</p><p>${esc(fill(L.weightOutTxt, { w: a === b ? a : `${a}–${b}`, a: lo, b: hi }))}</p></div>`;
  }
  let items = '';
  if (diag?.bounds) items = `<p>${esc(fill(L.boundsBad, { x: diag.bounds.map((i) => ingName(last.st.ingredients[i].index)).join(', ') }))}</p>`;
  else if (diag?.total != null) items = `<p>${esc(fill(diag.total < 100 ? L.totalLow : L.totalHigh, { v: auto(diag.total) }))}</p>`;
  else if (diag?.rows) {
    // with a Z-score, or broilers: rows without a limit of their own (the phytase dose, the phytic phosphorus it can release) are not nutrients that lack or exceed
    const all = diag.rows.filter((fr) => { if (!SP.zFeeds || (SP.cvs && !(st?.risk?.mode !== 'none')) || (SP.zEnergy && diag.margins?.[fr] == null)) return true; const [I, J, K] = shown(fr); return J - (diag.margins?.[fr] ?? 0) < I || J > K; }).map((fr) => {
      const [I, mean, K] = shown(fr), J = mean > K ? mean : mean - (diag.margins?.[fr] ?? 0), { k, u: raw } = meas(fr), u = bare(raw);
      const low = J < I, rel = low ? (I - J) / Math.max(Math.abs(I), 1e-9) : (J - K) / Math.max(Math.abs(K), 1e-9);
      const txt = low ? fill(L.needs, { a: `${auto(I * k)} ${u}`, b: `${auto(J * k)} ${u}` }) : fill(L.exceeds, { a: `${auto(K * k)} ${u}`, b: `${auto(J * k)} ${u}` });
      return { rel, html: `<li><strong>${esc(nutName(fr))}</strong>: ${esc(txt)}</li>` };
    }).sort((a, b) => b.rel - a.rel); // worst first
    const more = all.length - 10;
    if (all.length) items = `<p>${esc(L.closest)}</p><ul>${all.slice(0, 10).map((x) => x.html).join('')}</ul>${more > 0 ? `<p class="more">${esc(fill(L.more, { n: more }))}</p>` : ''}<p>${esc(L.tryFix)}</p>`;
  }
  return `<div class="alert" role="alert"><p class="alert-title">${esc(L.infeasible)}</p>${items}${st?.risk && st.risk.mode !== 'none' && !diag?.bounds && diag?.total == null ? `<p>${esc(fill(L.riskFix, { p: plain(st.risk.p) }))}</p>` : ''}${st?.safe && SAFE[SP.id] ? `<p>${esc(L.safeFix)}</p><button type="button" class="act" data-safe-off>${esc(L.safeOff)}</button>` : ''}</div>`;
}

function markStale() {
  const box = $('#result');
  if (last) box.classList.add('is-stale');
}

// ---------- chrome ----------
function renderChrome() {
  const L = t();
  document.documentElement.lang = loc();
  document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = fill(L[el.dataset.t], { x: '', n: '' }).trim(); });
  if (SP) $('#h-animal').textContent = `${L.animal} (${spName(L, /lucro$/.test(SP.id) ? progOf(SP.id).id : SP.id)})`; // which animal, beside the panel's title
  $('#langs').innerHTML = Object.entries(LANGS).map(([k, name]) => `<button lang="${LOCALE[k]}" aria-pressed="${k === lang}" data-lang="${k}" title="${name}">${k.toUpperCase()}</button>`).join('');
  $('#tagline').textContent = SP ? L.tagline : L.taglineAll;
  if (SP) {
    const a = animalOf(SP.id), pr = progOf(SP.id), many = a.progs.length > 1;
    $('#species').innerHTML = `<div class="sp-animals">${ANIMALS.map((x) => `<a href="?a=${x.progs[0].id}"${x === a ? ` aria-current="${many ? 'true' : 'page'}"` : ''}>${esc(animalName(L, x))}</a>`).join('')}</div>`
      + (many ? `<div class="sp-progs">${a.progs.map((p) => `<a href="?a=${p.id}"${p === pr ? ' aria-current="page"' : ''}>${esc(spName(L, p.id))}</a>`).join('')}</div>` : '');
  } else $('#species').innerHTML = '';
  $('#species').hidden = !SP;
  renderUnits();
  document.title = SP ? `PPFR ${id2name(L)}: ${L.tagline.toLowerCase()}` : L.homeTitle;
  if (SP) setBusy(working);
}
const id2name = (L) => spName(L, SP.id);
const costDec = () => SP.costDec ?? 2; // dogs and cats: cents per animal per day
const limitUnit = () => ({ pct: '%', gkg: 'g/kg', day: SP.unit })[wayNow(state)];
function renderUnits() { // the heading of the limits and the note under the list
  if (!SP || !state) return;
  const L = t(), way = wayNow(state);
  document.querySelectorAll('[data-unit]').forEach((el) => { el.textContent = limitUnit(); });
  $('#units-note').textContent = [way === 'pct' ? (SP.herd ? L.limitsPctFed : L.limitsPct) : way === 'gkg' ? L.limitsKg : L.limitsDay, L.unitsNote, L.pricesNote].filter(Boolean).join(' ');
}
const costUnit = (set) => SP.costUnit?.(isDaily(set), t()) ?? t().costPer100; // what Formular I1 is per
function renderPick() { // the first screen: choose the animal
  const L = t();
  $('#pick').innerHTML = `<img class="pick-logo" src="img/logo.svg?v=20270102b" alt="" width="514" height="393"><h1 class="pick-title">${esc(L.pickTitle)}</h1><p class="pick-lead">${esc(L.pickLead)}</p>
    <p class="pick-help"><a href="#como-usar" data-howto>${esc(L.howtoFirst)} <span aria-hidden="true">→</span></a></p>
    <ul class="pick-list" style="--n:${ANIMALS.length}">${ANIMALS.map((a) => {
      const name = `<span class="pick-name">${esc(animalName(L, a))}</span><span class="pick-note">${esc(L[a.note])}</span>`, arrow = ' <span aria-hidden="true">→</span>';
      return a.progs.length === 1 // one program: the whole tag is the link; several: one pill per program
        ? `<li><a class="pick-card tag--${a.color}" href="?a=${a.progs[0].id}">${tagSVG()}<span class="pick-ink">${name}<span class="pick-go">${esc(L.pickGo)}${arrow}</span></span></a></li>`
        : `<li><div class="pick-card tag--${a.color}">${tagSVG()}<div class="pick-ink">${name}<span class="pick-progs">${a.progs.map((p) => `<a class="pick-go" href="?a=${p.id}">${esc(spName(L, p.id))}${arrow}</a>`).join('')}</span></div></div></li>`;
    }).join('')}</ul>`;
}
function setBusy(on) {
  const b = $('#formulate');
  working = on;
  b.disabled = !ready || working;
  b.querySelector('span').textContent = !ready ? t().loadingSolver : working ? t().formulating : t().formulate;
}
function renderAll() { renderPage(); stocks.now?.refresh(); }
function renderPage() { renderChrome(); if (!SP) { renderPick(); return; } renderAnimal(); renderIngredients(); renderMarket(); renderMine(); renderResp(); renderSaved(); if (last) { book = last.p.book; renderResult(last); if (stale) markStale(); } }

// ---------- "Como usar": the step-by-step guide ----------
const loadGuide = () => import('./guide.js?v=20270102b'); // only when wanted: three languages of text
async function openGuide() {
  const { guide } = await loadGuide();
  const L = t(), g = guide(lang, SP?.id), dlg = $('#guide'), list = (xs) => `<ul class="g-do">${xs.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;
  dlg.innerHTML = `<header class="ed-head"><h2 id="g-title">${esc(g.title)}</h2><button type="button" class="icon" data-close aria-label="${esc(L.cancel)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
    <div class="ed-body g-body">
      <p class="g-lead">${esc(g.lead)}</p>
      <ol class="g-flow">${g.flow.map(([a, b]) => `<li><strong>${esc(a)}</strong> ${esc(b)}</li>`).join('')}</ol>
      ${g.phases.map((ph) => `<section class="g-phase"><h3>${esc(ph.name)}</h3><ol class="g-steps">${ph.steps.map((s) => `<li class="g-step">
        <h4>${esc(s.title)}${s.optional ? ` <span class="g-tag">${esc(g.optional)}</span>` : ''}${s.only ? ` <span class="g-tag">${esc(s.only)}</span>` : ''}</h4>
        ${list(s.do)}
        <p class="g-why"><strong>${esc(g.why)}</strong> ${esc(s.why)}</p>
        ${s.go && (SP || s.go[0] === '.pick-list') ? `<button type="button" class="act g-go" data-go="${esc(s.go.join('|'))}">${esc(g.go)} <span aria-hidden="true">↗</span></button>` : ''}</li>`).join('')}</ol></section>`).join('')}
      <p class="g-end">${esc(g.end)}</p>
    </div>`;
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.ed-body').scrollTop = 0;
}
function openSources() { // version and sources of each program, from the link in the footer: same dialog as the guide
  const L = t(), dlg = $('#guide');
  dlg.innerHTML = `<header class="ed-head"><h2 id="g-title">${esc(L.sourcesTitle)}</h2><button type="button" class="icon" data-close aria-label="${esc(L.cancel)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8"/></svg></button></header>
    <div class="ed-body g-body">
      <dl class="src">${L.sources.map(([name, text]) => `<div><dt>${esc(name)}</dt><dd>${esc(text)}</dd></div>`).join('')}</dl>
      <p class="g-end">${esc(L.credits3)}</p>
    </div>`;
  if (!dlg.open) dlg.showModal();
  dlg.querySelector('.ed-body').scrollTop = 0;
}
function spot(sels) { // close the guide and point at the part of the page a step talks about
  $('#guide').close();
  const el = sels.split('|').map((q) => document.querySelector(q)).find(Boolean);
  if (!el) return;
  if (el.tagName === 'DETAILS') el.open = true;
  el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  el.classList.remove('spot'); void el.offsetWidth; el.classList.add('spot');
  setTimeout(() => el.classList.remove('spot'), 3200);
}
function bindGuide() {
  document.addEventListener('click', (e) => {
    if (e.target.closest('#stock, [data-stk-first]')) { withStock((X) => X.open()); return; }
    if (e.target.closest('[data-howto]')) { e.preventDefault(); openGuide(); return; }
    if (e.target.closest('[data-sources]')) { e.preventDefault(); openSources(); return; }
    if (e.target.closest('#guide [data-close]')) { $('#guide').close(); return; }
    const go = e.target.closest('#guide [data-go]'); if (go) spot(go.dataset.go);
  });
  if (location.hash === '#como-usar') { history.replaceState(null, '', location.pathname + location.search); openGuide(); }
  if (location.hash === '#fontes') { history.replaceState(null, '', location.pathname + location.search); openSources(); }
}

// ---------- events ----------
function bind() {
  document.addEventListener('click', (e) => {
    const lg = e.target.closest('[data-lang]');
    if (lg) { setLang(lg.dataset.lang); return; }
    const rm = e.target.closest('[data-remove]');
    if (rm) { state.ingredients.splice(+rm.dataset.remove, 1); renderIngredients(); touch(); $('#add').focus(); return; }
    const opt = e.target.closest('#add-list [data-index]');
    if (opt) { pick(+opt.dataset.index); return; }
    const tab = e.target.closest('[role="tab"]');
    if (tab) { selectTab(tab); return; }
    if (e.target.closest('#save')) { saveFormula(); return; }
    if (e.target.closest('#share')) { copyLink(); return; }
    const item = e.target.closest('#saved-list li');
    if (item && e.target.closest('[data-open]')) { openSaved(item.dataset.id); return; }
    if (item && e.target.closest('[data-del]')) {
      const list = readSaved(), f = list.find((x) => x.id === item.dataset.id);
      if (f && confirm(fill(t().delAsk, { x: f.name }))) { writeSaved(list.filter((x) => x !== f)); renderSaved(); refreshCompare(); }
      return;
    }
    if (e.target.closest('#print')) { document.querySelectorAll('[role="tabpanel"]').forEach((p) => (p.hidden = false)); print(); return; }
    if (e.target.closest('#new-ing')) { editIng(null); return; }
    if (e.target.closest('#new-nut')) { editNut(null); return; }
    if (e.target.closest('#new-resp')) { withResp((X) => X.open(null)); return; }
    if (e.target.closest('#market-enz')) { withResp((X) => X.market()); return; }
    const er = e.target.closest('[data-edit-resp]'); if (er) { withResp((X) => X.open(+er.dataset.editResp)); return; }
    const dr = e.target.closest('[data-del-resp]'); if (dr) { const c = state.resp[+dr.dataset.delResp]; if (c?.mk && mineIng(c.index)) { if (delIng(c.index)) { if (ed().open) ed().close(); commitMine(); $('#new-resp').focus(); } return; } // an enzyme of the market: the ingredient came with the curve, and is nothing without it
      if (c && confirm(fill(t().respDel, { x: ingName(c.index) }))) { state.resp = state.resp.filter((y) => y !== c); if (ed().open) ed().close(); respChanged(); $('#new-resp').focus(); } return; }
    if (e.target.closest('#new-z')) { editZ(null); return; }
    if (e.target.closest('[data-safe-see]')) { const b = $('#tab-safe'); selectTab(b); b.focus(); return; }
    if (e.target.closest('[data-safe-off]')) { delete state.safe; touch(); if (ready) $('#setup').requestSubmit(); return; }
    const ur = e.target.closest('[data-use-risk]'); if (ur) { setRisk(ur.dataset.useRisk); if (ready) $('#setup').requestSubmit(); return; }
    if (e.target.closest('#ed-cv-go')) { zFill(); return; }
    const ez = e.target.closest('[data-edit-z]'); if (ez) { editZ(+ez.dataset.editZ); return; }
    const ei = e.target.closest('[data-edit-ing]'); if (ei) { editIng(+ei.dataset.editIng); return; }
    const en = e.target.closest('[data-edit-nut]'); if (en) { editNut(+en.dataset.editNut); return; }
    const di = e.target.closest('[data-del-ing]'); if (di) { if (delIng(+di.dataset.delIng)) { if (ed().open) ed().close(); commitMine(); } return; }
    const dn = e.target.closest('[data-del-nut]'); if (dn) { if (delNut(+dn.dataset.delNut)) { if (ed().open) ed().close(); commitMine(); } return; }
    if (e.target.closest('#editor [data-close]')) { ed().close(); return; }
    if (e.target.closest('#market')) { openMarket(); return; }
    if (e.target.closest('#prices')) { withExtras((X) => X.openPrices()); return; }
    if (e.target.closest('#excel')) { const r = last; withExtras((X) => X.excel(r)); return; }
    if (e.target.closest('#mix-use')) { useAnimals(); return; }
    if (e.target.closest('#market-undo')) { undoMarket(); return; }
    if (e.target.closest('#mine-export')) { exportMine(); return; }
    if (e.target.closest('#mine-import')) { $('#mine-file').click(); return; }
    if (e.target.closest('#reset')) { const d = defaults(), { unit } = state; delete state.unit; state.ingredients = d.ingredients; state.resp?.forEach((c) => { c.off = true; }); renderResp(); if (riskOn()) plainFeeds(); if (SP.resetPrices) { SP.resetPrices(state); renderAnimal(); } syncMilk(); syncExtra(d.set); before = null; renderMarket(); renderIngredients(); touch(); if (unit) setUnit(unit); return; }
    if (!e.target.closest('.combo')) $('#add-list').hidden = true;
  });
  addEventListener('afterprint', () => { const sel = document.querySelector('[role="tab"][aria-selected="true"]'); if (sel) selectTab(sel); });
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.closest('.sel')) wholeText(el.closest('.sel'));
    if (el.id === 'set') { turning++; const st = withSet(state, el.value, json, baseCell); Object.assign(state, { unit: undefined }, st); renderAnimal(); renderIngredients(); renderUnits(); touch(); return; }
    if (el.name === 'unit') { setUnit(el.value); return; }
    if (el.dataset.safe) { setSafe(el.dataset.safe, el.checked); return; }
    if (el.dataset.use) { const x = state.ingredients[+el.dataset.use]; if (el.checked) delete x.off; else x.off = true; el.closest('tr').classList.toggle('is-off', !el.checked); if ($('#risk-with')) $('#risk-with').innerHTML = riskWith(); if (state.resp?.length) renderResp(); touch(); return; }
    if (el.dataset.resp) { const c = state.resp[+el.dataset.resp]; if (el.checked) { delete c.off; for (const o of state.resp) if (o !== c && o.index === c.index) o.off = true; } else c.off = true; respChanged(); document.querySelector(`[data-resp="${el.dataset.resp}"]`)?.focus(); return; }
    if (el.id === 'mix-step') { mixState().step = +el.value; save(); reMix(el); return; }
    if (el.name === 'po-phy') { state.phytase = +el.value; touch(); return; }
    if (el.name === 'risk') { setRisk(el.value); $('input[name="risk"]:checked').focus(); return; }
    if (el.name === 'risk-q') { state.risk.p = +el.value; const i = $('#risk-p'); i.value = plain(state.risk.p); rangeError(i, ...RISK_RANGE); touch(); return; }
    if (el.name === 'skin') {
      state.skin = el.value || null; $('.wheel').style.setProperty('--c', '#' + SKIN[el.value]); $('.skin-hub').textContent = skinName(state.skin);
      touch(); return;
    }
    if (el.name === 'yolk') {
      state.yolk = +el.value; $('.fan').style.setProperty('--c', yolkColor(state.yolk));
      $('.yolk-hub').textContent = state.yolk; $('.fan-now').textContent = yolkText(state.yolk); touch(); return;
    }
    if (el.name === 'energy') { state.energy = el.value; touch(); return; }
    if (el.dataset.mineral) { state.minerals[+el.dataset.mineral] = +el.value; touch(); return; }
    if (el.dataset.pr && el.type === 'radio') {
      const k = el.dataset.pr, v = +el.value;
      if (k === 'emode') { state.profit.energy = v ? Number(baseCell('Formular', 'Z2')) * 10 : null; renderAnimal(); }
      else { state.profit[k] = v; if (k === 'weight') { renderAnimal(); $('input[name="pr-weight"]:checked').focus(); } } // each basis has its own prices
      touch(); return;
    }
    if (el.id === 'pr-strain') { state.profit.strain = el.value; $('#pr-strain-h').textContent = strainHint(el.value); touch(); return; }
    if (el.dataset.calc && (el.type === 'radio' || el.tagName === 'SELECT')) { state.calc[state.set][el.dataset.calc] = +el.value; touch(); return; }
    if (el.id === 'mk-uf' || el.name === 'mk-region') { marketList(); return; }
    if (el.id === 'ed-from') { needFrom(); zTable(); return; }
    if (el.id === 'ed-copy') { if (el.value) copyInto(+el.value); return; }
    if (el.id === 'mine-file') { if (el.files[0]) importMine(el.files[0]); el.value = ''; return; }
    if (el.id === 'compare') { compareId = el.value || null; refreshCompare(); $('#compare')?.focus(); return; }
    if (el.classList.contains('saved-name')) {
      const list = readSaved(), f = list.find((x) => x.id === el.closest('li').dataset.id);
      if (f) { f.name = el.value.trim() || f.name; writeSaved(list); refreshCompare(); }
      return;
    }
    if (el.name === 'nf') { onlyActive = el.value === 'active'; $('table.nutrients')?.classList.toggle('only-active', onlyActive); }
  });
  document.addEventListener('input', (e) => {
    const el = e.target, v = parseNum(el.value);
    const row = el.closest('#ing-body tr');
    if (row && el.dataset.k) {
      const x = state.ingredients[+row.dataset.i], k = el.dataset.k;
      const bad = v === null ? k === 'cost' : Number.isNaN(v) || v < 0 || (k === 'max' && v < (x.min ?? 0));
      el.setAttribute('aria-invalid', bad);
      x[k] = v === null ? (k === 'cost' ? null : k === 'min' ? 0 : UNIT.libLimit(SP, state, SP.defMax)) : v;
      touch(); return;
    }
    if (el.dataset.calc && el.type !== 'radio' && el.tagName !== 'SELECT') {
      const f = CALCS[state.set].fields.find((q) => q.id === el.dataset.calc), sc = f.scale || 1;
      if (!rangeError(el, f.min / sc, f.max / sc, Math.log10(sc))) { state.calc[state.set][f.id] = f.exact ? v : Math.round(v * sc); touch(); }
      return;
    }
    if (el.dataset.pr && el.type !== 'radio' && el.tagName !== 'SELECT') { // radios also fire input: the change handler takes them
      if (!rangeError(el, +el.dataset.min, +el.dataset.max)) { const k = el.dataset.pr; state.profit[k] = k === 'age' ? Math.round(v) : v; touch(); }
      return;
    }
    if (el.id === 'maxIntake') { if (!rangeError(el, ...(SP.intakeRange ?? [200, 20000]))) { state.maxIntake = v; touch(); } return; }
    if (el.id === 'phytase') { if (!rangeError(el, +el.dataset.min, +el.dataset.max)) { state.phytase = v; touch(); } return; }
    if (el.id === 'risk-p') { if (!rangeError(el, ...RISK_RANGE)) { state.risk.p = v; document.querySelectorAll('input[name="risk-q"]').forEach((q) => { q.checked = +q.value === v; }); touch(); } return; }
    if (el.id === 'risk-cv') { if (!rangeError(el, ...CV_RANGE)) { state.risk.cv = v; touch(); } return; }
    if (el.dataset.prob) { if (!rangeError(el, +el.dataset.min, +el.dataset.max)) { state.prob[+el.dataset.prob] = v; touch(); } return; }
    if (el.dataset.zprob) { if (!rangeError(el, +el.dataset.min, +el.dataset.max)) { mineIng(+el.dataset.zprob).z.p = v; saveMine(); renderIngredients(); touch(); } return; }
    if (el.id === 'mk-freight') { if (!rangeError(el, 0, 5000)) marketList(); return; }
    if (el.id === 'ed-p') { rangeError(el, 1, 99); zUpdate(); return; }
    if (el.dataset.sd) { readNum(el); $('#ed-sd-r').dataset.err = ''; zUpdate(); return; }
    if (el.id === 'batch') { if (v > 0) { state.batch = v; save(); reMix(el); } return; }
    if (el.id === 'mix-cap') { const bad = Number.isNaN(v) || v < 0; el.setAttribute('aria-invalid', bad); if (!bad) { mixState().cap = v ?? 0; save(); reMix(el); } return; }
    if (el.dataset.mix) { const bad = Number.isNaN(v) || v < 0; el.setAttribute('aria-invalid', bad); if (!bad) { mixState()[el.dataset.mix] = v ?? 0; save(); const M = mixState(); $('#mix-use').disabled = !(M.n * M.kg * M.days > 0); } return; }
    if (el.id === 'ed-filter') { filterEditor(el.value); return; }
    if (el.id === 'add') search(el.value);
  });
  ed().addEventListener('submit', (e) => { e.preventDefault(); saveEditor(e.target); });
  $('#saved-list').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('.saved-name')) { e.preventDefault(); e.target.blur(); } });
  $('#add').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!matches.length) return; e.preventDefault();
      active = (active + (e.key === 'ArrowDown' ? 1 : -1) + matches.length) % matches.length;
      document.querySelectorAll('#add-list [role="option"]').forEach((o, k) => o.setAttribute('aria-selected', k === active));
      $('#add').setAttribute('aria-activedescendant', 'opt-' + matches[active]);
      $('#opt-' + matches[active])?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') { if (active >= 0) { e.preventDefault(); pick(matches[active]); } }
    else if (e.key === 'Escape') { e.target.value = ''; search(''); }
  });
  $('#result').addEventListener('keydown', (e) => {
    const tab = e.target.closest('[role="tab"]'); if (!tab || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    const tabs = [...document.querySelectorAll('[role="tab"]')], i = tabs.indexOf(tab);
    const j = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    e.preventDefault(); selectTab(tabs[j]); tabs[j].focus();
  });
  $('#setup').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!ready) return;
    if (!fieldsOk()) { document.querySelector('#animal [aria-invalid="true"]')?.focus(); return; }
    await formulate();
    if (matchMedia('(max-width: 899px)').matches) $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}
function selectTab(tab) {
  document.querySelectorAll('[role="tab"]').forEach((b) => { const on = b === tab; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $('#' + b.getAttribute('aria-controls')).hidden = !on; });
  if ((tab.id === 'tab-curves' || tab.id === 'tab-phases') && last && $('#' + tab.getAttribute('aria-controls')).hasAttribute('data-pending')) openExtra(tab.id.slice(4));
  if (tab.id === 'tab-costs' && last) computeCosts(last);
  if (tab.id === 'tab-risk' && last) computeModes(last);
}
function openSaved(id) {
  const f = readSaved().find((x) => x.id === id);
  if (!f) return;
  const { custom, ...st } = structuredClone(f.st), added = custom ? adopt(custom) : { m: mine, map: new Map() };
  if (!added) { toast(t().mineFull); return; }
  if (added.m !== mine) { mine = added.m; saveMine(); refreshLib(); renderMine(); }
  st.ingredients = st.ingredients.map((x) => ({ ...x, index: added.map.get(x.index) ?? x.index })).filter((x) => LIB.includes(x.index));
  const resp = takeCurves(goodCurves(curvesOn({ ...f.st }).map((c) => ({ ...c, index: added.map.get(c.index) ?? c.index }))));
  Object.assign(state, { unit: undefined, safe: undefined }, SP.upgrade?.(st) ?? st, { species: SP.id, resp });
  before = null; renderMarket();
  save(); renderAnimal(); renderIngredients(); renderUnits(); renderResp(); touch();
  if (ready) $('#setup').requestSubmit();
}

// ---------- start ----------
// On the choice screen: the solver (the largest file) downloads while the user chooses. Not on a data-saving connection.
function prefetchSolver() {
  if (navigator.connection?.saveData) return;
  const go = () => setTimeout(() => { fetch('vendor/highs-lite.wasm?v=1', { priority: 'low' }).then((r) => r.arrayBuffer()).catch(() => {}); }, 300);
  if (document.readyState === 'complete') go(); else addEventListener('load', go);
}
// Keeps the site's files on the device (sw.js), so the next visits do not download them again.
function keepFiles() {
  if (!navigator.serviceWorker) return;
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then((r) => {
    const texts = Object.keys(LANGS).map((l) => `js/i18n/${l}.js?v=20270102b`), own = [...texts, ...(SP ? ['js/solver-worker.js?v=20270102b', 'vendor/highs.mjs?v=20270102b', 'vendor/highs-lite.wasm?v=1'] : [])].map((u) => new URL(u, document.baseURI).href);
    r.active.postMessage([...new Set([...performance.getEntriesByType('resource').map((x) => x.name), ...own])]);
  }).catch(() => {});
}
async function start() {
  lang = loadLang(); await loadText(lang);
  const link = readHash(), id = hashSpecies(link) ?? new URLSearchParams(location.search).get('a');
  if (!SPECIES[id]) { // no animal chosen yet: the choice screen
    if (link === false) history.replaceState(null, '', location.pathname);
    $('#pick').hidden = false; $('.work').hidden = true;
    renderAll();
    bindGuide(); if (stockKept()) withStock();
    prefetchSolver();
    document.addEventListener('click', (e) => {
      const lg = e.target.closest('[data-lang]');
      if (lg) setLang(lg.dataset.lang);
    });
    return;
  }
  useSpecies(id);
  if (new URLSearchParams(location.search).get('a') !== id) history.replaceState(null, '', `?a=${id}${location.hash}`);
  startSolver();
  renderChrome(); // the header and the titles, before the data arrive
  loading = call('init', { species: id });
  loading.catch(() => {}); // reported where it is awaited
  const getJSON = async (u) => (await fetch(u + '?v=20270102b')).json();
  const [b, patch] = await Promise.all([getJSON(served(SP.book)), SP.patch && getJSON(served(SP.patch))]);
  json = patch ? withProfit(b, patch) : b;
  book = base = new SP.Engine(json, null).book;
  COMP = MINE.compCols(json, SP);
  mine = loadMine();
  refreshLib();
  state = load();
  const shared = fromHash();
  if (shared) { Object.assign(state, shared); save(); }
  renderAll(); bind(); bindGuide(); if (stockKept()) withStock();
  document.documentElement.classList.remove('loading');
  if (shared !== null) toast(shared ? t().fromLink : t().linkBad);
  addEventListener('hashchange', () => { // a link pasted into a tab that already has the app open
    const d = readHash();
    if (d && hashSpecies(d) !== SP.id) { location.replace(`?a=${hashSpecies(d)}${location.hash}`); return; } // the other animal: its own page
    const st = fromHash();
    if (st === null) return;
    toast(st ? t().fromLink : t().linkBad);
    if (!st) return;
    before = null; renderMarket();
    Object.assign(state, st); save(); renderAnimal(); renderIngredients(); renderUnits(); renderMine(); renderResp(); touch();
    if (ready) $('#setup').requestSubmit();
  });
  // The worker reads the species' Google Sheet (the author's data) over the embedded Excel copy and says which cells differ.
  try {
    const { changed } = await loading;
    fromSheet = changed.map((c) => [c.sheet, c.cell, c.to]);
    if (changed.length) { console.info('Sheet values that differ from the Excel copy:', changed); applyToBook(json, fromSheet); }
    ready = true;
  } catch (e) { console.error(e); toast(String(e.message || e)); }
  book = base = new SP.Engine(json, null).book; // names and defaults now come from the sheet
  const moved = MINE.relocate(SP, baseCell, mine); // a row the author has since filled: the user's ingredient moves
  if (moved.size) { state.ingredients.forEach((x) => { x.index = moved.get(x.index) ?? x.index; }); state.resp?.forEach((c) => { c.index = moved.get(c.index) ?? c.index; }); saveMine(); save(); }
  refreshLib();
  renderChrome(); renderAnimal(); renderIngredients(); renderMine(); renderResp();
  if (ready) await formulate();
}
start().finally(() => { document.documentElement.classList.remove('loading'); loadGuide().catch(() => {}); keepFiles(); });
