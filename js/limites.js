// The Safety tab and the warning above the tabs: the feed against the limits of js/limites-dados.js, by nutrient and by ingredient. js/app.js gives `app`,
// as to js/extras.js. The words are here, apart from js/i18n; the three languages have the same keys (tests/test_limites.mjs).
import * as D from './limites-dados.js?v=20270102a';

const pt = {
  lead: 'Limites para a saúde do animal: o máximo que ele tolera de cada nutriente e o mínimo de que precisa de fibra e de outros componentes. Não são as exigências nutricionais, que ficam na aba Nutrientes.',
  basis: { 88: 'Valores por kg de ração com 88% de matéria seca.', 100: 'Valores na matéria seca da dieta.' },
  keepN: 'Manter a fórmula dentro dos limites de nutrientes', keepNHint: 'Quando há mais de um limite, é usado o mais rigoroso.', keepI: 'Manter cada ingrediente dentro da inclusão máxima', keepHint: 'A dieta é formulada novamente. O custo pode aumentar.',
  nutH: 'Nutrientes', ingH: 'Ingredientes', nutrient: 'Nutriente', ingredient: 'Ingrediente', inFeed: 'Na dieta', limits: 'Limites', state: 'Situação', usual: 'uso comum', atLeast: 'mín.', atMost: 'máx.', dmShare: 'Participação na matéria seca da dieta.', feedShare: 'Participação na ração.',
  level: ['Dentro do limite', 'Atenção', 'Fora do limite'], under: 'Abaixo do mínimo', over: 'Acima do máximo', ofMax: '{x}% do máximo', book: 'na planilha original: {x}',
  none: 'Nenhum ingrediente desta fórmula tem limite de inclusão cadastrado.', bannerBad: 'Fora do limite de segurança:', bannerWarn: 'Atenção aos limites de segurança:', see: 'Ver limites', hi: '{x}, {v} (máximo {m})', lo: '{x}, {v} (mínimo {m})', zero: '{x} (não recomendado)',
  how: '“Fora do limite” indica que a dieta passou de todos os valores publicados, inclusive do que o animal tolera. “Atenção” indica que passou do valor mais rigoroso, como um limite oficial ou uma recomendação de manejo. Nutrientes sem valor na tabela de ingredientes contam como zero. A tolerância varia com a fonte do mineral, o tempo de uso e o teor na água. A decisão cabe ao responsável técnico.',
  kinds: {
    book: 'A inclusão máxima dos ingredientes vem das tabelas da planilha original do PPFR.', allium: 'Alho, cebola e alho-poró destroem os glóbulos vermelhos de cães e gatos e não devem ser usados.', cocoa: 'Produtos com chocolate contêm teobromina, tóxica para cães e gatos. Evite o uso.',
    castor: 'O farelo de mamona contém ricina, muito tóxica. Somente o farelo destoxificado, com laudo, pode ser usado.', cotton: 'O máximo de farelo e de caroço de algodão considera o teor mais alto de gossipol livre permitido nesses ingredientes. Com laudo de teor menor, a inclusão pode ser maior.',
  },
  sources: 'Fontes', n: { CF: 'Fibra bruta', NDF: 'Fibra (FDN)', ADF: 'Fibra (FDA)', Starch: 'Amido', Vol: 'Volumoso', EE: 'Gordura (EE)', NNP: 'Proteína da ureia (NNP)', CaP: 'Relação cálcio:fósforo', Ca: 'Cálcio', P: 'Fósforo total', Mg: 'Magnésio', Na: 'Sódio', K: 'Potássio', S: 'Enxofre', Cu: 'Cobre', Zn: 'Zinco', Fe: 'Ferro', Mn: 'Manganês', Se: 'Selênio', I: 'Iodo', Co: 'Cobalto', Mo: 'Molibdênio', F: 'Flúor', Pb: 'Chumbo', Cd: 'Cádmio', Ni: 'Níquel', V: 'Vanádio', Cr: 'Cromo', A: 'Vitamina A', D: 'Vitamina D', E: 'Vitamina E', Lys: 'Lisina', Met: 'Metionina', Arg: 'Arginina', Trp: 'Triptofano', LA: 'Ácido linoleico' },
  iu: 'UI/kg', ofCP: '% da PB',
};
const en = {
  lead: 'Limits for the health of the animal: the most it tolerates of each nutrient, and the least it needs of fibre and other components. They are not the nutrient requirements, which are in the Nutrients tab.',
  basis: { 88: 'Figures per kg of feed with 88% dry matter.', 100: 'Figures on the dry matter of the diet.' },
  keepN: 'Keep the formula within the nutrient limits', keepNHint: 'Where there is more than one limit, the strictest is used.', keepI: 'Keep each ingredient within its maximum inclusion', keepHint: 'The diet is formulated again. The cost may rise.',
  nutH: 'Nutrients', ingH: 'Ingredients', nutrient: 'Nutrient', ingredient: 'Ingredient', inFeed: 'In the diet', limits: 'Limits', state: 'Status', usual: 'usual', atLeast: 'min.', atMost: 'max.', dmShare: 'Share of the dry matter of the diet.', feedShare: 'Share of the feed.',
  level: ['Within the limit', 'Attention', 'Out of the limit'], under: 'Below the minimum', over: 'Above the maximum', ofMax: '{x}% of the maximum', book: 'in the original workbook: {x}',
  none: 'No ingredient of this formula has an inclusion limit on record.', bannerBad: 'Out of the safety limit:', bannerWarn: 'Attention to the safety limits:', see: 'See the limits', hi: '{x}, {v} (maximum {m})', lo: '{x}, {v} (minimum {m})', zero: '{x} (not recommended)',
  how: '“Out of the limit” means that the diet is past all the published figures, including what the animal tolerates. “Attention” means that it is past the strictest figure, such as an official limit or a feeding recommendation. Nutrients without a figure in the ingredient table count as zero. Tolerance varies with the source of the mineral, the time of use and the content of the water. The decision belongs to the nutritionist in charge.',
  kinds: {
    book: 'The maximum inclusion of the ingredients comes from the tables of the original PPFR workbook.', allium: 'Garlic, onion and leek destroy the red blood cells of dogs and cats and must not be used.', cocoa: 'Products with chocolate contain theobromine, toxic to dogs and cats. Avoid them.',
    castor: 'Castor meal contains ricin, which is highly toxic. Only detoxified meal, with a laboratory report, can be used.', cotton: 'The maximum of cottonseed and cottonseed meal assumes the highest free gossypol allowed in these ingredients. With a report of a lower content, more can be included.',
  },
  sources: 'Sources', n: { CF: 'Crude fibre', NDF: 'Fibre (NDF)', ADF: 'Fibre (ADF)', Starch: 'Starch', Vol: 'Forage', EE: 'Fat (EE)', NNP: 'Protein from urea (NPN)', CaP: 'Calcium:phosphorus ratio', Ca: 'Calcium', P: 'Total phosphorus', Mg: 'Magnesium', Na: 'Sodium', K: 'Potassium', S: 'Sulphur', Cu: 'Copper', Zn: 'Zinc', Fe: 'Iron', Mn: 'Manganese', Se: 'Selenium', I: 'Iodine', Co: 'Cobalt', Mo: 'Molybdenum', F: 'Fluorine', Pb: 'Lead', Cd: 'Cadmium', Ni: 'Nickel', V: 'Vanadium', Cr: 'Chromium', A: 'Vitamin A', D: 'Vitamin D', E: 'Vitamin E', Lys: 'Lysine', Met: 'Methionine', Arg: 'Arginine', Trp: 'Tryptophan', LA: 'Linoleic acid' },
  iu: 'IU/kg', ofCP: '% of CP',
};
const es = {
  lead: 'Límites para la salud del animal: el máximo que tolera de cada nutriente y el mínimo que necesita de fibra y de otros componentes. No son los requerimientos nutricionales, que están en la pestaña Nutrientes.',
  basis: { 88: 'Valores por kg de alimento con 88% de materia seca.', 100: 'Valores en la materia seca de la dieta.' },
  keepN: 'Mantener la fórmula dentro de los límites de nutrientes', keepNHint: 'Cuando hay más de un límite, se usa el más riguroso.', keepI: 'Mantener cada ingrediente dentro de la inclusión máxima', keepHint: 'La dieta se formula nuevamente. El costo puede aumentar.',
  nutH: 'Nutrientes', ingH: 'Ingredientes', nutrient: 'Nutriente', ingredient: 'Ingrediente', inFeed: 'En la dieta', limits: 'Límites', state: 'Situación', usual: 'uso común', atLeast: 'mín.', atMost: 'máx.', dmShare: 'Participación en la materia seca de la dieta.', feedShare: 'Participación en el alimento.',
  level: ['Dentro del límite', 'Atención', 'Fuera del límite'], under: 'Por debajo del mínimo', over: 'Por encima del máximo', ofMax: '{x}% del máximo', book: 'en la planilla original: {x}',
  none: 'Ningún ingrediente de esta fórmula tiene límite de inclusión registrado.', bannerBad: 'Fuera del límite de seguridad:', bannerWarn: 'Atención a los límites de seguridad:', see: 'Ver límites', hi: '{x}, {v} (máximo {m})', lo: '{x}, {v} (mínimo {m})', zero: '{x} (no recomendado)',
  how: '“Fuera del límite” indica que la dieta superó todos los valores publicados, incluso lo que el animal tolera. “Atención” indica que superó el valor más riguroso, como un límite oficial o una recomendación de manejo. Los nutrientes sin valor en la tabla de ingredientes cuentan como cero. La tolerancia varía con la fuente del mineral, el tiempo de uso y el contenido en el agua. La decisión corresponde al responsable técnico.',
  kinds: {
    book: 'La inclusión máxima de los ingredientes proviene de las tablas de la planilla original del PPFR.', allium: 'El ajo, la cebolla y el puerro destruyen los glóbulos rojos de perros y gatos y no deben usarse.', cocoa: 'Los productos con chocolate contienen teobromina, tóxica para perros y gatos. Evite su uso.',
    castor: 'La harina de ricino contiene ricina, muy tóxica. Solo puede usarse la harina destoxificada, con análisis de laboratorio.', cotton: 'El máximo de harina y de semilla de algodón considera el contenido más alto de gosipol libre permitido en esos ingredientes. Con un análisis de contenido menor, la inclusión puede ser mayor.',
  },
  sources: 'Fuentes', n: { CF: 'Fibra cruda', NDF: 'Fibra (FDN)', ADF: 'Fibra (FDA)', Starch: 'Almidón', Vol: 'Forraje', EE: 'Grasa (EE)', NNP: 'Proteína de la urea (NNP)', CaP: 'Relación calcio:fósforo', Ca: 'Calcio', P: 'Fósforo total', Mg: 'Magnesio', Na: 'Sodio', K: 'Potasio', S: 'Azufre', Cu: 'Cobre', Zn: 'Zinc', Fe: 'Hierro', Mn: 'Manganeso', Se: 'Selenio', I: 'Yodo', Co: 'Cobalto', Mo: 'Molibdeno', F: 'Flúor', Pb: 'Plomo', Cd: 'Cadmio', Ni: 'Níquel', V: 'Vanadio', Cr: 'Cromo', A: 'Vitamina A', D: 'Vitamina D', E: 'Vitamina E', Lys: 'Lisina', Met: 'Metionina', Arg: 'Arginina', Trp: 'Triptófano', LA: 'Ácido linoleico' },
  iu: 'UI/kg', ofCP: '% de la PB',
};
export const X = { pt, en, es };

