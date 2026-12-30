// Writes the text pages of each animal (racao-para-…/index.html, suplemento-…/index.html), the links to them in index.html and the
// sitemap. They are what search engines and AI assistants read: the app itself is empty without JavaScript.
// Every figure comes from the engine, with the table the app uses. Run again after changing a table or the version stamp:
//   node tools/paginas.mjs          (--check: prints each table beside the app's own name for it)
import fs from 'node:fs';
import { SPECIES } from '../js/species.js';
import { tr, load } from '../js/i18n.js';
import { write } from './planilhas.mjs';
const root = new URL('..', import.meta.url), read = (f) => fs.readFileSync(new URL(f, root), 'utf8'), CHECK = process.argv.includes('--check');
await Promise.all(['pt', 'en', 'es'].map(load)); if (!CHECK) write();
const V = /const V = '(\w+)'/.exec(read('sw.js'))[1], SITE = 'https://ppfr-racoes.github.io/', TODAY = new Date().toLocaleDateString('sv');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// ---------- the figures ----------
const apps = {};
function app(id) {
  if (apps[id]) return apps[id];
  const SP = SPECIES[id], json = JSON.parse(read(SP.book)), b = new SP.Engine(json, null).book, get = (s, a) => b.get(s, a), scale = SP.limitScale ?? 1, ingredients = [];
  for (let r = 5; r < 5 + (SP.maxIngs ?? 30); r++) {
    const saved = get('Ingredientes', 'B' + r), index = saved > 1 ? SP.listIndex?.(r, saved) ?? saved : saved;
    if (SP.isFeed ? SP.isFeed(index) : index > 1) ingredients.push({ index, cost: get('Ingredientes', 'C' + r), min: (get('Ingredientes', 'D' + r) ?? 0) * scale, max: (get('Ingredientes', 'E' + r) ?? SP.defMax / scale) * scale });
  }
  const calc = {};
  for (const [c, x] of Object.entries(SP.CALCS)) calc[c] = Object.fromEntries(x.fields.map((f) => [f.id, f.def ?? get(x.sheet, f.cell) ?? 0]));
  return apps[id] = { SP, json, st: { v: 1, species: id, calc, ingredients, ...SP.defaults(get) }, get, feeds: SP.lib(get).length, tables: SP.GROUPS.filter((g) => g.id !== 'calc').reduce((n, g) => n + g.cols.length, 0) };
}
function minimum(id, set, over, rows, name) { // the minimum of the first of these Formular rows that has one; name: what the row must be called
  const { SP, json, st } = app(id), p = new SP.Engine(json, null), g = (s, a) => p.book.get(s, a);
  SP.configure(p, { ...st, set, calc: over ? { ...st.calc, [set]: { ...st.calc[set], ...over } } : st.calc });
  for (const r of [rows].flat()) {
    const v = g('Formular', 'I' + r);
    if (typeof v !== 'number' || !v) continue;
    if (!SP.nutName(g, r, 'pt').toLowerCase().includes(name)) throw new Error(`${id} row ${r} is ${SP.nutName(g, r, 'pt')}, not ${name}`);
    return v;
  }
  throw new Error(`${id} ${set}: no minimum for ${name}`);
}
const br = (v, d) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
// nuts: [heading, Formular row(s), part of the row's name, decimals, factor]; sets: [label, set, calculator inputs]
function table({ id, title, first, nuts, sets, flip, src }) {
  const val = sets.map(([label, set, over]) => {
    if (CHECK) console.log(id, '|', label, '=', app(id).SP.setLabel(set, (c) => app(id).get('Nutrientes', c), tr('pt', id), 'pt-BR'), over ? JSON.stringify(over) : '');
    return nuts.map(([, rows, name, d, k = 1]) => br(minimum(id, set, over, rows, name) * k, d));
  });
  const heads = flip ? sets.map((s) => s[0]) : nuts.map((n) => n[0]), body = flip ? nuts.map((n, i) => [n[0], ...val.map((v) => v[i])]) : sets.map((s, i) => [s[0], ...val[i]]);
  return panel(title, tableHTML(first, heads, body, 'data nums') + `\n      <p class="src">${esc(src)}</p>`);
}
const tableHTML = (first, heads, body, cls) => `<table class="${cls}">
        <thead><tr>${[first, ...heads].map((h) => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead>
        <tbody>
${body.map(([h, ...c]) => `          <tr><th scope="row">${esc(h)}</th>${c.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('\n')}
        </tbody>
      </table>`;
const panel = (title, html, wide) => `    <section class="panel${wide ? ' wide' : ''}">
      <h2>${esc(title)}</h2>
      ${html}
    </section>`;
const kcal = (rows, name = 'energia', k = 1) => ['Energia metabolizável (kcal/kg)', rows, name, 0, k];

// ---------- the pages ----------
const ROST = 'Valores utilizados pelo programa, com base em Rostagno et al., 2024.';
const PRICE = 'O custo mínimo depende dos preços informados. Os preços iniciais são apenas um exemplo e devem ser atualizados antes do uso.';
const FEEDS = (n, unit = 'ingredientes') => `Escolha até ${n} ${unit} e informe o preço por kg praticado na sua região.`;
const LIMITS = 'Defina, se necessário, a quantidade mínima e a máxima de cada ingrediente.';
const FREE = ['O programa é gratuito?', 'Sim. O acesso é livre, sem cadastro e sem instalação.'], PRIVATE = ['Os preços e as fórmulas ficam públicos?', 'Não. Eles ficam armazenados somente no seu navegador.'];
const OWN = ['É possível adicionar um ingrediente que não está na lista?', 'Sim. Informe a composição e o preço do ingrediente, e ele passa a fazer parte da sua lista.'];
const TAIL = 'Funciona no navegador, sem instalação e sem cadastro.';
const out = (what) => `Clique em Formular. O programa apresenta a fórmula, ${what}, os níveis de cada nutriente e a ficha de mistura para impressão.`;

const PAGES = [
  { slug: 'racao-para-suinos', link: 'Suínos', id: 'suinos', color: 'yellow', h1: 'Ração de custo mínimo para suínos',
    title: 'Ração para suínos: formulação de custo mínimo para leitões, crescimento, terminação e porcas',
    desc: 'Programa gratuito para formular ração de custo mínimo para suínos: leitões, crescimento, terminação, gestação e lactação. Exigências de Rostagno et al., 2017 e 2024, e do NRC, 2012.',
    lead: 'O PPFR é um programa gratuito que calcula a ração mais barata capaz de atender às exigências nutricionais de leitões, suínos em crescimento e terminação e porcas em gestação ou lactação.',
    tables: () => [
      { id: 'suinos', title: 'Exigências por fase', first: 'Fase e peso', nuts: [kcal(9, 'energia', 10), ['Proteína bruta (%)', 10, 'proteína bruta', 2], ['Lisina digestível (%)', 19, 'lisina dig', 2], ['Fósforo disponível (%)', 12, 'p dispon', 2]],
        sets: [['Pré-inicial, 4,4 a 6,2 kg', 'EA'], ['Pré-inicial I, 6,2 a 8,4 kg', 'EB'], ['Pré-inicial II, 8,4 a 17,9 kg', 'EC'], ['Inicial, 18 a 27 kg', 'FO'], ['Crescimento I, 27 a 50 kg', 'FP'], ['Crescimento II, 50 a 80 kg', 'FQ'], ['Terminação I, 80 a 110 kg', 'FR'], ['Terminação II, 110 a 141 kg', 'FS']],
        src: `${ROST} A partir de 18 kg, lotes mistos de desempenho superior.` },
      { id: 'suinos', title: 'Exigências na reprodução', first: 'Categoria', nuts: [kcal(9, 'energia', 10), ['Proteína bruta (%)', 10, 'proteína bruta', 2], ['Lisina digestível (%)', 19, 'lisina dig', 2], ['Cálcio (%)', 11, 'cálcio', 2]],
        sets: [['Leitoas, 0 a 85 dias de gestação', 'GK'], ['Leitoas, 86 a 115 dias', 'GL'], ['Porcas de 3º parto ou mais, 0 a 85 dias', 'GQ'], ['Porcas de 3º parto ou mais, 86 a 115 dias', 'GR'], ['Lactação, 1º parto', 'GY'], ['Lactação, 3º parto ou mais', 'HC']],
        src: `${ROST} Lactação com ganho da leitegada de 2,63 kg por dia (1º parto) e 2,82 kg por dia (3º parto ou mais).` }],
    steps: ['Selecione o grupo (leitões, machos castrados, fêmeas, machos inteiros, lotes mistos, gestação ou lactação) e a fase, de acordo com o peso.', FEEDS(30), LIMITS, out('o custo por 100 kg')],
    notes: [PRICE, 'As tabelas com a indicação (2024) são da edição mais recente de Rostagno et al. As do NRC são da edição de 2012, em aminoácidos totais e fósforo digestível. As demais são da edição de 2017, como na planilha original.', 'Nas exigências diárias de gestação e lactação, a fórmula é calculada em gramas por animal por dia.'],
    faq: [FREE, ['Há exigências para machos, fêmeas e lotes mistos?', 'Sim. Há tabelas para machos castrados, fêmeas, machos inteiros e lotes mistos, com desempenho médio ou superior.'], ['É possível calcular a exigência para um peso específico?', 'Sim. As sete calculadoras estimam a exigência a partir do peso e do manejo, inclusive para gestação e lactação.'], PRIVATE],
    credit: 'Suínos: versão 2.0, abril de 2018, com as exigências de Rostagno et al., 2017. As tabelas de Rostagno et al., 2024 e do NRC, 2012 (reproduzidas com permissão pelo Merck Veterinary Manual) foram acrescentadas nesta versão web.' },

  { slug: 'racao-para-frango-de-corte', link: 'Frango de corte', id: 'frango', color: 'pink', h1: 'Ração para frango de corte', progs: [['frango', 'Custo mínimo'], ['lucro', 'Lucro máximo']],
    title: 'Ração para frango de corte: formulação de custo mínimo ou de lucro máximo',
    desc: 'Programa gratuito para formular ração para frango de corte, de custo mínimo ou de lucro máximo, por idade e sexo. Exigências de Rostagno et al., 2024 e do NRC.',
    lead: 'O PPFR é um programa gratuito que calcula a ração mais barata para cada fase do frango de corte ou a ração que gera o maior lucro por lote, com os seus preços.',
    tables: () => ['m', 'f'].map((s) => ({ id: 'frango', title: s === 'm' ? 'Exigências dos machos' : 'Exigências das fêmeas', first: 'Idade', nuts: [kcal(8), ['Proteína bruta (%)', 9, 'proteína bruta', 2], ['Lisina digestível (%)', 18, 'lisina dig', 3], ['Cálcio (%)', 10, 'cálcio', 3]],
      sets: ['0 a 8 dias', '8 a 17 dias', '17 a 27 dias', '27 a 35 dias', '35 a 43 dias', '43 a 49 dias'].map((x, i) => [x, (s === 'm' ? ['G', 'H', 'I', 'J', 'K', 'L'] : ['W', 'X', 'Y', 'Z', 'AA', 'AB'])[i]]), src: `${ROST} Desempenho superior.` })),
    steps: ['Selecione o objetivo, custo mínimo ou lucro máximo. No custo mínimo, selecione também o sexo, o desempenho e a idade.', FEEDS(30), LIMITS, out('o custo')],
    notes: [PRICE, 'No lucro máximo, o programa considera também o preço do frango e a idade de abate e determina a energia da ração mais vantajosa, conforme as equações de Guevara (2004). O preço pode ser o do frango vivo, o da carcaça ou o de cada parte (peito, sobrecoxa, coxa e asa), com os rendimentos das linhagens Ross 308 AP, Ross 308, Ross 708, Cobb 500, Arbor Acres Plus e Indian River e uma estimativa para a Hubbard Flex. Na venda em carcaça ou em partes, considera também o custo de abate e corte.', 'Quando o mercado exige pele amarelada, é possível selecionar a cor da pele. Nesse caso, a lista deve conter fontes de carotenoides.'],
    faq: [FREE, ['Qual é a diferença entre custo mínimo e lucro máximo?', 'O custo mínimo determina a ração mais barata para uma exigência definida. O lucro máximo considera também o efeito da energia da ração sobre o peso e o consumo das aves.'], ['É possível calcular a exigência para uma idade específica?', 'Sim. As calculadoras estimam a exigência para cada idade, de 1 a 56 dias, com correção para a temperatura.'], PRIVATE],
    credit: 'Frango de corte: versão 3.0, julho de 2024, com as exigências de Rostagno et al., 2024 e do NRC. Lucro máximo: o modelo de lucro da planilha do autor, com as equações de Guevara (2004), e os rendimentos de carcaça e partes da planilha Objetivos de Desempenho do autor e das tabelas de 2022 da Aviagen.' },

  { slug: 'racao-para-poedeiras-e-codornas', link: 'Poedeiras e codornas', id: 'poedeiras', color: 'pink', h1: 'Ração para poedeiras e codornas',
    title: 'Ração para poedeiras e codornas: formulação de custo mínimo, da recria à postura',
    desc: 'Programa gratuito para formular ração de custo mínimo para galinhas poedeiras, frangas, matrizes e codornas. Exigências de Rostagno et al., 2024 e do NRC, 2026.',
    lead: 'O PPFR é um programa gratuito que calcula a ração mais barata capaz de atender às exigências de frangas, galinhas poedeiras, matrizes pesadas, galos reprodutores e codornas.',
    tables: () => [
      { id: 'poedeiras', title: 'Exigências das poedeiras', first: 'Categoria', nuts: [kcal(9, 'em ', 10), ['Proteína bruta (%)', 10, 'proteína bruta', 2], ['Lisina digestível (%)', 18, 'lisina dig', 3], ['Cálcio (%)', 11, 'cálcio', 2]],
        sets: [['Frangas leves, 1 a 4 semanas', 'Q'], ['Frangas leves, 5 a 10 semanas', 'R'], ['Frangas leves, 11 a 15 semanas', 'S'], ['Frangas leves, 16 a 18 semanas', 'T'], ['Leves, postura de 90 a 99%', 'AR'], ['Leves, postura de 85 a 90%', 'AS'], ['Leves, postura abaixo de 85%', 'AT'], ['Semipesadas, postura de 90 a 99%', 'BJ'], ['Semipesadas, postura de 85 a 90%', 'BK'], ['Semipesadas, postura abaixo de 85%', 'BL']], src: `${ROST} Poedeiras em produção com desempenho superior.` },
      { id: 'poedeiras', title: 'Exigências das codornas', first: 'Categoria', nuts: [kcal(9, 'em ', 10), ['Proteína bruta (%)', 10, 'proteína bruta', 2], ['Lisina digestível (%)', 18, 'lisina dig', 3], ['Cálcio (%)', 11, 'cálcio', 2]],
        sets: [['Japonesas, 1 a 14 dias', 'CI'], ['Japonesas, 15 a 35 dias', 'CJ'], ['Japonesas em postura, 179 g', 'CM'], ['Japonesas em postura, 186 g', 'CN'], ['Europeias, 1 a 14 dias', 'CR'], ['Europeias, 15 a 35 dias', 'CS']], src: ROST }],
    steps: ['Selecione o grupo e a fase, de acordo com a idade, o peso ou a taxa de postura. Cada grupo tem uma tabela em gramas por ave por dia e outra em % da ração.', FEEDS(30), LIMITS, out('o custo')],
    notes: [PRICE, 'Nas tabelas de poedeiras leves e semipesadas, é possível definir a cor da gema, de 1 a 14. Para cores mais intensas, a lista deve conter fontes de carotenoides.', 'Nas exigências em gramas por ave por dia, o consumo máximo de ração pode ser ajustado ao do lote.'],
    faq: [FREE, ['O programa atende galinhas de ovos brancos e vermelhos?', 'Sim. Há tabelas para poedeiras leves (brancas) e semipesadas (vermelhas), desde a recria.'], ['É possível formular ração para codornas em postura?', 'Sim. Há tabelas para codornas japonesas em cria, recria e postura e para codornas europeias até 35 dias.'], PRIVATE],
    credit: 'Poedeiras e codornas: versão 2, agosto de 2024, com as exigências de Rostagno et al., 2024. As tabelas do NRC, 2026, foram acrescentadas nesta versão web.' },

  { slug: 'racao-para-perus-patos-e-gansos', link: 'Perus, patos, gansos e outras aves', id: 'exoticas', color: 'pink', name: 'Aves exóticas', h1: 'Ração para perus, patos, gansos e outras aves',
    title: 'Ração para perus, patos, marrecos, gansos, angolas e faisões: formulação de custo mínimo',
    desc: 'Programa gratuito para formular ração de custo mínimo para perus, patos, marrecos, gansos, galinhas-d’angola, faisões e codornas, por idade. Exigências do NRC, 1994 e 2026.',
    lead: 'O PPFR é um programa gratuito que calcula a ração mais barata capaz de atender às exigências de perus, patos, marrecos, gansos, angolas, faisões e codornas, em cada idade.',
    tables: () => { const nuts = [kcal(8), ['Proteína bruta (%)', 9, 'proteína bruta', 0], ['Lisina (%)', 28, 'lisina', 2], ['Cálcio (%)', 10, 'cálcio', 2]]; return [
      { id: 'exoticas', title: 'Exigências dos perus', first: 'Categoria', nuts, sets: [['0 a 4 semanas', 'G'], ['4 a 8 semanas', 'H'], ['Machos, 8 a 12 semanas', 'J'], ['Machos, 12 a 16 semanas', 'K'], ['Machos, 16 a 20 semanas', 'L'], ['Machos, 20 a 24 semanas', 'M'], ['Fêmeas, 8 a 11 semanas', 'O'], ['Fêmeas, 11 a 14 semanas', 'P'], ['Fêmeas, 14 a 17 semanas', 'Q'], ['Fêmeas, 17 a 20 semanas', 'R'], ['Matrizes em postura', 'U']], src: 'Valores utilizados pelo programa, com base no NRC, 1994.' },
      { id: 'exoticas', title: 'Exigências de outras aves', first: 'Categoria', nuts, sets: [['Marrecos, 0 a 2 semanas', 'AD'], ['Marrecos, 2 a 7 semanas', 'AE'], ['Patos, 0 a 2 semanas', 'AH'], ['Patos, 2 a 7 semanas', 'AI'], ['Angolas, 0 a 28 dias', 'AL'], ['Angolas, 28 a 56 dias', 'AM'], ['Angolas, 56 a 84 dias', 'AN'], ['Gansos, 0 a 4 semanas', 'AP'], ['Gansos, mais de 4 semanas', 'AQ'], ['Faisões, 0 a 4 semanas', 'AT'], ['Faisões, 4 a 8 semanas', 'AU'], ['Faisões, 9 a 17 semanas', 'AV']], src: 'Valores utilizados pelo programa, com base no NRC, 1994, exceto os de angolas, cuja fonte a planilha do autor não informa.' }]; },
    steps: ['Selecione a espécie e a fase, de acordo com a idade.', FEEDS(25), LIMITS, out('o custo por 100 kg')],
    notes: [PRICE, 'Para algumas espécies, a planilha não informa a exigência de todos os nutrientes. Nesses casos, um aviso indica quais são, e a fórmula não tem mínimo para eles.', 'A energia dos ingredientes é a energia metabolizável para aves (Rostagno et al., 2005).'],
    faq: [FREE, ['Há tabelas para matrizes?', 'Sim. Há tabelas para matrizes ou reprodução de perus, codornas, marrecos, patos, gansos e faisões.'], OWN, PRIVATE],
    credit: 'Aves exóticas: versão 2.0, agosto de 2010, com as exigências do NRC, 1994, conforme a planilha, exceto as de angolas, cuja fonte a planilha não informa, e os alimentos de Rostagno et al., 2005. As tabelas do NRC, 2026, foram acrescentadas nesta versão web.' },

  { slug: 'racao-para-avestruz', link: 'Avestruz', id: 'avestruz', color: 'pink', h1: 'Ração de custo mínimo para avestruz',
    title: 'Ração para avestruz: formulação de custo mínimo, da fase inicial à reprodução',
    desc: 'Programa gratuito para formular ração de custo mínimo para avestruz nas fases inicial, de crescimento, de terminação e de reprodução, com os seus preços.',
    lead: 'O PPFR é um programa gratuito que calcula a ração mais barata capaz de atender às exigências do avestruz em cada fase, da primeira semana à reprodução.',
    tables: () => { const sets = [['Inicial, 1 a 6 semanas', 'G'], ['Crescimento, 6 a 13 semanas', 'H'], ['Terminação e manutenção, 13 a 40 semanas', 'I'], ['Reprodução', 'J']], src = 'Valores utilizados pelo programa, reunidos pelo autor.'; return [
      { id: 'avestruz', title: 'Energia, proteína e aminoácidos', first: 'Fase', nuts: [kcal(8), ['Proteína bruta (%)', 9, 'proteína bruta', 0], ['Lisina (%)', 28, 'lisina', 2], ['Metionina + cistina (%)', 30, 'metionina + cistina', 2]], sets, src },
      { id: 'avestruz', title: 'Fibra e minerais', first: 'Fase', nuts: [['FDN (%)', 50, 'fdn', 0], ['Cálcio (%)', 10, 'cálcio', 2], ['Fósforo disponível (%)', 11, 'fósforo', 2], ['Sódio (%)', 13, 'sódio', 2]], sets, src: `${src} FDN: fibra em detergente neutro.` }]; },
    steps: ['Selecione a fase: inicial, crescimento, terminação e manutenção ou reprodução.', FEEDS(30), LIMITS, out('o custo por 100 kg')],
    notes: [PRICE, 'A energia dos ingredientes é a energia metabolizável para aves (Rostagno et al., 2005), como na planilha do autor.', 'A gordura é limitada a 10% da ração.'],
    faq: [FREE, ['Por que a ração do avestruz exige fibra?', 'A tabela original do programa exige no mínimo 24% de fibra em detergente neutro em todas as fases. Por isso, a lista deve conter uma fonte de fibra.'], OWN, PRIVATE],
    credit: 'Avestruz: versão 2.0, agosto de 2010, com as exigências reunidas pelo autor e os alimentos de Rostagno et al., 2005. As tabelas de Brand, 2014 (África do Sul) e de Scheideler e Sell, 1997 (Estados Unidos) foram acrescentadas nesta versão web.' },

  { slug: 'racao-para-vacas-leiteiras', link: 'Vacas leiteiras', id: 'leite', color: 'green', name: 'Bovinos de leite', h1: 'Dieta para vacas leiteiras', progs: [['leite', 'Custo mínimo'], ['leitelucro', 'Lucro máximo']], cta: 'Formular dieta para vacas',
    title: 'Ração para vacas leiteiras: dieta de custo mínimo ou de lucro máximo',
    desc: 'Programa gratuito para formular a dieta de vacas leiteiras por peso e produção de leite, de custo mínimo ou de lucro máximo, com volumosos, concentrados e minerais.',
    lead: 'O PPFR é um programa gratuito que calcula a dieta mais barata para vacas em lactação, secas e em pré-parto e para novilhas, ou a dieta e a produção de leite que geram o maior lucro por vaca.',
    tables: () => { const nuts = [['NDT (kg)', 9, 'ndt', 1], ['Proteína bruta (kg)', 10, 'pb', 2], ['FDN (kg)', 12, 'fdn', 1], ['Cálcio (g)', 14, 'ca', 0]]; const src = 'Valores utilizados pelo programa, com base em Lana, 2007. NDT: nutrientes digestíveis totais. FDN: fibra em detergente neutro.'; return [
      { id: 'leite', title: 'Exigência diária por produção', first: 'Vaca de 600 kg', nuts, sets: [['10 kg de leite por dia', 'Z'], ['20 kg de leite por dia', 'AB'], ['30 kg de leite por dia', 'AD'], ['40 kg de leite por dia', 'AF'], ['50 kg de leite por dia', 'AH']], src },
      { id: 'leite', title: 'Vacas secas, novilhas e pré-parto', first: 'Animal de 680 kg', nuts, sets: [['Seca, 240 dias de gestação', 'BA'], ['Seca, 270 dias de gestação', 'BC'], ['Seca, 279 dias de gestação', 'BE'], ['Novilha, 270 dias de gestação', 'BG'], ['Pré-parto, dieta padrão', 'BI']], src }]; },
    steps: ['Selecione o objetivo, custo mínimo ou lucro máximo, e a tabela, de acordo com o peso da vaca e a produção de leite.', FEEDS(30, 'alimentos no custo mínimo (25 no lucro máximo)'), 'Defina, se necessário, a quantidade mínima e a máxima de cada alimento, em kg por vaca por dia.', out('o custo por vaca por dia')],
    notes: [PRICE, 'As quantidades são expressas em kg de alimento na matéria natural, por vaca por dia.', 'As farinhas e gorduras de origem animal não constam na lista, pois seu uso é proibido para ruminantes no Brasil.'],
    faq: [FREE, ['Quais pesos e produções estão disponíveis?', 'As tabelas de lactação de Lana, 2007 são para vacas de 400 a 700 kg, com produção de 10 a 60 kg de leite por dia. As do NRC, 2021 são para raças de grande porte, de 675 a 740 kg, com 35 a 55 kg de leite por dia.'], ['Como funciona o lucro máximo?', 'O programa define em conjunto a dieta e a quantidade de leite, com base no preço recebido por kg de leite e na produção máxima da vaca.'], PRIVATE],
    credit: 'Bovinos de leite: versão 2.0, julho de 2012, com as exigências de Lana, 2007 e os alimentos do NRC, 2001. As tabelas do NRC de 2021 (NASEM, 2021), reproduzidas com permissão pelo Merck Veterinary Manual, foram acrescentadas nesta versão web. Lucro máximo: versão 1.1, julho de 2012, com as exigências de Lana, 2007 e, para mantença e leite, do NRC, 1989.' },

  { slug: 'racao-para-gado-de-corte', link: 'Gado de corte', id: 'corte', color: 'green', name: 'Bovinos de corte', h1: 'Dieta para gado de corte', cta: 'Formular dieta para gado',
    title: 'Ração para gado de corte: dieta de custo mínimo para confinamento e pasto',
    desc: 'Programa gratuito para formular a dieta de custo mínimo de gado de corte, em confinamento ou a pasto, por peso e ganho diário. Exigências do BR-CORTE, 2016 e 2023, e do NRC, 2016.',
    lead: 'O PPFR é um programa gratuito que calcula a dieta mais barata para Nelore e cruzados, em confinamento ou a pasto, vacas e bezerros, de acordo com o peso e o ganho desejado.',
    panels: () => [panel('Categorias disponíveis', tableHTML('Categoria', ['Sistema ou fase', 'Dados informados'], [['Nelore', 'Confinamento ou pasto', 'Peso e ganho diário'], ['Cruzado de corte', 'Confinamento', 'Peso e ganho diário'], ['Cruzado de leite', 'Confinamento', 'Peso e ganho diário'], ['Bezerros Nelore', 'Lactentes', BEEF('FC')], ['Vacas Nelore', 'Em lactação', BEEF('EY')], ['Vacas', 'Gestantes', BEEF('FE')], ['Vacas', 'Vazias', BEEF('FG')]], 'data') + '\n      <p class="src">Tabelas do BR-CORTE (Valadares Filho et al., 2023). Para Nelore e cruzados, há tabelas de machos inteiros, machos castrados e fêmeas.</p>'),
      panel('O que o programa calcula', `<p>A partir do peso e do ganho informados, o programa calcula a exigência diária de:</p>
      <ul>
        <li>energia, em nutrientes digestíveis totais (NDT);</li>
        <li>proteína bruta e proteína degradável no rúmen;</li>
        <li>fibra (FDN e FDA);</li>
        <li>cálcio, fósforo, magnésio, sódio, potássio e enxofre;</li>
        <li>cobre, zinco, ferro, manganês, iodo, cobalto e selênio.</li>
      </ul>
      <p>Em seguida, determina a combinação de alimentos de menor custo que atende a essa exigência.</p>`)],
    steps: ['Selecione o tipo de animal e informe o peso vivo e o ganho de peso diário desejado.', FEEDS(24, 'alimentos'), 'Defina, se necessário, a quantidade mínima e a máxima de cada alimento, em kg por animal por dia.', out('o custo por animal por dia')],
    notes: [PRICE, 'As tabelas com a indicação (2023) são da edição mais recente do BR-CORTE. As do NRC usam as equações da edição de 2016. As demais são as da planilha original.', 'As farinhas e gorduras de origem animal não constam na lista, pois seu uso é proibido para ruminantes no Brasil.'],
    faq: [FREE, ['O programa atende gado a pasto?', 'Sim. Há tabelas para Nelore a pasto, de machos inteiros, machos castrados e fêmeas.'], ['É possível formular para bezerros?', 'Sim. Para bezerros lactentes, o leite materno é incluído automaticamente na lista, com custo zero.'], PRIVATE],
    credit: 'Bovinos de corte: versão 2.1, 2021, com as exigências do BR-Corte (Valadares Filho et al., 2016) e os alimentos do Sistema Viçosa, do NRC, 2001 e do CQBAL. As tabelas de 2023, acrescentadas no site, são do BR-CORTE (Valadares Filho et al., 2023). As tabelas do NRC de 2016, também acrescentadas, usam as equações do NASEM (2016).' },

  { slug: 'racao-para-caes', link: 'Cães', id: 'caes', color: 'blue', h1: 'Dieta de custo mínimo para cães', cta: 'Formular dieta para cães',
    title: 'Ração e dieta caseira para cães: formulação de custo mínimo por peso e fase',
    desc: 'Programa gratuito para formular ração ou dieta caseira para cães, por peso, fase e atividade, com exigências do NRC, 2006 e da FEDIAF, 2018.',
    lead: 'O PPFR é um programa gratuito que calcula a dieta mais barata capaz de atender às exigências do cão, com ingredientes comerciais ou alimentos caseiros, de acordo com o peso, a fase e a atividade.',
    tables: () => [
      { id: 'caes', title: 'Energia diária por peso', first: 'Peso do cão', flipSets: true, src: 'Energia metabolizável em kcal por dia, com base no NRC, 2006. Ativos: cães de canil ou de companhia ativos.' },
      { id: 'caes', title: 'Exigência diária de um cão de 10 kg', first: 'Categoria', nuts: [['Energia (kcal)', 9, 'energia', 0], ['Proteína bruta (g)', 10, 'proteína', 1], ['Cálcio (g)', 11, 'cálcio', 2], ['Fósforo (g)', 12, 'fósforo', 2]],
        sets: [['Adulto inativo', 'O', { pWeight: 100, pBasis: 2 }], ['Adulto ativo', 'K', { pWeight: 100, pBasis: 2 }], ['Gestação, da 4ª semana ao parto', 'Q', { pWeight: 100, pBasis: 2 }], ['Lactação, 4 filhotes, 3ª semana', 'R', { pWeight: 100, pBasis: 2, pPups: 4, pWeek: 3 }]], src: 'Valores utilizados pelo programa, com base no NRC, 2006, calculados por 1.000 kcal.' }],
    energy: { sets: [['Inativos', 'O'], ['Ativos', 'K'], ['Idosos ativos', 'P']], kg: [5, 10, 20, 30, 40], scale: 10 },
    steps: ['Selecione a tabela e informe o peso atual do cão. Conforme a tabela, informe também o peso adulto, a atividade ou o número de filhotes.', FEEDS(30), 'Defina, se necessário, a quantidade mínima e a máxima de cada ingrediente, em gramas por dia.', out('o custo por dia')],
    notes: [PRICE, 'Alimentos tóxicos para cães, como alho, cebola, uva, abacate e chocolate, não constam na lista.', 'A troca da alimentação do animal, em especial para uma dieta caseira, deve ser acompanhada por um médico-veterinário ou zootecnista.'],
    faq: [FREE, ['É possível formular uma dieta caseira para cães?', 'Sim. A lista reúne alimentos caseiros e ingredientes comerciais. Uma dieta completa requer também fontes de minerais e vitaminas.'], ['Há exigências para filhotes?', 'Sim. Há tabelas para filhotes desmamados, calculadas pelo peso atual e pelo peso adulto esperado, e por fase de crescimento.'], PRIVATE],
    credit: 'Cães e gatos: versão 3.0, maio de 2022, com as exigências do NRC, 2006 e da FEDIAF, 2018.' },

  { slug: 'racao-para-gatos', link: 'Gatos', id: 'gatos', color: 'blue', h1: 'Dieta de custo mínimo para gatos', cta: 'Formular dieta para gatos',
    title: 'Ração e dieta caseira para gatos: formulação de custo mínimo por peso e fase',
    desc: 'Programa gratuito para formular ração ou dieta caseira para gatos, por peso e fase, com taurina, minerais e vitaminas. Exigências do NRC, 2006 e da FEDIAF, 2018.',
    lead: 'O PPFR é um programa gratuito que calcula a dieta mais barata capaz de atender às exigências do gato, com ingredientes comerciais ou alimentos caseiros, de acordo com o peso e a fase.',
    tables: () => [
      { id: 'gatos', title: 'Energia diária por peso', first: 'Peso do gato', flipSets: true, src: 'Energia metabolizável em kcal por dia. Gatos magros e com sobrepeso: NRC, 2006. Castrados ou de ambiente interno: FEDIAF, 2018, com 75 kcal por kg de peso metabólico.' },
      { id: 'gatos', title: 'Exigência diária de uma gata de 4 kg', first: 'Categoria', nuts: [['Energia (kcal)', 9, 'energia', 0], ['Proteína bruta (g)', 10, 'proteína', 1], ['Cálcio (g)', 11, 'cálcio', 2], ['Taurina (g)', 71, 'taurina', 3]],
        sets: [['Adulta em mantença', 'W', { pWeight: 400, pBasis: 2 }], ['Final da gestação', 'Z', { pWeight: 400, pBasis: 2 }], ['Lactação, menos de 3 filhotes, 3ª semana', 'AA', { pWeight: 400, pBasis: 2, pWeek: 3 }], ['Lactação, 3 a 4 filhotes, 3ª semana', 'AB', { pWeight: 400, pBasis: 2, pWeek: 3 }]], src: 'Valores utilizados pelo programa, com base no NRC, 2006, calculados por 1.000 kcal.' }],
    energy: { sets: [['Magros', 'W'], ['Com sobrepeso', 'X'], ['Castrados ou de ambiente interno', 'BH', { pFactor67: 75 }]], kg: [3, 4, 5, 6], scale: 100 },
    steps: ['Selecione a tabela e informe o peso atual do gato. Conforme a tabela, informe também o peso adulto ou a semana de lactação.', FEEDS(30), 'Defina, se necessário, a quantidade mínima e a máxima de cada ingrediente, em gramas por dia.', out('o custo por dia')],
    notes: [PRICE, 'Alimentos tóxicos para gatos, como alho, cebola, uva, abacate e chocolate, não constam na lista.', 'A troca da alimentação do animal, em especial para uma dieta caseira, deve ser acompanhada por um médico-veterinário ou zootecnista.'],
    faq: [FREE, ['A dieta considera a taurina?', 'Sim. A taurina, essencial para os gatos, faz parte da exigência e do cálculo da dieta.'], ['Há exigências para gatos castrados?', 'Sim. As tabelas da FEDIAF, 2018 incluem gatos castrados ou de ambiente interno, com menor necessidade de energia.'], PRIVATE],
    credit: 'Cães e gatos: versão 3.0, maio de 2022, com as exigências do NRC, 2006 e da FEDIAF, 2018.' },

  { slug: 'racao-para-cavalos', link: 'Cavalos', id: 'equinos', color: 'orange', h1: 'Dieta de custo mínimo para cavalos', cta: 'Formular dieta para cavalos',
    title: 'Ração para cavalos: dieta de custo mínimo para mantença, trabalho, éguas e potros',
    desc: 'Programa gratuito para formular a dieta de custo mínimo de cavalos, éguas e potros, de 200 a 900 kg de peso adulto. Exigências do NRC, 1989 e 2007.',
    lead: 'O PPFR é um programa gratuito que calcula a dieta mais barata para equinos em mantença, trabalho, reprodução ou crescimento, de 200 a 900 kg de peso adulto.',
    tables: () => { const nuts = [['Energia digestível (Mcal)', 9, 'energia', 1], ['Proteína bruta (g)', 10, 'proteína', 0], ['Lisina (g)', 11, 'lisina', 0], ['Cálcio (g)', 12, 'cálcio', 0]]; return [
      { id: 'equinos', title: 'Cavalos adultos de 500 kg', first: 'Categoria', nuts, sets: [['Mantença', 'LG58'], ['Trabalho leve', 'LU58'], ['Trabalho moderado', 'LW58'], ['Trabalho intenso', 'LY58'], ['Trabalho muito intenso', 'MA58'], ['Garanhões em cobertura', 'LI58'], ['Éguas gestantes, 11 meses', 'LO58'], ['Éguas em lactação, até 3 meses', 'LQ58']], src: 'Exigência diária utilizada pelo programa, com base no NRC, 2007.' },
      { id: 'equinos', title: 'Potros de 500 kg quando adultos', first: 'Idade e peso', nuts, sets: [['4 meses, 168 kg', 'MC58'], ['6 meses, 216 kg', 'ME58'], ['12 meses, 321 kg', 'MG58'], ['18 meses, sem treino, 387 kg', 'MI58']], src: 'Exigência diária utilizada pelo programa, com base no NRC, 2007.' }]; },
    steps: ['Selecione o peso adulto e a categoria e informe a proporção mínima de volumoso na dieta.', FEEDS(39, 'alimentos'), 'Defina, se necessário, a quantidade mínima e a máxima de cada alimento, em kg por animal por dia.', out('o custo por animal por dia')],
    notes: [PRICE, 'O volumoso mínimo na dieta inicia em 60%, como na planilha do autor, e pode ser alterado.', 'As tabelas do NRC, 1989 não informam sódio, cloro, enxofre, microminerais nem vitaminas. Nesse caso, defina uma quantidade mínima de sal e de suplemento mineral e vitamínico.'],
    faq: [FREE, ['Há exigências para éguas gestantes e em lactação?', 'Sim. Há tabelas para o 9º, o 10º e o 11º mês de gestação e para a lactação, até 3 meses e após 3 meses.'], ['O programa considera o trabalho do cavalo?', 'Sim. As tabelas do NRC, 2007 têm quatro níveis: leve, moderado, intenso e muito intenso.'], PRIVATE],
    credit: 'Equinos: versão 3.0, julho de 2012, com exemplos do NRC, 2007 e tabelas do NRC, 1989. As tabelas com a indicação (2007) foram acrescentadas nesta versão web. Alimentos do NRC, 2001, do Sistema Viçosa e do Feedstuffs, 2009.' },

  { slug: 'racao-para-peixes', link: 'Peixes', id: 'peixes', color: 'teal', h1: 'Ração de custo mínimo para peixes',
    title: 'Ração para peixes: formulação de custo mínimo para tilápia, carpa, bagre, truta e salmão',
    desc: 'Programa gratuito para formular ração de custo mínimo para tilápia, carpa, bagre-do-canal, truta e salmão. Exigências das Tabelas Brasileiras e do NRC, com os seus preços.',
    lead: 'O PPFR é um programa gratuito que calcula a ração mais barata capaz de atender às exigências nutricionais de tilápias, carpas, bagres-do-canal, trutas e salmões.',
    tables: () => { const E = ['Energia digestível (kcal/kg)', [9, 10, 11, 12, 13], '', 0]; return [
      { id: 'peixes', title: 'Exigências da tilápia por fase', first: 'Mínimo na ração', flip: true, nuts: [E, ['Proteína bruta (%)', 14, 'proteína bruta', 2], ['Proteína digestível (%)', 15, 'proteína digest', 2], ['Lisina (%)', 23, 'lisina', 2], ['Metionina + cistina (%)', 25, 'metionina + cistina', 2], ['Treonina (%)', 30, 'treonina', 2]],
        sets: [['Reversão sexual', 'L'], ['Pós-reversão até 100 g', 'M'], ['A partir de 100 g', 'N']], src: 'Valores utilizados pelo programa, com base nas Tabelas Brasileiras para a Nutrição de Tilápias, 2010.' },
      { id: 'peixes', title: 'Exigências por espécie', first: 'Espécie', nuts: [E, ['Proteína digestível (%)', 15, 'proteína digest', 1], ['Lisina (%)', 23, 'lisina', 2]], sets: [['Tilápia', 'Q'], ['Carpa comum', 'P'], ['Bagre-do-canal', 'R'], ['Truta arco-íris', 'S'], ['Salmão do Atlântico', 'O'], ['Salmão do Pacífico', 'T']], src: 'Valores utilizados pelo programa, com base no NRC, 2011. O programa inclui também cinco tabelas do NRC, 1993.' }]; },
    steps: ['Selecione a espécie e a fase. A tabela define os níveis de energia, proteína, aminoácidos, minerais e vitaminas.', FEEDS(25), LIMITS, out('o custo por 100 kg')],
    notes: [PRICE, 'Alguns ingredientes não têm todos os dados na planilha do autor. Nesses casos, o programa exibe um aviso e considera o valor zero.', 'As exigências de ácidos graxos (ômega-3 e ômega-6) são apresentadas para conferência, mas não participam do cálculo do custo mínimo.'],
    faq: [FREE, ['É possível formular ração para tilápia em cada fase?', 'Sim. Há tabelas para a reversão sexual, para a pós-reversão até 100 g e para peixes a partir de 100 g.'], OWN, PRIVATE],
    credit: 'Peixes: versão 2.0, março de 2011, com as exigências das Tabelas Brasileiras para a Nutrição de Tilápias, 2010 e do NRC, 1993 e 2011, e os alimentos do NRC e das mesmas Tabelas Brasileiras.' },

  { slug: 'racao-para-coelhos', link: 'Coelhos', id: 'coelhos', color: 'purple', h1: 'Ração de custo mínimo para coelhos',
    title: 'Ração para coelhos: formulação de custo mínimo para crescimento, gestação e lactação',
    desc: 'Programa gratuito para formular ração de custo mínimo para coelhos em crescimento, manutenção, gestação e lactação, com limites de fibra e amido.',
    lead: 'O PPFR é um programa gratuito que calcula a ração mais barata capaz de atender às exigências de coelhos em crescimento, manutenção, gestação e lactação, com controle de fibra e amido.',
    tables: () => { const sets = [['Crescimento, 4 a 12 semanas', 'G'], ['Manutenção', 'H'], ['Gestação', 'I'], ['Lactação', 'J']], src = 'Valores utilizados pelo programa, reunidos pelo autor (Lebas, 1979, entre outras fontes).'; return [
      { id: 'coelhos', title: 'Energia, proteína e aminoácidos', first: 'Fase', nuts: [['Energia digestível (kcal/kg)', 8, 'energia', 0], ['Proteína bruta (%)', 9, 'proteína bruta', 0], ['Lisina (%)', 16, 'lisina', 2], ['Metionina + cistina (%)', 18, 'metionina + cistina', 2]], sets, src },
      { id: 'coelhos', title: 'Fibra, gordura e minerais', first: 'Fase', nuts: [['FDA (%)', 35, 'fda', 0], ['Gordura (%)', 30, 'gordura', 0], ['Cálcio (%)', 10, 'cálcio', 1], ['Fósforo total (%)', 11, 'fósforo', 1]], sets, src: `${src} FDA: fibra em detergente ácido.` }]; },
    steps: ['Selecione a fase: crescimento, manutenção, gestação ou lactação.', FEEDS(24), LIMITS, out('o custo por 100 kg')],
    notes: [PRICE, 'Nas tabelas originais, a ração deve ter no mínimo 17% de fibra em detergente ácido (FDA) e no máximo 17% de amido. Por isso, mantenha na lista uma fonte de fibra, como o feno de alfafa.', 'Os ingredientes sem valor de energia digestível para coelhos não constam na lista.'],
    faq: [FREE, ['Qual é a proteína da ração de coelhos em crescimento?', 'A tabela original do programa exige no mínimo 16% de proteína bruta de 4 a 12 semanas. Na lactação, são 17%.'], ['Há exigências para coelhos de companhia?', 'Sim. A tabela de coelhos de companhia exige de 12 a 16% de proteína bruta e no mínimo 17% de FDA.'], OWN, PRIVATE],
    credit: 'Coelhos: versão 2.0, abril de 2013, com as exigências reunidas pelo autor (Lebas, 1979, entre outras fontes) e os alimentos de Rostagno et al., 2005 e de estudos com coelhos. As tabelas do Manual de formulação de ração e suplementos para coelhos (Machado et al., 2019) foram acrescentadas nesta versão web.' },

  { slug: 'suplemento-mineral-e-vitaminico', link: 'Suplementos', id: 'minvit', color: 'red', name: 'Suplementos', h1: 'Suplemento mineral e vitamínico', cta: 'Formular suplemento', progs: [['mineral', 'Mineral'], ['vitaminico', 'Vitamínico'], ['minvit', 'Mineral e vitamínico']],
    note: 'Para aves, suínos e bovinos, com níveis de garantia por kg',
    title: 'Suplemento mineral e vitamínico: formulação de custo mínimo para aves, suínos e bovinos',
    desc: 'Programa gratuito para formular suplemento mineral, vitamínico ou os dois em um só produto (premix), com os níveis de garantia por kg e o menor custo.',
    lead: 'O PPFR é um programa gratuito que calcula a mistura mais barata para um suplemento mineral, um suplemento vitamínico (premix) ou os dois em um só produto, de acordo com os níveis de garantia desejados.',
    tables: () => { const R = ' por kg de suplemento, com base em Rostagno et al., 2011'; return [
      { id: 'mineral', title: 'Microminerais, 0,5% na ração', first: 'Mínimo (mg/kg)', flip: true, nuts: [['Cobre', 18, 'cobre', 0], ['Ferro', 19, 'ferro', 0], ['Iodo', 20, 'iodo', 0], ['Manganês', 21, 'mangan', 0], ['Selênio', 22, 'selênio', 0], ['Zinco', 23, 'zinco', 0]],
        sets: [['Frangos, 1 a 7 dias', 'aL', { f_incl: 50 }], ['Aves de postura', 'aQ', { f_incl: 50 }], ['Suínos, reprodução', 'aAC', { f_incl: 50 }]], src: `Níveis${R}, para um suplemento usado a 0,5% da ração.` },
      { id: 'vitaminico', title: 'Vitaminas, 0,25% na ração', first: 'Mínimo por kg', flip: true, nuts: [['Vitamina A (UI)', 10, 'vitamina a', 0], ['Vitamina D3 (UI)', 11, 'vitamina d3', 0], ['Vitamina E (UI)', 12, 'vitamina e', 0], ['Vitamina K3 (mg)', 13, 'vitamina k3', 0], ['Vitamina B12 (mcg)', 14, 'b12', 0], ['Riboflavina, B2 (mg)', 21, 'riboflavina', 0], ['Colina (mg)', 17, 'colina', 0]],
        sets: [['Frangos, 1 a 7 dias', 'aK', { f_incl: 25 }], ['Aves de postura', 'aP', { f_incl: 25 }], ['Suínos, reprodução', 'aAB', { f_incl: 25 }]], src: `Níveis${R}, para um suplemento usado a 0,25% da ração.` }]; },
    steps: ['Selecione o tipo de suplemento e a tabela, ou informe os níveis de garantia em Especificação própria.', 'Nas tabelas de aves e suínos, informe a porcentagem em que o suplemento será misturado à ração.', 'Escolha os ingredientes e informe o preço por kg. O Inerte (excipiente) completa a mistura até 100%.', out('o custo por kg')],
    notes: [PRICE, 'Quanto menor a inclusão do suplemento na ração, mais concentrado ele precisa ser.', 'A legislação brasileira proíbe a farinha de ossos autoclavada na alimentação de ruminantes.'],
    faq: [FREE, ['É possível formular sal mineral para bovinos?', 'Sim. O suplemento mineral inclui dois exemplos para bovinos, da planilha do autor, e aceita níveis definidos pelo usuário.'], ['É possível reunir minerais e vitaminas em um só produto?', 'Sim. A opção Mineral e vitamínico atende às duas exigências na mesma fórmula, com até 40 ingredientes.'], PRIVATE],
    credit: 'Suplemento mineral: versão 2.0, junho de 2012. Suplemento vitamínico: versão 2.0, agosto de 2012. Nos dois, os níveis para aves e suínos são de Rostagno et al., 2011. O suplemento mineral e vitamínico reúne nesta versão web as duas planilhas.' },
];
function BEEF(set) { // the inputs the app asks for, in words
  const words = { bWeight: 'peso', bGain: 'ganho diário', bWeek: 'semana de lactação', bDays: 'dias de gestação', bEcc: 'escore corporal', bBirth: 'peso do bezerro ao nascer' };
  const w = SPECIES.corte.CALCS[set].fields.map((f) => { if (!words[f.id]) throw new Error(`corte ${set}: ${f.id}`); return words[f.id]; }), s = w.length > 1 ? `${w.slice(0, -1).join(', ')} e ${w.at(-1)}` : w[0];
  return s[0].toUpperCase() + s.slice(1);
}
const energyTable = (p, t) => panel(t.title, tableHTML(t.first, p.energy.sets.map((s) => s[0]), p.energy.kg.map((kg) => [`${kg} kg`, ...p.energy.sets.map(([, set, o]) => br(minimum(p.id, set, { ...o, pWeight: kg * p.energy.scale }, 9, 'energia'), 0))]), 'data nums') + `\n      <p class="src">${esc(t.src)}</p>`);

// ---------- the HTML ----------
const TAG = /const TAG = '([^']+)'/.exec(read('js/app.js'))[1];
const TAG_SVG = `<svg class="tag-shape" viewBox="0 0 360 240" aria-hidden="true" preserveAspectRatio="none"><path class="shade" d="${TAG}"/><path class="face" d="${TAG}"/><path class="rim" fill="none" d="M42 50H318A30 30 0 0 1 348 80V200A30 30 0 0 1 318 228H42A30 30 0 0 1 12 200V80A30 30 0 0 1 42 50Z"/><circle class="stud" cx="180" cy="28" r="15"/><circle class="stud-core" cx="180" cy="28" r="7"/></svg>`;
const ARROW = ' <span aria-hidden="true">→</span>';
function page(p) {
  const url = `${SITE}${p.slug}/`, name = p.name ?? p.link, a = app(p.id), first = p.progs?.[0][0] ?? p.id;
  const note = p.note ?? `${a.tables} tabelas de exigência e ${a.feeds} ${/^(leite|corte|equinos)$/.test(p.id) ? 'alimentos' : 'ingredientes'}`;
  const ink = `<span class="pick-name${name.length > 10 ? ' long' : ''}">${esc(name)}</span><span class="pick-note">${esc(note)}</span>`;
  const tag = p.progs
    ? `<div class="pick-card tag--${p.color}">${TAG_SVG}<div class="pick-ink">${ink}<span class="pick-progs">${p.progs.map(([id, n]) => `<a class="pick-go" href="../?a=${id}">${esc(n)}${ARROW}</a>`).join('')}</span></div></div>`
    : `<a class="pick-card tag--${p.color}" href="../?a=${p.id}">${TAG_SVG}<span class="pick-ink">${ink}<span class="pick-go">Formular${ARROW}</span></span></a>`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebPage', name: p.h1, description: p.desc, url, inLanguage: 'pt-BR', isPartOf: { '@type': 'WebSite', name: 'PPFR', url: SITE } },
    { '@context': 'https://schema.org', '@type': 'WebApplication', name: `PPFR ${name}`, url: `${SITE}?a=${first}`, applicationCategory: 'EducationalApplication', operatingSystem: 'Web', isAccessibleForFree: true, offers: { '@type': 'Offer', price: '0', priceCurrency: 'BRL' }, inLanguage: ['pt-BR', 'en', 'es'], creator: { '@type': 'Person', name: 'Manoel Garcia Neto', affiliation: { '@type': 'CollegeOrUniversity', name: 'Universidade Estadual Paulista (Unesp), FMVA Araçatuba' } } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'PPFR', item: SITE }, { '@type': 'ListItem', position: 2, name: p.h1, item: url }] },
  ];
  const tables = p.panels ? p.panels() : p.tables().map((t) => (t.flipSets ? energyTable(p, t) : table(t)));
  const cta = p.cta ?? `Formular ${p.h1.replace(' de custo mínimo', '').replace(/^Ração/, 'ração')}`;
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(p.title)} | PPFR</title>
<meta name="description" content="${esc(p.desc)}">
<meta name="theme-color" content="#F5C518">
<meta name="robots" content="index, follow, max-image-preview:large">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="PPFR">
<meta property="og:locale" content="pt_BR">
<meta property="og:title" content="${esc(p.h1)} | PPFR">
<meta property="og:description" content="${esc(p.desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}img/compartilhar.png?v=4">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<link rel="icon" href="../favicon.ico" sizes="48x48">
<link rel="icon" href="../favicon-192.png" type="image/png" sizes="192x192">
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="../apple-touch-icon.png">
<link rel="preload" href="../fonts/archivo-latin.woff2?v=1" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="../css/app.css?v=${V}">
<link rel="stylesheet" href="../css/pagina.css?v=${V}">
</head>
<body>
<header class="bar">
  <a class="brand" href="../"><img class="brand-logo" src="../img/logo.svg?v=${V}" alt="PPFR, página inicial" width="514" height="393"></a>
  <p class="tagline">${esc(tr('pt', p.id).tagline)}</p>
  <div class="bar-end">
    <a class="howto" href="../#como-usar"><span class="howto-i" aria-hidden="true">?</span><span>Como usar</span></a>
    <a class="about" href="#sobre">Sobre</a>
  </div>
</header>

<main class="pick">
  <div class="lead">
    <div>
      <h1 class="pick-title">${esc(p.h1)}</h1>
      <p class="pick-lead">${esc(p.lead)} ${TAIL}</p>
    </div>
    ${tag}
  </div>

  <div class="sheet">
${tables.join('\n\n')}

${panel('Como formular', `<ol>\n${p.steps.map((s) => `        <li>${esc(s)}</li>`).join('\n')}\n      </ol>`)}

${panel('O que considerar', p.notes.map((s) => `<p>${esc(s)}</p>`).join('\n      '))}

${panel('Perguntas frequentes', `<div class="faq">\n${p.faq.map(([q, r]) => `        <div><h3>${esc(q)}</h3><p>${esc(r)}</p></div>`).join('\n')}\n      </div>`, true)}
  </div>
  <p class="end"><a class="formulate open" href="../?a=${first}">${esc(cta)}${ARROW}</a></p>
</main>

<footer class="credits" id="sobre">
  <h2>Sobre o PPFR</h2>
  <p>PPFR, Programa Prático para Formulação de Ração, é de autoria do Prof. Manoel Garcia Neto (FMVA Araçatuba, Unesp). O programa tem como base as ideias do WUFFDA, do Dr. Gene Pesti (University of Georgia).</p>
  <p>${esc(p.credit)}</p>
  <nav class="small others" aria-label="Outros animais">${PAGES.filter((o) => o !== p).map((o) => `<a href="../${o.slug}/">${esc(o.link)}</a>`).join(' ')}</nav>
  <p class="small">Site por Victor Ulian · <a href="mailto:victorulian@gmail.com">victorulian@gmail.com</a></p>
</footer>
</body>
</html>
`;
}

