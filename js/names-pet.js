// Dog and cat food names by library index (row 53 + index). Portuguese is the workbook's own text. Its English and Spanish columns
// were machine-translated ("lagarto", the beef cut, became "lizard"), so the wrong ones are corrected here.

// Not offered: section headings and empty rows; drugs; and foods known to be toxic to dogs or cats (garlic, onion, leek, grapes, avocado,
// cocoa and chocolate, star fruit, tamarind, castor meal, walnut) with the prepared foods usually seasoned with onion or garlic.
const RANGES = [[231, 232], [349, 350], [378, 379], [551, 553], [626, 627], [632, 633], [688, 692], [717, 726], [742, 745], [819, 826], [828, 839], [841, 844], [846, 850]];
export const BANNED = new Set([102, 123, 128, 133, 138, 144, 151, 159, 166, 176, 183, 192, 197, 199, 205, 208, 220, // headings
  274, 291, 889, // no composition or no energy in the workbook (889, green coconut: its energy is an error that spreads to the whole diet)
  49, 303, 305, 310, 333, 364, 368, 381, 402, 403, 411, 415, 425, 445, 453, 459, 463, 479, 486, 545, 580, 609, 642, 703, 803, 808, 895,
  ...RANGES.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))]);

const PT = Object.fromEntries(`
23|Carne e ossos, farinha 38% PB
24|Carne e ossos, farinha 43% PB
25|Carne e ossos, farinha 48% PB
26|Carne e ossos, farinha 52% PB
27|Carne e ossos, farinha 60% PB
100|Vísceras, farinha de aves, alta gordura
99|Vísceras, farinha de aves
101|Vísceras, farinha de suínos
104|Farinha de ossos autoclavada
105|Farinha de ossos calcinada
162|Cloreto férrico hexahidratado
233|Cloreto de colina 70%
234|Sulfato de cobre CuSO4
237|Premix mineral para gatos
238|Premix vitamínico para gatos (238)
240|Bicarbonato de sódio NaHCO3
241|Cloreto de potássio KCl
242|Bicarbonato de potássio KHCO3
243|Cloreto de cálcio CaCl2
244|Cloreto de sódio NaCl
255|Lisina sulfato
257|L-Treonina
262|Premix mineral para cães
275|Óleo de anchova
276|Óleo de arenque
277|Óleo de menhaden
278|Óleo de capelim
279|Óleo de fígado de bacalhau
280|Óleo de peixe-vermelho
281|Óleo de salmão
282|Premix vitamínico para cães
283|Premix vitamínico
284|Premix vitamínico para gatos
290|Ovo integral desidratado
562|Margarina, com óleo interesterificado, com sal (65% de lipídeos)
659|Carne, bovina, filé mignon, sem gordura, cru
660|Carne, bovina, filé mignon, sem gordura, grelhado
791|Geleia, mocotó, natural
`.trim().split('\n').map((l) => l.split('|')));

