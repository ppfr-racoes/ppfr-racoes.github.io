// Standard deviations of the feeds' composition, for the two Z-score ways of formulating: node tools/desvios.mjs (safe to run again)
// Writes js/desvios.js from tests/fixtures/desvios.json, which keeps the figures as printed, [mean, deviation, samples], from:
//   r: Rostagno et al. (2024), Brazilian Tables for Poultry and Swine, 5th ed., table 1.01 (as-fed basis): protein, fat, fibres, minerals.
//   i: INRAE-CIRAD-AFZ feed tables, feedtables.com (as-fed basis): amino acids and the birds' energy, which Rostagno gives without a deviation.
// Rules: at least 5 samples, as the INRAE tables themselves ask, and 10 for an amino acid (tryptophan of broken rice: 79% of variation in 6 samples); Rostagno first, INRAE where it has none. What is kept is the coefficient of
// variation, applied to the mean of each library, whatever its unit or basis, and to the digestible content as to the total one: digestibility is taken as constant.
// An amino acid without a deviation takes the protein's: Rostagno (tables 1.06 and 1.07) holds the share of each amino acid in the protein constant.
// Available phosphorus takes the total's. No trace minerals (the premix supplies them) and no forages (neither source has their deviations).
import fs from 'node:fs';
import { SPECIES } from '../js/species.js';

const at = (f) => new URL('../' + f, import.meta.url), read = (f) => JSON.parse(fs.readFileSync(at(f)));
export const AA = ['lys', 'met', 'cys', 'mc', 'thr', 'trp', 'arg', 'gs', 'val', 'ile', 'leu', 'his', 'phe', 'tyr', 'pt'];
export const NUTS = ['cp', 'ee', 'cf', 'ndf', 'adf', 'ash', 'dm', 'ca', 'p', 'k', 'na', 'cl', 'mg', 's', 'me', ...AA], LEAST_N = 5, LEAST_AA = 10;
const good = (x, least = LEAST_N) => x && x[0] > 0 && x[1] > 0 && x[2] >= least;
export function pick({ r = {}, i = {} }, n) { // [mean, deviation, samples, source] of a nutrient, or null
  if (n === 'gs' && good(i.gly, LEAST_AA) && good(i.ser, LEAST_AA)) return [i.gly[0] + i.ser[0], i.gly[1] + i.ser[1], Math.min(i.gly[2], i.ser[2]), 'INRAE']; // the two vary together, with the protein
  if (good(r[n])) return [...r[n], 'Rostagno']; if (good(i[n], AA.includes(n) ? LEAST_AA : LEAST_N)) return [...i[n], 'INRAE'];
  return AA.includes(n) ? pick({ r, i }, 'cp') && [...pick({ r, i }, 'cp').slice(0, 3), 'protein'] : null;
}
export const cvOf = (feed, n) => { const x = pick(feed, n); return x ? +Math.min(100, (100 * x[1]) / x[0]).toFixed(1) : 0; };

