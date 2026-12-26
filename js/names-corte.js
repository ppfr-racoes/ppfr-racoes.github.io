// Beef feed names by library index (row 39 + index). Rows 81..201 are the NRC 2001 feeds and 3..74 the Sistema Viçosa ones, which
// the dairy workbook also has (js/names-leite.js); 202..401 come from CQBAL, in capitals in the workbook. Commercial products
// (minerals, premixes) keep the workbook's name in every language.
import { feedName as dairy, BANNED as DAIRY_BANNED } from './names-leite.js?v=20261225s';

// index | Portuguese | English | Spanish
const CQ = Object.fromEntries(`
202|Abacaxi, subproduto desidratado|Pineapple by-product, dehydrated|Piña, subproducto deshidratado
203|Acerola, subproduto|Acerola by-product|Acerola, subproducto
204|Feno de alfafa|Alfalfa hay|Heno de alfalfa
205|Caroço de algodão|Cottonseed, whole|Semilla de algodón
206|Farelo de algodão, 28% PB|Cottonseed meal, 28% CP|Harina de algodón, 28% PB
207|Farelo de algodão, 38% PB|Cottonseed meal, 38% CP|Harina de algodón, 38% PB
208|Farelo de algodão, 42% PB|Cottonseed meal, 42% CP|Harina de algodón, 42% PB
209|Torta de algodão|Cottonseed cake|Torta de algodón
213|Farelo de amendoim|Peanut meal|Harina de maní
214|Amendoim forrageiro|Forage peanut|Maní forrajero
215|Amireia|Extruded urea and starch (starea)|Amirea (urea y almidón extrusados)
216|Farelo de arroz desengordurado|Rice bran, defatted|Salvado de arroz desgrasado
217|Farelo de arroz integral|Rice bran, full-fat|Salvado de arroz integral
218|Palha de arroz|Rice straw|Paja de arroz
219|Aveia, grão|Oat grain|Avena, grano
220|Farelo de babaçu|Babassu meal|Harina de babasú
221|Torta de babaçu|Babassu cake|Torta de babasú
225|Farelo de cacau|Cocoa meal|Harina de cacao
226|Casca de café|Coffee hulls|Cáscara de café
227|Caju, subproduto da indústria do suco|Cashew apple, juice by-product|Marañón, subproducto de la industria del jugo
228|Calcário|Limestone|Piedra caliza
229|Cana-de-açúcar|Sugarcane|Caña de azúcar
230|Bagaço de cana-de-açúcar|Sugarcane bagasse|Bagazo de caña de azúcar
231|Silagem de cana-de-açúcar|Sugarcane silage|Ensilaje de caña de azúcar
232|Silagem de cana-de-açúcar (0 a 0,5% de CaO)|Sugarcane silage (0 to 0.5% CaO)|Ensilaje de caña de azúcar (0 a 0,5% de CaO)
233|Farelo de canola|Canola meal|Harina de canola
234|Capim-braquiária brizantha|Brachiaria brizantha grass|Pasto brachiaria brizantha
235|Capim-braquiária brizantha (46 a 60 dias)|Brachiaria brizantha grass (46 to 60 days)|Pasto brachiaria brizantha (46 a 60 días)
236|Capim-braquiária brizantha (61 a 90 dias)|Brachiaria brizantha grass (61 to 90 days)|Pasto brachiaria brizantha (61 a 90 días)
237|Capim-braquiária brizantha (91 a 120 dias)|Brachiaria brizantha grass (91 to 120 days)|Pasto brachiaria brizantha (91 a 120 días)
238|Feno de capim-braquiária brizantha|Brachiaria brizantha hay|Heno de brachiaria brizantha
239|Capim-braquiária brizantha Marandu|Brachiaria brizantha Marandu grass|Pasto brachiaria brizantha Marandú
240|Capim-braquiária brizantha Marandu (61 a 90 dias)|Brachiaria brizantha Marandu grass (61 to 90 days)|Pasto brachiaria brizantha Marandú (61 a 90 días)
241|Capim-braquiária brizantha Marandu, outono|Brachiaria brizantha Marandu grass, autumn|Pasto brachiaria brizantha Marandú, otoño
242|Capim-braquiária brizantha Marandu, primavera|Brachiaria brizantha Marandu grass, spring|Pasto brachiaria brizantha Marandú, primavera
243|Capim-braquiária brizantha Marandu, verão|Brachiaria brizantha Marandu grass, summer|Pasto brachiaria brizantha Marandú, verano
244|Capim-braquiária brizantha MG4|Brachiaria brizantha MG4 grass|Pasto brachiaria brizantha MG4
245|Capim-braquiária brizantha MG4 (61 a 90 dias)|Brachiaria brizantha MG4 grass (61 to 90 days)|Pasto brachiaria brizantha MG4 (61 a 90 días)
246|Capim-braquiária brizantha Piatã (61 a 90 dias)|Brachiaria brizantha Piatã grass (61 to 90 days)|Pasto brachiaria brizantha Piatã (61 a 90 días)
247|Capim-braquiária brizantha Xaraés|Brachiaria brizantha Xaraés grass|Pasto brachiaria brizantha Xaraés
248|Capim-braquiária decumbens|Brachiaria decumbens grass|Pasto brachiaria decumbens
249|Capim-braquiária decumbens (121 a 150 dias)|Brachiaria decumbens grass (121 to 150 days)|Pasto brachiaria decumbens (121 a 150 días)
250|Capim-braquiária decumbens (26 a 30 dias)|Brachiaria decumbens grass (26 to 30 days)|Pasto brachiaria decumbens (26 a 30 días)
251|Capim-braquiária decumbens (46 a 60 dias)|Brachiaria decumbens grass (46 to 60 days)|Pasto brachiaria decumbens (46 a 60 días)
252|Capim-braquiária decumbens (61 a 90 dias)|Brachiaria decumbens grass (61 to 90 days)|Pasto brachiaria decumbens (61 a 90 días)
253|Capim-braquiária decumbens (91 a 120 dias)|Brachiaria decumbens grass (91 to 120 days)|Pasto brachiaria decumbens (91 a 120 días)
254|Capim-braquiária decumbens, transição águas-seca|Brachiaria decumbens grass, wet-to-dry transition|Pasto brachiaria decumbens, transición lluvias-seca
255|Feno de capim-braquiária decumbens|Brachiaria decumbens hay|Heno de brachiaria decumbens
256|Capim-braquiária decumbens, outubro|Brachiaria decumbens grass, October|Pasto brachiaria decumbens, octubre
257|Capim-braquiária decumbens, período seco|Brachiaria decumbens grass, dry season|Pasto brachiaria decumbens, período seco
258|Capim-braquiária híbrida Mulato|Brachiaria hybrid Mulato grass|Pasto brachiaria híbrida Mulato
259|Capim-braquiária híbrida Mulato, outono|Brachiaria hybrid Mulato grass, autumn|Pasto brachiaria híbrida Mulato, otoño
260|Capim-braquiária híbrida Mulato, primavera|Brachiaria hybrid Mulato grass, spring|Pasto brachiaria híbrida Mulato, primavera
261|Capim-braquiária híbrida Mulato, verão|Brachiaria hybrid Mulato grass, summer|Pasto brachiaria híbrida Mulato, verano
262|Capim-braquiária humidícola|Brachiaria humidicola grass|Pasto brachiaria humidícola
263|Capim-buffel (61 a 90 dias)|Buffel grass (61 to 90 days)|Pasto buffel (61 a 90 días)
264|Capim Coast-cross|Coastcross bermudagrass|Pasto Coast-cross
265|Feno de capim Coast-cross|Coastcross bermudagrass hay|Heno de Coast-cross
266|Capim-colonião, outono|Guinea grass (Colonião), autumn|Pasto guinea (Colonião), otoño
267|Capim-colonião, primavera|Guinea grass (Colonião), spring|Pasto guinea (Colonião), primavera
268|Capim-colonião, verão|Guinea grass (Colonião), summer|Pasto guinea (Colonião), verano
269|Capim-elefante|Elephant grass|Pasto elefante
270|Capim-elefante (26 a 30 dias)|Elephant grass (26 to 30 days)|Pasto elefante (26 a 30 días)
271|Capim-elefante (36 a 45 dias)|Elephant grass (36 to 45 days)|Pasto elefante (36 a 45 días)
272|Capim-elefante anão (61 a 90 dias)|Dwarf elephant grass (61 to 90 days)|Pasto elefante enano (61 a 90 días)
273|Capim-elefante Cameroon|Elephant grass Cameroon|Pasto elefante Camerún
274|Capim-elefante Cameroon (61 a 90 dias)|Elephant grass Cameroon (61 to 90 days)|Pasto elefante Camerún (61 a 90 días)
275|Feno de capim-elefante|Elephant grass hay|Heno de pasto elefante
276|Capim-elefante Paraíso (61 a 90 dias)|Elephant grass Paraíso (61 to 90 days)|Pasto elefante Paraíso (61 a 90 días)
277|Silagem de capim-elefante|Elephant grass silage|Ensilaje de pasto elefante
278|Capim-gordura|Molasses grass|Pasto gordura
279|Capim-gordura (121 a 150 dias)|Molasses grass (121 to 150 days)|Pasto gordura (121 a 150 días)
280|Capim-gordura (2 a 30 dias)|Molasses grass (2 to 30 days)|Pasto gordura (2 a 30 días)
281|Capim-gordura (46 a 60 dias)|Molasses grass (46 to 60 days)|Pasto gordura (46 a 60 días)
282|Capim-gordura (61 a 90 dias)|Molasses grass (61 to 90 days)|Pasto gordura (61 a 90 días)
283|Capim-gordura (91 a 120 dias)|Molasses grass (91 to 120 days)|Pasto gordura (91 a 120 días)
284|Capim-massai (61 a 90 dias)|Guinea grass Massai (61 to 90 days)|Pasto guinea Massai (61 a 90 días)
285|Capim-mombaça|Guinea grass Mombaça|Pasto guinea Mombasa
286|Capim-mombaça (61 a 90 dias)|Guinea grass Mombaça (61 to 90 days)|Pasto guinea Mombasa (61 a 90 días)
287|Silagem de capim-mombaça|Guinea grass Mombaça silage|Ensilaje de pasto guinea Mombasa
288|Capim-setária (61 a 90 dias)|Setaria grass (61 to 90 days)|Pasto setaria (61 a 90 días)
289|Capim-sudão|Sudangrass|Pasto sudán
290|Capim-tanzânia|Guinea grass Tanzania|Pasto guinea Tanzania
291|Capim-tanzânia (61 a 90 dias)|Guinea grass Tanzania (61 to 90 days)|Pasto guinea Tanzania (61 a 90 días)
292|Capim-tifton 68|Bermudagrass Tifton 68|Pasto bermuda Tifton 68
293|Capim-tifton 85|Bermudagrass Tifton 85|Pasto bermuda Tifton 85
294|Capim-tifton 85 (26 a 30 dias)|Bermudagrass Tifton 85 (26 to 30 days)|Pasto bermuda Tifton 85 (26 a 30 días)
295|Capim-tifton 85 (46 a 60 dias)|Bermudagrass Tifton 85 (46 to 60 days)|Pasto bermuda Tifton 85 (46 a 60 días)
296|Feno de capim-tifton 85|Bermudagrass Tifton 85 hay|Heno de bermuda Tifton 85
298|Polpa cítrica|Citrus pulp|Pulpa de cítricos
299|Cloreto de cálcio|Calcium chloride|Cloruro de calcio
300|Cloreto de potássio|Potassium chloride|Cloruro de potasio
302|Farelo de crambe|Crambe meal|Harina de crambe
303|Cunhã|Butterfly pea|Clitoria (campanilla)
304|Torta de dendê|Palm kernel cake|Torta de palma
305|Silagem de estilosantes|Stylo silage|Ensilaje de estilosantes
306|Vagem de faveira|Faveira pods (Parkia)|Vainas de faveira (Parkia)
307|Feijão moído|Dry beans, ground|Frijol molido
309|Flor de enxofre|Flowers of sulfur|Flor de azufre
317|Fosfato bicálcico|Dicalcium phosphate|Fosfato dicálcico
319|Farelo de girassol|Sunflower meal|Harina de girasol
320|Silagem de girassol|Sunflower silage|Ensilaje de girasol
321|Gliricídia|Gliricidia|Gliricidia (matarratón)
323|Iodato de potássio|Potassium iodate|Yodato de potasio
324|Feno de jureminha|Desmanthus hay (jureminha)|Heno de desmanthus (jureminha)
326|Leucena|Leucaena|Leucaena
327|Farelo de mamona|Castor meal|Harina de ricino
328|Farelo de mamona detoxificado|Castor meal, detoxified|Harina de ricino destoxificada
329|Torta de mamona|Castor cake|Torta de ricino
330|Torta de mamona detoxificada|Castor cake, detoxified|Torta de ricino destoxificada
331|Casca de mandioca|Cassava peel|Cáscara de yuca
332|Raspa de mandioca|Cassava chips|Yuca seca troceada
333|Maniçoba|Maniçoba (wild cassava)|Manicoba (yuca silvestre)
334|Feno de maniçoba|Maniçoba hay|Heno de manicoba
335|Maracujá, subproduto|Passion fruit by-product|Maracuyá, subproducto
338|Milheto|Pearl millet forage|Mijo perla, forraje
339|Milho desintegrado com palha e sabugo (MDPS)|Ground ear corn with husk|Maíz molido con mazorca y chala
340|Silagem de espiga de milho (earlage)|Corn earlage|Ensilaje de mazorca de maíz (earlage)
341|Fubá de milho|Corn, finely ground|Harina fina de maíz
342|Farelo de gérmen de milho|Corn germ meal|Harina de germen de maíz
343|Glúten de milho, 60% PB|Corn gluten meal, 60% CP|Gluten de maíz, 60% PB
344|Farelo de glúten de milho, 21% PB|Corn gluten feed, 21% CP|Gluten feed de maíz, 21% PB
345|Silagem de grão de milho reidratado|Rehydrated corn grain silage|Ensilaje de grano de maíz rehidratado
346|Silagem de grão úmido de milho|High-moisture corn grain silage|Ensilaje de grano húmedo de maíz
347|Silagem de milho|Corn silage|Ensilaje de maíz
348|Silagem de milho sem espiga|Corn silage without ears|Ensilaje de maíz sin mazorca
350|Mororó|Mororó (Bauhinia)|Mororó (Bauhinia)
351|Torta de nabo forrageiro|Forage radish cake|Torta de nabo forrajero
363|Óxido de magnésio|Magnesium oxide|Óxido de magnesio
364|Palma miúda|Cactus pear (small spineless)|Nopal forrajero (palma miúda)
370|Milho, grãos secos de destilaria com solúveis (DDGS)|Corn distillers grains with solubles (DDGS)|Maíz, granos secos de destilería con solubles (DDGS)
371|Resíduo de cervejaria úmido|Brewers grains, wet|Bagazo de cervecería húmedo
372|Milho, grãos secos de destilaria (DDG)|Corn distillers grains, dried (DDG)|Maíz, granos secos de destilería (DDG)
373|Milho, grãos úmidos de destilaria (WDG)|Corn distillers grains, wet (WDG)|Maíz, granos húmedos de destilería (WDG)
374|Sabiá|Sabiá (Mimosa)|Sabiá (Mimosa)
375|Sal comum|Common salt|Sal común
376|Selenito de sódio|Sodium selenite|Selenito de sodio
377|Casca de soja|Soybean hulls|Cáscara de soja
378|Farelo de soja|Soybean meal|Harina de soja
379|Farelo de soja extrusado|Soybean meal, extruded|Harina de soja extrusada
380|Soja, grão|Soybeans, whole|Soja, grano
381|Soja, grão tostado|Soybeans, roasted|Soja, grano tostado
382|Silagem de soja|Soybean silage|Ensilaje de soja
383|Sorgo forrageiro|Forage sorghum|Sorgo forrajero
384|Silagem de sorgo forrageiro|Forage sorghum silage|Ensilaje de sorgo forrajero
385|Sorgo, grão|Sorghum grain|Sorgo, grano
386|Silagem de grão de sorgo reidratado|Rehydrated sorghum grain silage|Ensilaje de grano de sorgo rehidratado
387|Silagem de sorgo|Sorghum silage|Ensilaje de sorgo
388|Silagem de sorgo com tanino|Sorghum silage, with tannin|Ensilaje de sorgo con tanino
389|Silagem de sorgo sem tanino|Sorghum silage, tannin-free|Ensilaje de sorgo sin tanino
390|Sulfato de cobalto|Cobalt sulfate|Sulfato de cobalto
391|Sulfato de cobre|Copper sulfate|Sulfato de cobre
392|Sulfato de manganês|Manganese sulfate|Sulfato de manganeso
393|Sulfato de zinco|Zinc sulfate|Sulfato de zinc
398|Farelo de trigo|Wheat bran|Salvado de trigo
399|Ureia|Urea|Urea`.trim().split('\n').map((l) => { const [i, pt, en, es] = l.split('|'); return [i, { pt, en, es }]; }));
// CQBAL feeds that also exist in the other two tables: the name says which one this is.
const BOTH = new Set([205, 213, 216, 220, 228, 229, 233, 234, 248, 269, 278, 298, 299, 300, 309, 317, 320, 323, 332, 343, 344, 347, 363, 370, 371, 375, 376, 377, 378, 380, 381, 385, 387, 390, 391, 392, 393, 398, 399]);
// Rows the dairy workbook does not have.
const OWN = {
  2: { pt: 'Leite materno (bezerro lactente)', en: 'Dam’s milk (nursing calf)', es: 'Leche materna (ternero lactante)' },
  72: { pt: 'Ionóforo', en: 'Ionophore', es: 'Ionóforo' },
  73: { pt: 'Bicarbonato de sódio', en: 'Sodium bicarbonate', es: 'Bicarbonato de sodio' },
  74: { pt: 'Óxido de magnésio', en: 'Magnesium oxide', es: 'Óxido de magnesio' },
};
// index here -> index in the dairy library
export const dairyIndex = (i) => (i >= 81 && i <= 201 ? i - 79 : i >= 3 && i <= 71 ? i + 123 : null);
export const feedName = (i, lang) => (OWN[i]?.[lang] ?? (CQ[i] && CQ[i][lang] + (BOTH.has(i) ? ' (CQBAL)' : ''))) ?? (dairyIndex(i) ? dairy(dairyIndex(i), lang) : undefined);
export const BANNED = new Set([...DAIRY_BANNED].map((k) => (k <= 122 ? k + 79 : k - 123))); // animal protein and fat, forbidden for ruminants in Brazil