for (const p of PAGES) {
  fs.mkdirSync(new URL(p.slug, root), { recursive: true });
  fs.writeFileSync(new URL(`${p.slug}/index.html`, root), page(p));
}
const swap = (f, re, text) => { const s = read(f); if (!re.test(s)) throw new Error(`${f}: marker not found`); fs.writeFileSync(new URL(f, root), s.replace(re, () => text)); };
swap('index.html', /<!-- paginas -->[^]*?<!-- \/paginas -->/, `<!-- paginas --><nav class="small pages" lang="pt-BR" aria-label="Sobre a ração de cada animal">Ração por animal: ${PAGES.map((p) => `<a href="${p.slug}/">${esc(p.link)}</a>`).join(' ')}</nav><!-- /paginas -->`);
swap('llms.txt', /Pages \(Portuguese\)[^]*?\n(?=\n|$)|$(?![^])/, `${/Pages \(Portuguese\)/.test(read('llms.txt')) ? '' : '\n'}Pages (Portuguese), with the main requirements of each animal:\n${PAGES.map((p) => `- [${p.h1}](${SITE}${p.slug}/): ${p.desc}`).join('\n')}\n`);
fs.writeFileSync(new URL('sitemap.xml', root), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', ...PAGES.map((p) => p.slug + '/')].map((u) => `  <url><loc>${SITE}${u}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}
</urlset>
`);
console.log(`${PAGES.length} pages`);
