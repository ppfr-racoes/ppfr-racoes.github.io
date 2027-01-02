// Interface text. Nutrient and ingredient names come from the author's workbook (its own PT/ES/EN tables), not from here.
export const LANGS = { pt: 'Português', en: 'English', es: 'Español' };
export const LOCALE = { pt: 'pt-BR', en: 'en-US', es: 'es-ES' };
// The page downloads only the language in use (js/i18n/pt.js, en.js, es.js); load() must have brought it before tr() is asked for it.
export const T = {};
export const load = async (lang) => { T[lang] ??= (await import(`./i18n/${lang}.js?v=20270101c`)).default; };

// The texts for one species: the swine texts above, with the broiler (or hens) overrides on top.
const cache = {};
export const tr = (lang, sp) => (sp === 'frango' || sp === 'lucro' ? (cache[sp + lang] ??= { ...T[lang], ...T[lang].frango, ...(sp === 'lucro' ? T[lang].lucro : {}) })
  : sp === 'poedeiras' ? (cache[sp + lang] ??= { ...T[lang], ...T[lang].poedeiras }) : sp === 'leite' || sp === 'leitelucro' || sp === 'corte' || sp === 'equinos' ? (cache[sp + lang] ??= { ...T[lang], ...T[lang].leite, ...(sp === 'leite' ? {} : T[lang][sp]) })
  : ['peixes', 'coelhos', 'avestruz', 'exoticas'].includes(sp) ? (cache[sp + lang] ??= { ...T[lang], ...T[lang].pct, ...T[lang][sp] })
  : ['mineral', 'vitaminico', 'minvit'].includes(sp) ? (cache[sp + lang] ??= { ...T[lang], ...T[lang].pct, ...T[lang].supl, ...T[lang][sp] })
  : sp === 'caes' || sp === 'gatos' ? (cache[sp + lang] ??= { ...T[lang], ...T[lang].pets, ...T[lang][sp] }) : T[lang]);
export const fill = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? '');