// Which feed of the tables each ingredient of a library is, by its name. The first rule that fits; '' = none of them (forages, mixtures, oils, minerals).
const RULES = [
  [/silag|\bsil\b|\bsil\.|\bhay\b|feno|pasture|pastagem|capim|^c\.|forage|straw|palha|cobs?\b|grass|legume|espiga|vagem|planta|casca de|hulls|\bwet\b|umid|reidrat|reconst|high moisture|high m$|manure|z.?score|leucena|estilosantes/, (n) => (/dehull|without hull/.test(n) ? (/soy/.test(n) ? 'soja48' : /sunfl/.test(n) ? 'girassol45' : '') : /soy|soja/.test(n) && /hull|casca/.test(n) ? 'casca' : '')],
  [/molasses, (citrus|wood)|groats|screening|refuse/, ''],
  [/oleo|\boil\b(?!.*(meal|grain|seed))|gordura de|\bfat,|tallow|sebo|oils/, ''],
  [/nucleo|premix|mdps|desinteg|grain and cob|grain\+cob|dent, yellow, ea|torta|starch|amido|dextrin|solubl.*(fish|peixe)|fish sol/, ''],
  [/milho.*(6[,.](92|65)|7[,.](86|81|98)|8[,.]80)|^milho$|^milho,? \(?gr|^milho \(gr|milho fuba|milho,? fuba|milho alta|milho,? grao|corn, ?yellow,? grain|^corn grain|^corn,? yellow, grain|^corn$|corn, high oil|corn, white/, 'milho'],
  [/sorghum, gluten/, ''], [/gluten.*trigo|trigo.*gluten|wheat gluten/, 'trigogluten'],
  [/refinazil|gluten.*(21|feed)|promill/, 'gluten21'],
  [/gluten.*(60|meal, dried|meal - dried|de milho)|corn gluten meal(?!.*41)|gluten meal/, (n) => (/41/.test(n) ? '' : 'gluten60')],
  [/ddghp|ddg-hp/, 'ddghp'], [/ddgs|distiller|destilaria de|seco dest/, (n) => (/alco|solubles, |dried solub|distillers solub/.test(n) ? '' : 'ddgs')],
  [/milho.*(solu)/, 'soluveis'], [/hominy|milho.*germ|corn germ/, 'germen'], [/pre-?cozido|corn, extrusion/, 'precozido'],
  [/algod.*(caroco)|cotton ?seed.*(whole)/, 'carocoalg'], [/(algod|^alg,).*(28|30)/, 'algodao28'], [/algod.*34/, 'algodao38'], [/algod.*(3[89]|40)|cotton ?seed.*(41|40)|algod.*-41/, 'algodao38'], [/(algod|^alg,).*4[1345]|cotton ?seed.*meal|cotton seed meal/, 'algodao43'],
  [/amend|peanut/, 'amendoim'], [/arroz.*(quir)/, 'quirera'], [/arroz.*(des)|rice bran.*(solv|def)/, 'arrozdes'], [/arroz.*far|rice.*bran/, 'arroz'],
  [/aveia|^oats/, 'aveia'], [/babacu.*(farelo|,f)/, 'babacu'], [/bolacha|biscoito|cookie/, 'biscoito'], [/cereal byproduct/, ''], [/^pao|bread|bakery/, 'pao'],
  [/melaco|molasses/, (n) => (/beet/.test(n) && /molasses/.test(n) && !/pulp/.test(n) ? 'melacobet' : /beet/.test(n) ? 'beterraba' : 'melaco')],
  [/beet/, 'beterraba'], [/canola.*(seed)/, ''], [/canola/, 'canola'],
  [/carne.*(suin)/, 'suina'], [/carne.*3[58]/, 'carne38'], [/carne.*4[1235]/, 'carne43'], [/carne.*48/, 'carne48'], [/carne.*5[125]/, 'carne52'], [/carne.*(58|60)/, 'carne58'], [/carne e ossos|meat (and|&) bone|meat and|meat meal|^meat/, 'carne48'],
  [/casein/, 'caseina'], [/centeio|^rye.*grain/, 'centeio'], [/malt/, 'radicula'], [/cevada|^barley/, 'cevada'], [/citr/, 'citrus'], [/coco|coconut|copra/, 'coco'],
  [/(girassol|sunflower).*(seed)/, 'girassolgr'], [/girassol.*45|sunflower.*(dehul|45)/, 'girassol45'], [/girassol|sunflower/, 'girassol'],
  [/permeado/, ''], [/soro|whey/, 'soro'], [/leite.*des|milk.*skim/, 'leitedes'], [/leite.*integral/, 'leiteint'], [/lev.*cerv|brewers.*yeast|yeast, brew/, 'levedura'],
  [/brewers/, 'cervejaria'], [/macarrao/, 'macarrao'], [/mandioca.*raspa|cassava/, 'mandioca'], [/milheto|millet/, 'milheto'],
  [/peixe.*54/, 'peixe54'], [/fish ?-?meal|fish ?by|peixe/, 'peixe62'], [/penas.*visc|feather.*visc/, 'penasv'], [/penas.*7[56]/, 'penas76'], [/pena|feather/, 'penas84'],
  [/hema/, 'hemacias'], [/plasma/, 'plasma'], [/sangue|blood/, 'sangue'],
  [/soja.*casca|soy.*\bhulls/, 'casca'], [/soy.*dehull/, 'soja48'], [/soja.*conc/, 'concentrado'], [/isolado/, 'isolado'], [/semi/, 'semi'], [/soja.*extrus|soy.*extru/, (n) => (/farelo/.test(n) ? '' : 'extrusada')], [/micron/, 'micronizada'],
  [/soja.*(tost|\(?grao|integral)|soy.*(seed|whole)/, 'tostada'], [/nonenz|expell|mech/, ''], [/soja.*4[678]|soy.*4[89]/, (n) => (/46/.test(n) ? 'soja45' : 'soja48')], [/soja.*(far|,f)|farelo soja|soy.*meal/, 'soja45'],
  [/sorgo|^sorghum|kafir/, 'sorgo'], [/triticale/, 'triticale'], [/triguilho/, 'trigo'], [/trigo.*farelo|wheat.*bran/, 'trigofar'], [/middling|shorts|trigo.*escura/, 'middlings'], [/trigo.*farinha|wheat.*flour/, 'trigofarinha'],
  [/trigo.*germ|wheat.*germ/, ''], [/trigo|^wheat/, 'trigo'], [/visc.*suin/, 'suina'], [/visc|poultry by/, 'visceras'],
  [/flax.*meal|linseed.*meal|linhaca/, 'linhaca'], [/flaxseed/, 'linhacagr'], [/alfalfa meal/, 'alfafa'],
];
// the versions of one feed, told apart by the protein of the library's own
const KINDS = [['algodao28', 'algodao38', 'algodao43'], ['carne38', 'carne43', 'carne48', 'carne52', 'carne58'], ['girassol', 'girassol45'], ['peixe54', 'peixe62']];
export const plain = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[‐-―]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
export function classify(name) { const n = plain(name); for (const [re, to] of RULES) if (re.test(n)) return typeof to === 'function' ? to(n) : to; return ''; }

// The library columns of each animal that hold these nutrients: those whose minimum adds the ingredients up, and what the energy of dogs and cats is worked out from.
const D13 = 'lys met mc thr trp arg gs val ile leu his phe pt', T13 = 'lys met mc trp thr arg gs val ile leu his phe pt'; // the order of the digestible and of the total ones
const colNum = (c) => [...c].reduce((t, x) => t * 26 + x.charCodeAt(0) - 64, 0), colStr = (n) => (n > 26 ? colStr(Math.floor((n - 1) / 26)) : '') + String.fromCharCode(65 + ((n - 1) % 26));
const from = (c, list) => list.split(' ').map((n, k) => `${colStr(colNum(c) + k)}:${n}`).join(' ');
const pet = `I:cp J:ca K:p L:p M:k N:na O:cl ${from('P', T13)} AC:dm AD:ee AM:ash AQ:mg AW:s BA:cf`, ostrich = `G:me H:cp I:ca J:p K:k L:na M:cl ${from('AA', T13)} AQ:ee AV:cf AW:ndf AX:adf BG:mg`;
// Dairy cows: not the rumen-degradable protein (J). It follows the passage rate, so the diet itself (engine/leite.js), and stays at its mean.
export const COLS = {
  suinos: `I:cp J:ca K:p N:k O:na P:cl Q:cp ${from('R', D13)}`,
  frango: `G:me H:cp I:ca J:p L:k M:na N:cl P:cp ${from('Q', D13)} AO:cp AP:cp CH:p`,
  poedeiras: `H:me I:cp J:ca K:p L:k M:na N:cl P:cp ${from('Q', D13)} BF:mg BG:s CI:p`,
  leite: 'I:cp K:ndf L:ee M:ca N:p O:mg P:na Q:k R:s AD:cl AG:adf AH:lys AI:met', leitelucro: 'I:cp J:cp K:ndf L:ee M:ca N:p O:mg P:na Q:k R:s AD:cl',
  corte: 'I:cp J:ca K:p L:cp M:ndf N:ee O:mg P:na Q:k R:s Z:cl AE:adf AF:lys AG:met', caes: pet,
  equinos: 'I:cp J:lys K:ca L:p M:na N:cl O:k P:mg Q:s',
  peixes: 'M:cp N:cp O:ee R:arg S:his T:ile U:leu V:lys W:met X:mc Y:cys Z:phe AA:tyr AB:pt AC:thr AD:trp AE:val AF:ca AG:p AH:k AI:cl AJ:mg AK:na AL:s',
  coelhos: `H:cp I:ca J:p K:k L:na M:cl ${from('O', T13)} AC:ee AF:cf AG:ndf AH:adf AM:mg`,
  avestruz: ostrich, exoticas: `${ostrich} ${from('O', 'lys met mc trp thr arg val ile leu his phe pt')}`,
};
const CP_IN = { suinos: 10, poedeiras: 10, corte: 10, caes: 10, leite: 0.01, leitelucro: 0.01, equinos: 10 }; // units of the library in one % of protein
const DRY = ['leite', 'leitelucro', 'corte', 'equinos']; // composition per kg of dry matter
const LAST = { caes: 101 }; // beyond it, the pets' library holds minerals and foods for people
export const libraryNames = (id) => { const S = SPECIES[id], I = read(S.book).sheets.Ingredientes, out = []; for (let i = 1; i <= (LAST[id] ?? S.free[1]); i++) { const c = I['B' + S.rowOf(i)], v = c?.[1] ?? c?.[0]; if (typeof v === 'string' && v[0] !== '=' && plain(v)) out.push([i, v, I]); } return out; };

export function build(write = true) {
  const { feeds } = read('tests/fixtures/desvios.json'), used = new Set(), maps = {}, verbose = process.argv.includes('-v');
  for (const id of Object.keys(COLS)) {
    const S = SPECIES[id], m = (maps[id] = {}), cpCol = COLS[id].split(' ').find((x) => x.endsWith(':cp')).split(':')[0], none = [];
    for (const [i, name, I] of libraryNames(id)) {
      if (i > S.free[0] && i >= S.free[1] - 3) continue; // the Z-score feeds of tools/zscore.mjs
      let key = classify(name); if (!key) { none.push(plain(name).slice(0, 26)); continue; }
      if (!feeds[key]) throw new Error(`${id} ${i} ${name}: no ${key}`);
      const cell = I[cpCol + S.rowOf(i)], cp = Number(cell?.[1] ?? cell?.[0]) / (CP_IN[id] ?? 1), at0 = (k) => (feeds[k].r?.cp ?? feeds[k].i?.cp)[0] / (DRY.includes(id) ? (feeds[k].r?.dm ?? feeds[k].i?.dm ?? [90])[0] / 100 : 1);
      if (!cp) { none.push(plain(name) + ' (no protein)'); continue; }
      key = (KINDS.find((x) => x.includes(key)) ?? [key]).reduce((a, k) => (Math.abs(at0(k) - cp) < Math.abs(at0(a) - cp) ? k : a), key); const ref = at0(key);
      if (Math.abs(cp / ref - 1) > 0.35) { if (write) console.log(`left out, protein too far: ${id} ${i} ${name} = ${key}: ${cp.toFixed(1)}, table ${ref.toFixed(1)}`); continue; }
      m[i] = key; used.add(key);
      if (verbose) console.log(`${id} ${i} ${name.trim()} = ${key} (${cp.toFixed(1)} / ${ref.toFixed(1)})`);
    }
    if (write) console.log(id, Object.keys(m).length, 'ingredients'); if (verbose) console.log('  none:', none.join('; '));
  }
  const keys = Object.keys(feeds).filter((k) => used.has(k));
  const js = `// Written by tools/desvios.mjs from tests/fixtures/desvios.json: do not edit by hand. Coefficients of variation (%) of the feeds' composition, 0 = unknown.
// Sources: Rostagno et al. (2024), table 1.01; INRAE-CIRAD-AFZ feed tables (feedtables.com). At least ${LEAST_N} samples each. The rules are in the tool.
export const NUTS = '${NUTS.join(' ')}'.split(' ');
export const CV = {
${keys.map((k) => `  ${k}: [${NUTS.map((n) => cvOf(feeds[k], n)).join(',')}],`).join('\n')}
};
// The library columns of each animal, and its ingredients (library index: feed above)
export const COLS = {
${Object.entries(COLS).map(([id, c]) => `  ${id}: '${c}',`).join('\n')}
};
export const FEEDS = {
${Object.entries(maps).map(([id, m]) => `  ${id}: '${Object.entries(m).map(([i, k]) => `${i}:${k}`).join(' ')}',`).join('\n')}
};
`;
  if (!write) return { js, maps };
  fs.writeFileSync(at('js/desvios.js'), js); console.log('js/desvios.js', js.length, 'bytes,', keys.length, 'feeds');
}
if (process.argv[1]?.endsWith('desvios.mjs')) build();