const ICON = ['<path d="M3.5 8.4l3 3 6-6.6"/>', '<path d="M8 2.2L14.6 13.6H1.4z"/><path d="M8 6.6v3.2M8 11.6v.2"/>', '<circle cx="8" cy="8" r="6.3"/><path d="M5.6 5.6l4.8 4.8M10.4 5.6l-4.8 4.8"/>'];
const icon = (k) => `<svg viewBox="0 0 16 16" aria-hidden="true">${ICON[k]}</svg>`;

export function setup(app) {
  const { $, esc, fill } = app, x = () => X[app.lang];
  const unit = (k) => (k === 'NNP' ? x().ofCP : D.UNIT(k) === 'UI/kg' ? x().iu : D.UNIT(k)), figure = (v) => (Math.abs(v) >= 1000 ? Math.round(v) : +v.toPrecision(3)).toLocaleString(document.documentElement.lang, { maximumFractionDigits: 4 });
  const val = (k, v) => { const u = unit(k); return `${figure(v)}${!u ? '' : u[0] === '%' ? u : ' ' + u}`; };
  const near = (v, l, low) => (low ? Math.max : Math.min)(...l.map(([y]) => y)); // the strictest figure
  const reviewed = (r) => (r.safety ??= D.review(app.SP, r.st, r.p, r.s.E));
  // the figure to tell of: past all of them, the one the animal tolerates; past some, the one passed
  const told = (o) => { const l = o[o.side], past = l.filter(([y]) => (o.side === 'max' ? o.v > y : o.v < y)), firm = past.filter(([, , soft]) => !soft); return near(0, o.level === 2 && firm.length ? firm : past, o.side === 'min'); };

  function banner(r) { // above the tabs: only what is past a limit of safety; the workbook's maximum inclusion, a matter of practice, is told in the tab
    const box = $('#safe-banner'); if (!box) return; const T = x(), { nut, ing } = reviewed(r);
    const all = [...nut.filter((o) => o.level).map((o) => ({ level: o.level, t: fill(o.side === 'max' ? T.hi : T.lo, { x: T.n[o.key], v: val(o.key, o.v), m: val(o.key, told(o)) }) })),
      ...ing.filter((o) => o.level && o.kind !== 'book').map((o) => ({ level: o.level, t: o.max > 0 ? fill(T.hi, { x: app.ingName(o.index).trim(), v: `${figure(o.v)}%`, m: `${figure(o.max)}%` }) : fill(T.zero, { x: app.ingName(o.index).trim() }) }))];
    const top = all.some((o) => o.level === 2) ? 2 : 1, list = all.filter((o) => o.level === top);
    const n = $('#safe-n'); if (n) { const k = all.length + ing.filter((o) => o.level && o.kind === 'book').length; n.hidden = !k; n.textContent = k || ''; }
    box.hidden = !list.length; box.className = `safe-banner is-${top}`;
    box.innerHTML = list.length ? `${icon(top)}<p><strong>${esc(top === 2 ? T.bannerBad : T.bannerWarn)}</strong> ${esc(list.slice(0, 3).map((o) => o.t).join('; '))}${list.length > 3 ? ` +${list.length - 3}` : ''}. <button type="button" class="link" data-safe-see>${esc(T.see)}</button></p>` : '';
  }
  const status = (level, text, sub) => `<td class="safe-s is-${level}"><span>${icon(level)}${esc(text)}</span>${sub ? `<small>${esc(sub)}</small>` : ''}</td>`;
  function panel(r) {
    const box = $('#panel-safe'); if (!box) return; const T = x(), L = app.t(), id = app.SP.id, { nut, ing } = reviewed(r), on = r.st.safe ?? {}, used = new Set(), old = D.BOOK[id] ?? {};
    const src = (s) => { used.add(s); return `<small>${esc(D.SRC[s].y)}</small>`; };
    const lines = (o) => ['min', 'max'].flatMap((side) => (o[side] ?? []).map(([v, s]) => `<span>${esc(side === 'min' ? T.atLeast : T.atMost)} <b>${esc(val(o.key, v))}</b> ${src(s)}</span>`)).join('')
      + (old[o.key] && o.max && !o.max.some(([v]) => Math.abs(v - old[o.key]) < 1e-9) ? `<span class="was"><small>${esc(fill(T.book, { x: val(o.key, old[o.key]) }))}</small></span>` : '');
    const rows = (l, go) => [...l].sort((a, b) => b.level - a.level).map(go).join('');
    const kinds = [...new Set(ing.map((o) => o.kind))];
    const body = `<p class="legend lead">${esc(T.lead)}</p>
      <div class="safe-keep"><label><input type="checkbox" data-safe="n"${on.n ? ' checked' : ''}><span>${esc(T.keepN)}</span></label><label><input type="checkbox" data-safe="i"${on.i ? ' checked' : ''}><span>${esc(T.keepI)}</span></label><p class="legend">${esc(T.keepHint)} ${esc(T.keepNHint)}</p></div>
      <h3 class="costs-h">${esc(T.nutH)}</h3><p class="legend">${esc(T.basis[D.BASIS(id)])}</p>
      <table class="data safe-t"><thead><tr><th scope="col">${esc(T.nutrient)}</th><th scope="col" class="n">${esc(T.inFeed)}</th><th scope="col">${esc(T.limits)}</th><th scope="col">${esc(T.state)}</th></tr></thead><tbody>
      ${rows(nut, (o) => `<tr><th scope="row">${esc(T.n[o.key])}</th><td class="n fig prov">${esc(val(o.key, o.v))}</td><td class="safe-l fig">${lines(o)}</td>${status(o.level, o.level === 0 ? T.level[0] : o.level === 2 ? T.level[2] : T.level[1], o.level ? (o.side === 'max' ? T.over : T.under) : o.max ? fill(T.ofMax, { x: ((p) => (p > 0 && p < 0.5 ? '<1' : app.fmt(p, 0)))((100 * o.v) / near(0, o.max)) }) : '')}</tr>`)}</tbody></table>
      <h3 class="costs-h">${esc(T.ingH)}</h3>${ing.length ? `<p class="legend">${esc(D.dryShare(id) ? T.dmShare : T.feedShare)}</p>
      <table class="data safe-t"><thead><tr><th scope="col">${esc(T.ingredient)}</th><th scope="col" class="n">${esc(T.inFeed)}</th><th scope="col">${esc(T.limits)}</th><th scope="col">${esc(T.state)}</th></tr></thead><tbody>
      ${rows(ing, (o) => `<tr><th scope="row">${esc(app.ingName(o.index))}</th><td class="n fig prov">${esc(figure(o.v))}%</td><td class="safe-l fig">${o.usual == null ? '' : `<span>${esc(T.usual)} <b>${esc(figure(o.usual))}%</b></span>`}<span>${esc(T.atMost)} <b>${esc(figure(o.max))}%</b> ${src(o.src)}</span></td>${status(o.level, T.level[o.level], o.level ? T.over : '')}</tr>`)}</tbody></table>
      ${kinds.map((k) => `<p class="legend">${esc(T.kinds[k])}</p>`).join('')}` : `<p class="legend">${esc(T.none)}</p>`}
      <p class="legend">${esc(T.how)}</p>
      <details class="safe-src"><summary>${esc(T.sources)}</summary><ul>${Object.keys(D.SRC).filter((s) => used.has(s)).map((s) => `<li><b>${esc(D.SRC[s].y)}</b>. ${esc(D.SRC[s].t)}${D.SRC[s].u ? ` <a href="${esc(D.SRC[s].u)}" target="_blank" rel="noopener">${esc(new URL(D.SRC[s].u).hostname.replace(/^www\./, ''))}</a>` : ''}</li>`).join('')}</ul></details>`;
    box.innerHTML = body; box.removeAttribute('data-pending');
  }
  return { show(r) { banner(r); panel(r); } };
}