// index | English | Spanish (empty: the workbook's own)
const FIX = Object.fromEntries(`
1|Inert filler|Inerte
3|Albumin|Albúmina
5|Mesquite Pod Meal|Algarrobo (Prosopis), Harina
10|Starch|Almidón
12||Arroz, Salvado
11||Arroz, Salvado Desengrasado
17|Sweet Potato, Dried|Batata, Harina
18|Cookie and Cracker Residue|Galletas, Residuo
23|Meat and Bone Meal, 38% CP|Carne y huesos, Harina 38% PB
24|Meat and Bone Meal, 43% CP|Carne y huesos, Harina 43% PB
25|Meat and Bone Meal, 48% CP|Carne y huesos, Harina 48% PB
26|Meat and Bone Meal, 52% CP|Carne y huesos, Harina 52% PB
27|Meat and Bone Meal, 60% CP|Carne y huesos, Harina 60% PB
32|Coconut Meal|
36|Coconut Oil|Aceite de Coco
37|Poultry Fat|
38|Beef Tallow|
39|Lard|
46|Brewer's Yeast|Levadura de Cerveza
47|Distillery Yeast|Levadura de Destilería de Alcohol
48|Pasta Residue|Pasta, Residuo
63|Canola Oil|
64|Palm Oil|Aceite de Palma
65|Corn Oil|
66|Soybean Oil|
67|Ouricuri Palm Meal|
71|Feather and Poultry Byproduct Meal|
77||Soja, Cáscara
78|Soybean Protein Concentrate|Soja, Concentrado Proteico
79||Soja, Harina 44% PB
80||Soja, Harina 45% PB
81||Soja, Harina 46% PB
82||Soja, Harina 48% PB
83||Soja, Integral Extrusada
84||Soja, Integral Micronizada
85||Soja, Integral Tostada
86||Soja, Aislado Proteico
87|Soybean, Partially Defatted, Extruded|Soja, Semiintegral Extrusada
88|Soybean, Partially Defatted, Toasted|Soja, Semiintegral Tostada
97||Trigo, Triguillo
99||Vísceras de Aves, Harina
100|Poultry Byproduct Meal, High Fat|Vísceras de Aves, Harina Alta Grasa
101||Vísceras de Cerdos, Harina
104|Bone Meal, Steamed|Harina de Huesos Autoclavada
105|Bone Ash|Harina de Huesos Calcinada
106|Monocalcium Phosphate|
107|Dicalcium Phosphate|
108|Monodicalcium Phosphate|
109|Tricalcium Phosphate|
110|Monosodium Phosphate|
111|Disodium Phosphate|
112|Monoammonium Phosphate|
113|Diammonium Phosphate|
114|Potassium Phosphate|
115|Araxá Rock Phosphate|Fosfato de Roca Araxá
116|Catalão Rock Phosphate|Fosfato de Roca Catalão
117|Jacupiranga Rock Phosphate|Fosfato de Roca Jacupiranga
118|Patos de Minas Rock Phosphate|Fosfato de Roca Patos de Minas
119|Tapira Rock Phosphate|Fosfato de Roca Tapira
120|Semi-defluorinated Phosphate|Fosfato Semidesfluorado
121|Single Superphosphate|Superfosfato Simple
122|Triple Superphosphate|Superfosfato Triple
124|Calcitic Limestone|Caliza Calcítica
125||Caliza Dolomítica
131||Cloruro de Magnesio
134||Sal Común
142||Cloruro de Potasio
145|Copper sulphate pentahydrate|Sulfato de cobre pentahidratado
148|Tribasic copper chloride|
152||Cobre lisina FG
162||Cloruro férrico hexahidratado
169|Iron lysine complex|
171|Iron EDTA|Hierro EDTA
174||Gluconato ferroso
175||Proteinato de hierro
191||Proteinato de manganeso
195||Yoduro de cobre
196||Yoduro de potasio
198|Ethylenediamine dihydroiodide (EDDI)|Dihidroyoduro de etilendiamina (EDDI)
202||Selenato de sodio decahidratado
203|Selenium metal|Selenio metálico
206||Levadura de selenio
207|L-Selenomethionine|L-Selenometionina
211|Basic zinc carbonate|
213|Tetrabasic zinc chloride|
216|Zinc metal dust|
223|Zinc methionine complex|
224|Zinc amino acid chelate|
233|Choline chloride 70%|Cloruro de colina 70%
234|Copper sulphate CuSO4|Sulfato de cobre CuSO4
235||L-Lisina HCl
236|Methionine hydroxy analogue (MHA)|
237|Mineral premix for cats|Premezcla mineral para gatos
238|Vitamin premix for cats (238)|Premezcla vitamínica para gatos (238)
239|Oyster shell meal|Harina de Ostras
240|Sodium bicarbonate NaHCO3|Bicarbonato de sodio NaHCO3
241|Potassium chloride KCl|Cloruro de potasio KCl
242|Potassium bicarbonate KHCO3|Bicarbonato de potasio KHCO3
243|Calcium chloride CaCl2|Cloruro de calcio CaCl2
244|Sodium chloride NaCl|Cloruro de sodio NaCl
246||L-Triptófano
254|Lysine HCl|Lisina HCl
255|Lysine sulphate|Lisina sulfato
256||DL Metionina
257||L-Treonina
258||Triptófano
262|Mineral premix for dogs|Premezcla mineral para perros
264|Mineral premix, pre-starter|Premezcla mineral, preinicio
265|Mineral premix, starter|Premezcla mineral, inicio
266|Mineral premix, grower|Premezcla mineral, crecimiento
267|Mineral premix, finisher|Premezcla mineral, terminación
268|Mineral premix, breeders|Premezcla mineral, reproducción
275|Anchovy oil|Aceite de anchoa
276|Herring oil|Aceite de arenque
277|Menhaden oil|Aceite de menhaden
278|Capelin oil|Aceite de capelán
279|Cod liver oil|Aceite de hígado de bacalao
280|Redfish oil|Aceite de gallineta nórdica
281|Salmon oil|Aceite de salmón
282|Vitamin premix for dogs|Premezcla vitamínica para perros
283|Vitamin premix|Premezcla vitamínica
284|Vitamin premix for cats|Premezcla vitamínica para gatos
285|L-Taurine|
286||Harina de Pollo
287||Harina de Cordero
288||Harina de carne vacuna
290|Whole egg, dried|Huevo entero deshidratado
301||Avena, copos, crudos
302|Biscuit, sweet, corn starch|Galleta dulce de maicena
304|Biscuit, sweet, strawberry filling|
306|Wafer, strawberry filling|Barquillo relleno de fresa
307|Cream cracker|Galleta salada, cream cracker
308|Cake mix|Mezcla para pastel
309|Cake, ready to eat, cassava|Pastel listo, mandioca
311|Cake, ready to eat, coconut|Pastel listo, coco
312|Cake, ready to eat, corn|Pastel listo, maíz
313|Hominy, white, raw|Maíz blanco para mazamorra, crudo
314|Hominy pudding, with whole milk|Mazamorra de maíz blanco, con leche entera
317|Porridge, corn, infant|Papilla de maíz, infantil
318|Cereal mix for smoothies, wheat, barley and oats|Mezcla de cereales para batidos, trigo, cebada y avena
320|Breakfast cereal, corn, with sugar|Cereales para el desayuno, maíz, con azúcar
322|Creamed corn mix, powder|Crema de maíz, en polvo
323|Green corn pudding (curau)|Crema dulce de maíz tierno (curau)
324|Green corn pudding (curau), mix|Crema dulce de maíz tierno (curau), mezcla
325||Harina de arroz, enriquecida
326||Harina de centeno, integral
327||Harina de maíz, amarilla
329|Wheat flour|
330|Milk and cereal flour|Harina lacteada, de cereales
334|Pasta, wheat, raw|Pasta de trigo, cruda
335||Pasta de trigo, cruda, con huevo
336|Corn starch, raw|Almidón de maíz, crudo
337|Cornmeal, raw|Harina de maíz (fubá), cruda
338|Sweet corn, raw|Maíz tierno, crudo
339|Sweet corn, canned, drained|Maíz tierno, enlatado, escurrido
341|Green corn tamale (pamonha), pre-cooked bar|Pamonha (tamal de maíz), barra precocida
342|Bread, oat, sliced|Pan de avena, de molde
343||Pan de soja
344|Bread, gluten, sliced|Pan de gluten, de molde
345|Bread, corn, sliced|Pan de maíz, de molde
346|Bread, whole wheat, sliced|Pan de trigo integral, de molde
347|Bread roll, wheat|Pan francés, de trigo
348|Bread, wheat, kneaded|Pan de trigo, sobado
351|Pastel (thin pastry), cheese, raw|Empanada fina de queso, cruda
352|Pastel (thin pastry), cheese, fried|Empanada fina de queso, frita
353|Pastel (thin pastry), dough, raw|Masa para empanada fina, cruda
354|Pastel (thin pastry), dough, fried|Masa para empanada fina, frita
355|Popcorn, with soybean oil, unsalted|
357|Toast, bread roll|Tostada, pan francés
360|Kabocha squash, cooked|Calabaza kabocha, cocida
361|Kabocha squash, raw|Calabaza kabocha, cruda
362|Squash, menina brasileira, raw|Calabaza menina brasileira, cruda
363|Pumpkin, moranga, raw|Calabaza moranga, cruda
365|Butternut squash, raw|Calabaza de cuello, cruda
366|Zucchini, cooked|Calabacín, cocido
367|Zucchini, raw|Calabacín, crudo
369|Squash, summer, raw|Calabacín paulista, crudo
373|Lettuce, iceberg, raw|
375|Lettuce, butterhead, raw|Lechuga, lisa, cruda
377|African basil (alfavaca), raw|Albahaca alfavaca, cruda
380|Chicory, leaf (almeirão), raw|Achicoria de hoja (almeirão), cruda
382|Arracacha, cooked|Arracacha, cocida
383|Arracacha, raw|Arracacha, cruda
384|Sweet potato, cooked|Batata (boniato), cocida
385|Sweet potato, raw|Batata (boniato), cruda
386|Potato chips, packaged|Papas fritas de bolsa
387|Potato, boiled|Papa, cocida
388|Potato, raw|Papa, cruda
389|Potato, fried|Papa, frita
390|Potato, sautéed|Papa, salteada
394|Beetroot, raw|Remolacha, cruda
395|Cassava starch biscuit|Galleta de almidón de mandioca
399|Yam, raw|Ñame, crudo
400|Amaranth leaves (caruru), raw|Hojas de amaranto (caruru), crudas
401|Catalogna chicory, raw|Achicoria catalogna, cruda
404|Carrot, cooked|Zanahoria, cocida
405|Carrot, raw|Zanahoria, cruda
406|Escarole, raw|Escarola, cruda
410|Collard greens, raw|Col forrajera (couve), cruda
414|New Zealand spinach, raw|Espinaca de Nueva Zelanda, cruda
416|Cassava flour, raw|Harina de mandioca, cruda
417|Cassava flour, toasted|Harina de mandioca, tostada
418|Fermented cassava flour (puba)|Harina de mandioca fermentada (puba)
419|Cassava starch|Almidón de mandioca
420|Bean sprouts, raw|Brotes de frijol, crudos
421|Taro (inhame), raw|Malanga (inhame), cruda
422|Scarlet eggplant (jiló), raw|Jiló, crudo
423||Mandioca, cocida
424||Mandioca, cruda
426||Mandioca, frita
428|West Indian gherkin (maxixe), raw|Pepinillo antillano (maxixe), crudo
429|Mustard greens, raw|Mostaza, hoja, cruda
430|Potato gnocchi, cooked|Ñoquis de papa, cocidos
432|Heart of palm, juçara, preserved|Palmito, juçara, en conserva
433|Heart of palm, peach palm, preserved|Palmito, pupunha, en conserva
434|Cheese bread (pão de queijo), baked|Pan de queso, horneado
435|Cheese bread (pão de queijo), raw|Pan de queso, crudo
437||Pimiento, amarillo, crudo
438|Bell pepper, green, raw|Pimiento, verde, crudo
440|Cassava starch, sweet (polvilho doce)|Almidón de mandioca dulce
444|Cabbage, red, raw|
448|Mixed vegetables, canned|Mezcla de verduras, enlatada
449|Sow thistle, raw|Cerraja, cruda
450|Tannia leaves (taioba), raw|Hojas de taioba, crudas
452|Tomato paste|Extracto de tomate
454||Puré de tomate
455|Tomato, salad type|Tomate para ensalada
456|Green beans, raw|Judías verdes, crudas
462|Abiu, raw|Abiu, crudo
464||Açaí, pulpa, congelada
467|Prunes, canned, syrup|Ciruela, almíbar de conserva
471|Plantain, raw|Plátano macho, crudo
472|Banana sweet, bar|Dulce de banana en barra
473|Banana, figo, raw|Banana figo, cruda
474|Banana, maçã, raw|Banana manzana, cruda
475|Banana, Cavendish, raw|Banana Cavendish, cruda
476|Banana, ouro, raw|Banana oro, cruda
477|Banana, pacova, raw|Banana pacova, cruda
478|Banana, prata, raw|Banana prata, cruda
480|Ambarella (cajá-manga), raw|Jobo de la India (cajá-manga), crudo
481|Yellow mombin (cajá), pulp, frozen|Jobo (cajá), pulpa, congelada
482|Cashew apple, raw|Marañón, fruta, crudo
483|Cashew apple, pulp, frozen|Marañón, pulpa, congelada
484|Cashew apple, concentrated juice, bottled|Marañón, jugo concentrado, envasado
487|Red mombin (ciriguela), raw|Ciruela mombín (ciriguela), cruda
494|Guava paste|Dulce de guayaba en pasta
495|Guava sweet, chunky (cascão)|Dulce de guayaba con cáscara
497|Soursop, raw|Guanábana, cruda
500||Yaca, cruda
501|Java plum (jamelão), raw|Jambolán, crudo
503|Orange, navel, raw|Naranja, navel, cruda
504|Orange, navel, juice|Naranja, navel, jugo
505|Orange, sour, raw|Naranja agria, cruda
506|Orange, sour, juice|Naranja agria, jugo
507|Orange, lima, raw|
508|Orange, lima, juice|
509|Orange, pera, raw|Naranja, pera, cruda
510|Orange, pera, juice|
511|Orange, Valencia, raw|Naranja, Valencia, cruda
512|Orange, Valencia, juice|
513|Rangpur lime, juice|Limón mandarina (cravo), jugo
514|Key lime, juice|Limón sutil (gallego), jugo
515|Tahiti lime, raw|Limón Tahití, crudo
519|Papaya, in syrup, drained|Papaya, dulce en almíbar, escurrida
520|Papaya, Formosa, raw|Papaya, Formosa, cruda
521|Papaya, small (papaia), raw|Papaya, pequeña (papaia), cruda
522|Green papaya, in syrup, drained|
532|Tangerine, Murcott, raw|Mandarina, Murcott, cruda
533|Tangerine, Rio, raw|Mandarina, Rio, cruda
541|Sugar apple (pinha), raw|Anón (pinha), crudo
542|Surinam cherry (pitanga), raw|
543|Surinam cherry (pitanga), pulp, frozen|
556|Palm oil (dendê)|Aceite de palma (dendê)
564|Babassu oil|
568|Pequi oil|Aceite de pequi
569|Soybean oil|
573|Pollock, fillet, frozen, roasted|
574|Pollock, fillet, frozen, cooked|
575|Pollock, fillet, frozen, raw|
576|Pollock, fillet, frozen, grilled|
581||Cazón, rodaja, con harina de trigo, frito
582|Dogfish, steak, cooked|Cazón, rodaja, cocido
583|Dogfish, steak, raw|Cazón, rodaja, crudo
586|Shrimp, seabob, headless, in shell, fried|Camarón siete barbas, sin cabeza, con cáscara, frito
588|Curimba, raw|Curimba, crudo
589|Curimbatá, roasted|Curimbatá, asado
590|Curimbatá, cooked|Curimbatá, cocido
595|Freshwater dourada, fresh|Dourada de agua dulce, fresca
599|Anchovy (manjuba), with wheat flour, fried|Anchoíta (manjuba), con harina de trigo, frita
600|Anchovy (manjuba), fried|Anchoíta (manjuba), frita
604|Weakfish, white, raw|Pescadilla, blanca, cruda
605|Weakfish, white, fried|Pescadilla, blanca, frita
606|Weakfish, fillet, with wheat flour, fried|Pescadilla, filete, con harina de trigo, frito
607|Weakfish, fillet, raw|Pescadilla, filete, crudo
608|Weakfish, fillet, fried|Pescadilla, filete, frito
610|Weakfish, small, raw|Pescadilla pequeña, cruda
611|Spotted sorubim (pintado), roasted|Surubí (pintado), asado
612|Spotted sorubim (pintado), raw|Surubí (pintado), crudo
613|Spotted sorubim (pintado), grilled|Surubí (pintado), a la parrilla
614|Triggerfish (porquinho), raw|Pez ballesta (porquinho), crudo
618|Sardines, roasted|Sardina, asada
622||Tucunaré, filete, congelado, crudo
625|Ham, cooked, pork shoulder (apresuntado)|Fiambre de cerdo (apresuntado)
698|Chicken, drumstick, with skin, roasted|
699|Chicken, drumstick, with skin, raw|
700|Chicken, drumstick, skinless, cooked|
701|Chicken, drumstick, skinless, raw|
713|Chicken, thigh, with skin, roasted|Pollo, contramuslo, con piel, asado
714|Chicken, thigh, with skin, raw|Pollo, contramuslo, con piel, crudo
715|Chicken, thigh, skinless, roasted|Pollo, contramuslo, sin piel, asado
716|Chicken, thigh, skinless, raw|Pollo, contramuslo, sin piel, crudo
729|Pork, chop, raw|Cerdo, chuleta, cruda
730|Pork, chop, fried|Cerdo, chuleta, frita
731|Pork, chop, grilled|Cerdo, chuleta, a la parrilla
732||Cerdo, costilla, asada
733||Cerdo, costilla, cruda
736||Cerdo, oreja, salada, cruda
737|Pork, leg, roasted|Cerdo, pierna, asada
738|Pork, leg, raw|Cerdo, pierna, cruda
746|Pork fatback, raw|Tocino, crudo
747|Pork fatback, fried|Tocino, frito
750|Dairy drink, peach|Bebida láctea, durazno
751|Cream|Crema de leche
764|Cheese, minas frescal|Queso minas frescal
765|Cheese, minas, semi-cured|Queso minas, semicurado
766||Queso mozzarella
768|Cheese, pasteurized|Queso pasteurizado
770|Cheese, prato|Queso prato
771|Cream cheese (requeijão)|Queso crema (requeijão)
778|Egg white, chicken, boiled 10 minutes|Huevo de gallina, clara, cocida 10 minutos
779|Egg yolk, chicken, boiled 10 minutes|Huevo de gallina, yema, cocida 10 minutos
780|Egg, chicken, whole, boiled 10 minutes|Huevo de gallina, entero, cocido 10 minutos
781||Huevo de gallina, entero, crudo
782||Huevo de gallina, entero, frito
777||Huevo de codorniz, entero, crudo
788|Coconut candy, white|Dulce de coco, blanco (cocada)
789|Pumpkin sweet, creamy|Dulce de calabaza, cremoso
790|Dulce de leche, creamy|Dulce de leche, cremoso
791|Calf's foot jelly, plain|Gelatina de pata de vaca, natural
792|Corn syrup|Jarabe de maíz
793|Coconut marshmallow (maria-mole)|Maria-mole (malvavisco de coco)
794|Coconut marshmallow (maria-mole), toasted coconut|Maria-mole, coco tostado
795|Quince paste|Dulce de membrillo
796|Honey|
797|Molasses, cane|Melaza de caña
798|Coconut and egg yolk custard (quindim)|Quindim (flan de coco y yema)
799|Unrefined cane sugar (rapadura)|Panela (rapadura)
802|Baking powder|Polvo de hornear
805|Salt, reduced sodium|Sal dietética
807|Soy sauce|Salsa de soja
811|Olives, black, preserved|
812|Olives, green, preserved|Aceitunas, verdes, en conserva
815|Mayonnaise, with eggs|Mayonesa, con huevo
827|Couscous, corn, cooked with salt|Cuscús de maíz, cocido con sal
840|Vegetables, steamed|Verduras, cocidas al vapor
853|Peanuts, raw|Maní, grano, crudo
854|Peanuts, roasted, salted|Maní, tostado, salado
859|Beans, black-eyed peas, cooked|Frijol caupí, cocido
860|Beans, black-eyed peas, raw|Frijol caupí, crudo
865|Beans, speckled, cooked|Frijol pinto (rajado), cocido
866|Beans, speckled, raw|Frijol pinto (rajado), crudo
867|Beans, rosinha, cooked|
868|Beans, rosinha, raw|
869|Beans, red, cooked|Frijoles, rojos, cocidos
870|Beans, red, raw|Frijoles, rojos, crudos
872|Pigeon peas, raw|Gandul, crudo
875|Peanut candy, ground (paçoca)|Dulce de maní molido (paçoca)
876|Peanut brittle (pé-de-moleque)|Turrón de maní (pé-de-moleque)
877|Soy flour|
878|Soy milk, plain|Bebida de soja, natural
879|Soy milk, powder|Bebida de soja, en polvo
880|Tofu|Tofu
881|Lupins, raw|Altramuz, crudo
882|Lupins, preserved|Altramuz, en conserva
887|Brazil nuts, raw|Nuez de Brasil, cruda
890|Babassu mesocarp flour, raw|Harina de mesocarpio de babasú, cruda
891|Sesame seeds|
892|Flaxseed|Semilla de lino
893|Araucaria pine nuts (pinhão), cooked|Piñón de araucaria, cocido
894|Peach palm fruit (pupunha), cooked|Pupunha (chontaduro), cocida
`.trim().split('\n').map((l) => { const [i, ...x] = l.split('|'); return [i, x]; }));

