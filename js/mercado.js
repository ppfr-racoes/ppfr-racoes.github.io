// The "Preços de mercado" window: market prices by Brazilian state, quoted or estimated, and in the United States, China, Europe and Asia (dados/mercado.json,
// written every week by tools/mercado.py), over the user's own list. The supplements have one international reference instead of the states (`imported` in the same file).
// Nothing here changes a price by itself: the user sees the old and the new one and confirms.
import { PRICE_KEYS } from './precos.js?v=20261229e';

const KEYS = ['milho', 'fareloSoja', 'oleoSoja', 'sojaGrao', 'trigo', 'cascaSoja', 'gluten', 'caroco', 'fareloAlgodao', 'sorgo']; // the ingredients some state or region quotes
export const REGIONS = ['US', 'CN', 'EU', 'AS']; // besides Brazil; the last two are the means of their countries
export const oldDays = (q) => (q.level === 'importacao' ? 100 : q.level === 'paises' ? 120 : q.level === 'uniao' ? 75 : q.level === 'china' ? 60 : 30); // an older quotation is shown with a warning; customs data come a month later
export const ABROAD = ['mineral', 'vitaminico', 'minvit']; // priced by the international reference
// The price an animal's page sells at, if some state quotes it: live broiler, milk.
export const SELLS = { lucro: 'frangoVivo', leitelucro: 'leite' };
export const STATES = {
  AC: 'Acre', AL: 'Alagoas', AP: 'Amapá', AM: 'Amazonas', BA: 'Bahia', CE: 'Ceará', DF: 'Distrito Federal', ES: 'Espírito Santo', GO: 'Goiás', MA: 'Maranhão', MT: 'Mato Grosso',
  MS: 'Mato Grosso do Sul', MG: 'Minas Gerais', PA: 'Pará', PB: 'Paraíba', PR: 'Paraná', PE: 'Pernambuco', PI: 'Piauí', RJ: 'Rio de Janeiro', RN: 'Rio Grande do Norte',
  RS: 'Rio Grande do Sul', RO: 'Rondônia', RR: 'Roraima', SC: 'Santa Catarina', SP: 'São Paulo', SE: 'Sergipe', TO: 'Tocantins',
};
export const hasMarket = (sp) => ABROAD.includes(sp) || Object.values(PRICE_KEYS[sp] ?? {}).some((k) => KEYS.includes(k));

let data;
export async function loadMarket() { // no version in the address: always the latest one (sw.js leaves it alone)
  if (data) return data;
  const r = await fetch('dados/mercado.json', { cache: 'no-cache' });
  if (!r.ok) throw new Error(`dados/mercado.json: ${r.status}`);
  return (data = await r.json());
}
// sp: the animal; list: its ingredients; from(index): the ingredient a Z-score one was made from, or itself; freight: R$ per tonne.
// quoted: [{ i, now, next, q }] in the list's order; rest: the places in the list without a quotation in this state.
export function compare(sp, list, state, freight = 0, from = (i) => i) {
  const quoted = [], rest = [];
  list.forEach((x, i) => {
    const k = PRICE_KEYS[sp]?.[from(x.index)], q = KEYS.includes(k) || ABROAD.includes(sp) ? state.prices[k] : null;
    if (q) quoted.push({ i, now: x.cost, next: +(q.kg + freight / 1000).toFixed(2), q }); else rest.push(i);
  });
  return { quoted, rest, sell: state.prices[SELLS[sp]] ?? null };
}
export const days = (date, today = new Date()) => Math.floor((today - new Date(date + 'T12:00:00')) / 864e5);