// Beef: cut | English | Spanish, by its first index; the rest of the name (fat, cooking) follows the Portuguese.
const CUTS = {
  'acém': ['chuck', 'aguja'], 'bucho': ['tripe', 'mondongo'], 'capa de contra-filé': ['rib cap', 'tapa de bife ancho'], 'charque': ['jerked beef (charque)', 'charque'],
  'contra-filé de costela': ['rib eye', 'bife ancho'], 'contra-filé': ['striploin', 'bife de chorizo'], 'costela': ['ribs', 'costilla'], 'coxão duro': ['outside round', 'nalga de afuera'],
  'coxão mole': ['inside round', 'nalga de adentro'], 'cupim': ['hump', 'giba'], 'fígado': ['liver', 'hígado'], 'filé mignon': ['tenderloin', 'lomo'], 'flanco': ['flank', 'falda'],
  'fraldinha': ['flap', 'vacío'], 'lagarto': ['eye of round', 'peceto'], 'língua': ['tongue', 'lengua'], 'maminha': ['tri-tip', 'colita de cuadril'], 'miolo de alcatra': ['top sirloin', 'corazón de cuadril'],
  'músculo': ['shank', 'jarrete'], 'paleta': ['shoulder', 'paleta'], 'patinho': ['knuckle', 'bola de lomo'], 'peito': ['brisket', 'pecho'], 'picanha': ['rump cap (picanha)', 'tapa de cuadril (picanha)'], 'seca': ['dried beef (carne seca)', 'carne seca'],
};
const WAYS = {
  'moído': ['ground', 'molida'], 'sem gordura': ['trimmed of fat', 'sin grasa'], 'com gordura': ['with fat', 'con grasa'],
  'cru': ['raw', 'cruda'], 'crua': ['raw', 'cruda'], 'cozido': ['cooked', 'cocida'], 'cozida': ['cooked', 'cocida'], 'assado': ['roasted', 'asada'], 'assada': ['roasted', 'asada'], 'grelhado': ['grilled', 'a la parrilla'], 'grelhada': ['grilled', 'a la parrilla'],
};
function beef(pt, k) {
  const parts = pt.split(/\s*,\s*/).slice(2).map((x) => (CUTS[x] ?? WAYS[x])?.[k]);
  return parts.includes(undefined) ? null : [k ? 'Carne vacuna' : 'Beef', ...parts].join(', ');
}

const PROPER = /\b(fuji|haden|palmer|tommy atkins|murcott|rio grande|rio|park|williams|aurora|italia|argentina|brazil|brasil|tahiti|tahití|formosa|valencia|cavendish|brazilian|new zealand|nueva zelanda|surinam|java|ponkan|uht|india|west indian|african|prosopis)\b/gi;
const title = (s) => s.replace(/(^|\s)(\S)/g, (m, a, c) => a + c.toUpperCase());
const tidy = (s) => String(s ?? '').replace(/[²³]/g, '').replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/(\d)\s*%\s*PB\b/g, '$1% PB').replace(/\s+-\s+/g, '-').trim();
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
// The workbook's text for a food in a language: pt, en, es as read from its library.
export function petName(index, lang, pt, own) {
  const P = PT[index] ?? tidy(pt);
  if (lang === 'pt') return P;
  const k = lang === 'en' ? 0 : 1, fix = FIX[index]?.[k];
  if (fix) return fix;
  if (index >= 628 && index <= 687) { const b = beef(P, k); if (b) return b; }
  const s = tidy(own) || P;
  return index < 295 ? cap(s) : cap(s.toLowerCase().replace(PROPER, (m) => (/^uht$/i.test(m) ? 'UHT' : title(m)))); // the food table's rows come in mixed capitals
}
