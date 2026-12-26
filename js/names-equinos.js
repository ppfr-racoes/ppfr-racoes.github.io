// Horse feed names by library index (Ingredientes row 52 + index). The workbook joins three lists: 3..179 (NRC 2001 dairy feeds and
// minerals, in English), 186..254 (Sistema Viçosa, Lana 2007, abbreviated Portuguese) and 259..377 (Feedstuffs 2009, in English).
import { feedName as dairy } from './names-leite.js?v=20261225q';

// index | Portuguese | English | Spanish
const NAMES = Object.fromEntries(`
3|Resíduo de panificação, farelo|Bakery by-product meal|Subproducto de panadería, harina
4|Cevada, grão laminado|Barley grain, rolled|Cebada, grano rolado
5|Cevada, radícula de malte|Barley malt sprouts|Cebada, raicillas de malta
6|Polpa de beterraba com 3% de melaço|Beet sugar pulp, 3% molasses|Pulpa de remolacha con 3% de melaza
7|Polpa de beterraba sem melaço|Beet sugar pulp, unmolassed|Pulpa de remolacha sin melaza
8|Resíduo de panificação, pão|Bread waste|Subproducto de panadería, pan
9|Resíduo de cervejaria, seco|Brewers grains, dried|Bagazo de cervecería, seco
10|Resíduo de cervejaria, úmido|Brewers grains, wet|Bagazo de cervecería, húmedo
11|Farelo de canola, extração mecânica|Canola meal, mechanically extracted|Harina de canola, extracción mecánica
12|Resíduo de cereais matinais|Cereal by-product|Subproducto de cereales de desayuno
13|Polpa cítrica, seca|Citrus pulp, dried|Pulpa de cítricos, seca
14|Resíduo de biscoito|Cookie by-product|Subproducto de galletas
15|Milho, grãos secos de destilaria com solúveis (DDGS)|Corn dry distillers grains with solubles (DDGS)|Maíz, granos secos de destilería con solubles (DDGS)
16|Farelo de glúten de milho, seco|Corn gluten feed, dried|Gluten feed de maíz, seco
17|Glúten de milho, seco|Corn gluten meal, dried|Harina de gluten de maíz, seca
18|Milho, grão seco quebrado|Corn grain, cracked, dry|Maíz, grano seco quebrado
19|Milho, grão seco moído|Corn grain, ground, dry|Maíz, grano seco molido
20|Milho, grão floculado a vapor|Corn grain, steam-flaked|Maíz, grano en hojuelas al vapor
21|Milho, espiga (grão e sabugo) seca moída|Corn grain and cob, dry, ground|Maíz, mazorca (grano y olote) seca molida
22|Milho, farelo de canjica (hominy)|Corn hominy|Maíz, hominy
23|Farelo de algodão, extração por solvente|Cottonseed meal, solvent|Harina de algodón, extracción por solvente
24|Farinha de peixe, anchova|Fish meal, anchovy|Harina de pescado, anchoveta
25|Farinha de peixe, menhaden|Fish meal, menhaden|Harina de pescado, menhaden
26|Farelo de linhaça, extração por solvente|Linseed meal, solvent|Harina de lino, extracción por solvente
27|Melaço de beterraba|Beet sugar molasses|Melaza de remolacha
28|Melaço de cana|Sugarcane molasses|Melaza de caña
29|Aveia, grão laminado|Oat grain, rolled|Avena, grano rolado
30|Aveia, grão inteiro, 41 kg/hL|Oat grain, whole, 32 lb/bu|Avena, grano entero, 41 kg/hL
31|Aveia, grão inteiro, 49 kg/hL|Oat grain, whole, 38 lb/bu|Avena, grano entero, 49 kg/hL
32|Farelo de amendoim, extração por solvente|Peanut meal, solvent|Harina de maní, extracción por solvente
33|Resíduo de batata, farelo|Potato by-product meal|Subproducto de papa, harina
34|Farelo de arroz|Rice bran|Salvado de arroz
35|Farelo de cártamo, extração por solvente|Safflower meal, solvent|Harina de cártamo, extracción por solvente
36|Sorgo, grão laminado a seco|Sorghum grain, dry rolled|Sorgo, grano rolado en seco
37|Sorgo, grão floculado a vapor|Sorghum grain, steam-flaked|Sorgo, grano en hojuelas al vapor
38|Farelo de soja, extração mecânica|Soybean meal, expeller|Harina de soya, extracción mecánica
39|Farelo de soja, protegido (escurecimento não enzimático)|Soybean meal, nonenzymatically browned|Harina de soya, protegida (pardeamiento no enzimático)
40|Farelo de soja, 44% PB|Soybean meal, solvent, 44% CP|Harina de soya, 44% PB
41|Farelo de soja, 48% PB|Soybean meal, solvent, 48% CP|Harina de soya, 48% PB
42|Soja, grão inteiro|Soybeans, whole|Soya, grano entero
43|Soja, grão inteiro tostado|Soybeans, whole, heated|Soya, grano entero tostado
44|Farelo de girassol, extração por solvente|Sunflower meal, solvent|Harina de girasol, extracción por solvente
45|Farelo de trigo|Wheat bran|Salvado de trigo
46|Trigo, grão laminado|Wheat grain, rolled|Trigo, grano rolado
47|Farelo de trigo fino (middlings)|Wheat middlings|Afrechillo de trigo (middlings)
50|Farinha de alfafa, 17% PB|Alfalfa meal, 17% CP|Harina de alfalfa, 17% PB
51|Casca de amêndoa|Almond hulls|Cáscara de almendra
52|Silagem de cevada, espigada|Barley silage, headed|Ensilaje de cebada, espigada
53|Feno de capim-bermuda Coastal|Bermudagrass hay, Coastal|Heno de bermuda Coastal
54|Feno de capim-bermuda Tifton 85|Bermudagrass hay, Tifton 85|Heno de bermuda Tifton 85
55|Silagem de milho, imatura|Corn silage, immature|Ensilaje de maíz, inmaduro
56|Silagem de milho, madura|Corn silage, mature|Ensilaje de maíz, maduro
57|Silagem de milho, normal|Corn silage, normal|Ensilaje de maíz, normal
58|Sabugo de milho|Corn cobs, yellow|Olote de maíz (marlo)
59|Casca de algodão|Cottonseed hulls|Cascarilla de algodón
60|Caroço de algodão com línter|Cottonseed, whole, with lint|Semilla de algodón con línter
61|Feno de gramíneas de clima temperado, maduro|Grass hay, cool season, mature|Heno de gramíneas de clima templado, maduro
62|Feno de gramíneas de clima temperado, imaturo|Grass hay, cool season, immature|Heno de gramíneas de clima templado, inmaduro
63|Feno de gramíneas de clima temperado, meia maturidade|Grass hay, cool season, mid-maturity|Heno de gramíneas de clima templado, madurez media
64|Pasto de gramíneas de clima temperado, vegetativo|Grass pasture, cool season, vegetative|Pastura de gramíneas de clima templado, vegetativa
65|Silagem de gramíneas de clima temperado, imatura|Grass silage, cool season, immature|Ensilaje de gramíneas de clima templado, inmaduro
66|Silagem de gramíneas de clima temperado, madura|Grass silage, cool season, mature|Ensilaje de gramíneas de clima templado, maduro
67|Silagem de gramíneas de clima temperado, meia maturidade|Grass silage, cool season, mid-maturity|Ensilaje de gramíneas de clima templado, madurez media
68|Feno de leguminosas, imaturo|Legume hay, immature|Heno de leguminosas, inmaduro
69|Feno de leguminosas, maduro|Legume hay, mature|Heno de leguminosas, maduro
70|Feno de leguminosas, meia maturidade|Legume hay, mid-maturity|Heno de leguminosas, madurez media
71|Pasto de leguminosas, vegetativo|Legume pasture, vegetative|Pastura de leguminosas, vegetativa
72|Silagem de leguminosas, meia maturidade|Legume silage, mid-maturity|Ensilaje de leguminosas, madurez media
73|Silagem de leguminosas, imatura|Legume silage, immature|Ensilaje de leguminosas, inmaduro
74|Silagem de leguminosas, madura|Legume silage, mature|Ensilaje de leguminosas, maduro
75|Feno misto de gramíneas e leguminosas, meia maturidade|Mixed grass and legume hay, mid-maturity|Heno mixto de gramíneas y leguminosas, madurez media
76|Silagem mista de gramíneas e leguminosas, imatura|Mixed grass and legume silage, immature|Ensilaje mixto de gramíneas y leguminosas, inmaduro
77|Silagem mista de gramíneas e leguminosas, madura|Mixed grass and legume silage, mature|Ensilaje mixto de gramíneas y leguminosas, maduro
78|Silagem mista de gramíneas e leguminosas, meia maturidade|Mixed grass and legume silage, mid-maturity|Ensilaje mixto de gramíneas y leguminosas, madurez media
79|Feno misto de gramíneas e leguminosas, maduro|Mixed grass and legume hay, mature|Heno mixto de gramíneas y leguminosas, maduro
80|Feno misto de gramíneas e leguminosas, imaturo|Mixed grass and legume hay, immature|Heno mixto de gramíneas y leguminosas, inmaduro
81|Feno predominante de gramíneas, imaturo|Mostly grass hay, immature|Heno con predominio de gramíneas, inmaduro
82|Feno predominante de gramíneas, maduro|Mostly grass hay, mature|Heno con predominio de gramíneas, maduro
83|Feno predominante de gramíneas, meia maturidade|Mostly grass hay, mid-maturity|Heno con predominio de gramíneas, madurez media
84|Silagem predominante de gramíneas, meia maturidade|Mostly grass silage, mid-maturity|Ensilaje con predominio de gramíneas, madurez media
85|Silagem predominante de gramíneas, imatura|Mostly grass silage, immature|Ensilaje con predominio de gramíneas, inmaduro
86|Silagem predominante de gramíneas, madura|Mostly grass silage, mature|Ensilaje con predominio de gramíneas, maduro
87|Feno predominante de leguminosas, imaturo|Mostly legume hay, immature|Heno con predominio de leguminosas, inmaduro
88|Feno predominante de leguminosas, maduro|Mostly legume hay, mature|Heno con predominio de leguminosas, maduro
89|Feno predominante de leguminosas, meia maturidade|Mostly legume hay, mid-maturity|Heno con predominio de leguminosas, madurez media
90|Silagem predominante de leguminosas, imatura|Mostly legume silage, immature|Ensilaje con predominio de leguminosas, inmaduro
91|Silagem predominante de leguminosas, meia maturidade|Mostly legume silage, mid-maturity|Ensilaje con predominio de leguminosas, madurez media
92|Silagem predominante de leguminosas, madura|Mostly legume silage, mature|Ensilaje con predominio de leguminosas, maduro
93|Feno de aveia, espigada|Oat hay, headed|Heno de avena, espigada
94|Silagem de aveia, espigada|Oat silage, headed|Ensilaje de avena, espigada
95|Silagem de azevém anual, vegetativo|Annual ryegrass silage, vegetative|Ensilaje de raigrás anual, vegetativo
96|Silagem de sorgo granífero|Sorghum silage, grain type|Ensilaje de sorgo granífero
97|Feno de sorgo-sudão|Sorghum-sudangrass hay|Heno de sorgo-sudán
98|Silagem de sorgo-sudão|Sorghum-sudangrass silage|Ensilaje de sorgo-sudán
99|Casca de soja|Soybean hulls|Cascarilla de soya
100|Silagem de soja, início da maturação|Soybean silage, early maturity|Ensilaje de soya, inicio de maduración
101|Silagem de triticale, espigado|Triticale silage, headed|Ensilaje de triticale, espigado
102|Feno de trigo, espigado|Wheat hay, headed|Heno de trigo, espigado
103|Silagem de trigo, início do espigamento|Wheat silage, early head|Ensilaje de trigo, inicio de espigado
106|Ácidos graxos de sebo hidrolisado|Hydrolyzed tallow fatty acids|Ácidos grasos de sebo hidrolizado
107|Sebo parcialmente hidrogenado|Partially hydrogenated tallow|Sebo parcialmente hidrogenado
108|Sebo|Tallow|Sebo
109|Óleo vegetal|Vegetable oil|Aceite vegetal
113|Fosfato diamônico|Diammonium phosphate|Fosfato diamónico
114|Fosfato monoamônico|Monoammonium phosphate|Fosfato monoamónico
115|Sulfato de amônio|Ammonium sulfate|Sulfato de amonio
116|Farinha de ossos|Bone meal|Harina de huesos
117|Carbonato de cálcio|Calcium carbonate|Carbonato de calcio
118|Cloreto de cálcio (2H2O, 77 a 80% de CaCl2)|Calcium chloride (2H2O, 77 to 80% CaCl2)|Cloruro de calcio (2H2O, 77 a 80% de CaCl2)
119|Cloreto de cálcio anidro (94 a 97% de CaCl2)|Calcium chloride, anhydrous (94 to 97% CaCl2)|Cloruro de calcio anhidro (94 a 97% de CaCl2)
120|Hidróxido de cálcio|Calcium hydroxide|Hidróxido de calcio
121|Iodato de cálcio|Calcium iodate|Yodato de calcio
122|Fosfato bicálcico|Dicalcium phosphate|Fosfato bicálcico
123|Fosfato monocálcico|Monocalcium phosphate|Fosfato monocálcico
124|Sulfato de cálcio (2H2O, 74% de CaSO4)|Calcium sulfate (2H2O, 74% CaSO4)|Sulfato de calcio (2H2O, 74% de CaSO4)
125|Carbonato de cobalto|Cobalt carbonate|Carbonato de cobalto
126|Carbonato de cobalto (6H2O)|Cobalt carbonate (6H2O)|Carbonato de cobalto (6H2O)
127|Dicloreto de cobalto|Cobalt dichloride|Dicloruro de cobalto
128|Sulfato de cobalto (7H2O)|Cobalt sulfate (7H2O)|Sulfato de cobalto (7H2O)
129|Sulfato de cobalto (H2O)|Cobalt sulfate (H2O)|Sulfato de cobalto (H2O)
130|Cloreto de cobre|Copper chloride|Cloruro de cobre
131|Óxido de cobre|Copper oxide|Óxido de cobre
132|Sulfato de cobre (5H2O)|Copper sulfate (5H2O)|Sulfato de cobre (5H2O)
133|Carbonato ferroso|Ferrous carbonate|Carbonato ferroso
134|Sulfato ferroso (7H2O)|Ferrous sulfate (7H2O)|Sulfato ferroso (7H2O)
135|Sulfato ferroso (H2O)|Ferrous sulfate (H2O)|Sulfato ferroso (H2O)
136|Óxido de ferro|Iron oxide|Óxido de hierro
137|Calcário|Limestone|Piedra caliza
138|Calcário dolomítico (magnésio)|Limestone, magnesium (dolomitic)|Piedra caliza dolomítica (magnesio)
139|Carbonato de magnésio|Magnesium carbonate|Carbonato de magnesio
140|Cloreto de magnésio (6H2O)|Magnesium chloride (6H2O)|Cloruro de magnesio (6H2O)
141|Hidróxido de magnésio|Magnesium hydroxide|Hidróxido de magnesio
142|Óxido de magnésio|Magnesium oxide|Óxido de magnesio
143|Óxido de magnésio (minério)|Magnesium oxide (ore)|Óxido de magnesio (mineral)
144|Óxido de magnésio (água do mar)|Magnesium oxide (seawater)|Óxido de magnesio (agua de mar)
145|Sulfato de magnésio (7H2O, sal de Epsom)|Magnesium sulfate (7H2O, Epsom salts)|Sulfato de magnesio (7H2O, sal de Epsom)
146|Sulfato de magnésio (H2O)|Magnesium sulfate (H2O)|Sulfato de magnesio (H2O)
147|Carbonato de manganês|Manganese carbonate|Carbonato de manganeso
148|Cloreto de manganês|Manganese chloride|Cloruro de manganeso
149|Cloreto de manganês (4H2O)|Manganese chloride (4H2O)|Cloruro de manganeso (4H2O)
150|Sulfato de manganês|Manganese sulfate|Sulfato de manganeso
151|Sulfato de manganês (5H2O)|Manganese sulfate (5H2O)|Sulfato de manganeso (5H2O)
152|Sulfato de manganês (H2O)|Manganese sulfate (H2O)|Sulfato de manganeso (H2O)
153|Óxido manganoso|Manganous oxide|Óxido manganoso
154|Fosfato monossódico (H2O)|Monosodium phosphate (H2O)|Fosfato monosódico (H2O)
155|Farinha de ostras|Oyster shell, ground|Conchilla de ostra molida
156|Fosfato desfluorizado|Phosphate, defluorinated|Fosfato desfluorado
157|Fosfato de rocha|Rock phosphate|Roca fosfórica
158|Fosfato de rocha, baixo flúor|Rock phosphate, low fluorine|Roca fosfórica, bajo flúor
159|Fosfato de rocha, mole|Rock phosphate, soft|Roca fosfórica, blanda
160|Ácido fosfórico|Phosphoric acid|Ácido fosfórico
161|Bicarbonato de potássio|Potassium bicarbonate|Bicarbonato de potasio
162|Carbonato de potássio|Potassium carbonate|Carbonato de potasio
163|Cloreto de potássio|Potassium chloride|Cloruro de potasio
164|Iodeto de potássio|Potassium iodide|Yoduro de potasio
165|Sulfato de potássio|Potassium sulfate|Sulfato de potasio
166|Sal comum|Salt|Sal común
167|Bicarbonato de sódio|Sodium bicarbonate|Bicarbonato de sodio
168|Carbonato de sódio (H2O)|Sodium carbonate (H2O)|Carbonato de sodio (H2O)
169|Tripolifosfato de sódio|Sodium tripolyphosphate|Tripolifosfato de sodio
170|Selenato de sódio|Sodium selenate|Selenato de sodio
171|Selenito de sódio|Sodium selenite|Selenito de sodio
172|Selenito de sódio (Na2SeO3)|Sodium selenite (Na2SeO3)|Selenito de sodio (Na2SeO3)
173|Sesquicarbonato de sódio (2H2O)|Sodium sesquicarbonate (2H2O)|Sesquicarbonato de sodio (2H2O)
174|Sulfato de sódio (10H2O)|Sodium sulfate (10H2O)|Sulfato de sodio (10H2O)
175|Ureia|Urea|Urea
176|Carbonato de zinco|Zinc carbonate|Carbonato de zinc
177|Cloreto de zinco|Zinc chloride|Cloruro de zinc
178|Óxido de zinco|Zinc oxide|Óxido de zinc
179|Sulfato de zinco (H2O, 89% de ZnSO4)|Zinc sulfate (H2O, 89% ZnSO4)|Sulfato de zinc (H2O, 89% de ZnSO4)
250|Vitamina B1 (tiamina)|Vitamin B1 (thiamin)|Vitamina B1 (tiamina)
254|Vitamina B2 (riboflavina)|Vitamin B2 (riboflavin)|Vitamina B2 (riboflavina)
259|Farinha de alfafa desidratada|Alfalfa meal, dehydrated|Harina de alfalfa deshidratada
260|Farinha de alfafa desidratada|Alfalfa meal, dehydrated|Harina de alfalfa deshidratada
261|Farinha de alfafa desidratada|Alfalfa meal, dehydrated|Harina de alfalfa deshidratada
262|Farinha de alfafa seca ao sol|Alfalfa meal, sun-cured|Harina de alfalfa secada al sol
263|Farinha de panificação|Bakery meal|Harina de panadería
264|Farinha de panificação, baixa cinza e fibra|Bakery meal, low ash and fibre|Harina de panadería, baja en ceniza y fibra
265|Cevada, grão|Barley grain|Cebada, grano
266|Cevada, grão, oeste dos EUA|Barley grain, Western US|Cebada, grano, oeste de EE. UU.
267|Malte de cevada, desidratado|Barley malt, dehydrated|Malta de cebada, deshidratada
268|Fava (Vicia faba)|Broad beans (Vicia faba)|Haba (Vicia faba)
269|Polpa de beterraba, seca|Beet pulp, dried|Pulpa de remolacha, seca
270|Farinha de sangue|Blood meal|Harina de sangre
271|Resíduo de cervejaria, seco|Brewers dried grains|Bagazo de cervecería, seco
272|Levedura de cervejaria, seca|Brewers dried yeast|Levadura de cervecería, seca
273|Trigo-sarraceno, grão|Buckwheat grain|Trigo sarraceno, grano
274|Leitelho em pó|Buttermilk, dried|Suero de mantequilla en polvo
275|Farelo de canola|Canola meal|Harina de canola
276|Caseína, seca|Casein, dried|Caseína, seca
277|Mandioca, farinha de raiz|Cassava root meal|Mandioca, harina de raíz
278|Esterco de bovinos, seco|Cattle manure, dried|Estiércol de bovinos, seco
279|Polpa cítrica, seca|Citrus pulp, dried|Pulpa de cítricos, seca
280|Farelo de coco, extração mecânica|Coconut meal, mechanically extracted|Harina de coco, extracción mecánica
281|Milho amarelo, grão|Corn, yellow, grain|Maíz amarillo, grano
282|Milho de alto óleo, grão|Corn, high oil, grain|Maíz de alto aceite, grano
283|Milho amarelo dentado, espiga moída|Corn, yellow dent, ears, ground|Maíz amarillo dentado, mazorca molida
284|Sabugo de milho, farelo|Corn cob meal|Olote de maíz (marlo), harina
285|Farelo de gérmen de milho, via úmida|Corn germ meal, wet milled|Harina de germen de maíz, vía húmeda
286|Farelo de gérmen de milho, via seca|Corn germ meal, dry milled|Harina de germen de maíz, vía seca
287|Farelo de glúten de milho|Corn gluten feed|Gluten feed de maíz
288|Glúten de milho, 41% PB|Corn gluten meal, 41% CP|Harina de gluten de maíz, 41% PB
289|Glúten de milho, 60% PB|Corn gluten meal, 60% CP|Harina de gluten de maíz, 60% PB
290|Farelo de algodão, 41% PB, pré-prensa e solvente|Cottonseed meal, 41% CP, prepress solvent|Harina de algodón, 41% PB, preprensa y solvente
291|Farelo de algodão, 41% PB, extração mecânica|Cottonseed meal, 41% CP, mechanically extracted|Harina de algodón, 41% PB, extracción mecánica
292|Farelo de algodão, 41% PB, solvente direto|Cottonseed meal, 41% CP, direct solvent|Harina de algodón, 41% PB, solvente directo
293|Casca de algodão|Cottonseed hulls|Cascarilla de algodón
294|Caroço de algodão com línter|Cottonseed, whole, with lint|Semilla de algodón con línter
295|Farinha de caranguejo|Crab meal|Harina de cangrejo
296|Grãos secos de destilaria com solúveis (bebidas)|Distillers dried grains with solubles (beverage)|Granos secos de destilería con solubles (bebidas)
297|Grãos secos de destilaria, milho|Distillers dried grains, corn|Granos secos de destilería, maíz
298|Grãos secos de destilaria com solúveis, milho|Distillers dried grains with solubles, corn|Granos secos de destilería con solubles, maíz
299|Solúveis secos de destilaria, milho|Distillers dried solubles, corn|Solubles secos de destilería, maíz
300|Gordura animal|Animal fat|Grasa animal
301|Gordura amarela (óleo de fritura)|Yellow grease|Grasa amarilla (aceite de fritura)
302|Gordura vegetal|Vegetable fat|Grasa vegetal
303|Farinha de penas|Poultry feather meal|Harina de plumas
304|Farinha de peixe, padrão AAFCO|Fish meal, AAFCO|Harina de pescado, estándar AAFCO
305|Farinha de peixe, arenque do Atlântico|Fish meal, Atlantic herring|Harina de pescado, arenque del Atlántico
306|Farinha de peixe, menhaden|Fish meal, menhaden|Harina de pescado, menhaden
307|Farinha de peixe, anchova do Peru|Fish meal, Peruvian anchovy|Harina de pescado, anchoveta peruana
308|Farinha de peixe, peixe-vermelho|Fish meal, redfish|Harina de pescado, gallineta
309|Farinha de peixe, sardinha|Fish meal, sardine|Harina de pescado, sardina
310|Farinha de peixe, atum|Fish meal, tuna|Harina de pescado, atún
311|Farinha de peixe, peixes brancos|Fish meal, white fish|Harina de pescado, pescado blanco
312|Farinha de peixe, água doce (alewife)|Fish meal, freshwater alewife|Harina de pescado, agua dulce (alewife)
313|Solúveis de peixe, condensados|Fish solubles, condensed|Solubles de pescado, condensados
314|Solúveis de peixe, desidratados|Fish solubles, dehydrated|Solubles de pescado, deshidratados
315|Linhaça, grão|Flaxseed|Linaza, semilla
316|Milho, farelo de canjica (hominy), prensado|Hominy feed, corn, screw-pressed|Maíz, hominy, prensado
317|Sorgo kafir, grão|Kafir sorghum grain|Sorgo kafir, grano
318|Farinha de algas (kelp), desidratada|Kelp meal, dehydrated|Harina de algas (kelp), deshidratada
319|Farelo de linhaça, extração mecânica|Linseed meal, expeller|Harina de lino, extracción mecánica
320|Farelo de linhaça, extração por solvente|Linseed meal, solvent|Harina de lino, extracción por solvente
321|Radícula de malte de cevada, seca|Barley malt sprouts, dried|Raicillas de malta de cebada, secas
322|Farinha de carne e ossos, 45% PB|Meat and bone meal, 45% CP|Harina de carne y huesos, 45% PB
323|Farinha de carne e ossos, 50% PB|Meat and bone meal, 50% CP|Harina de carne y huesos, 50% PB
324|Farinha de carne, 55% PB|Meat meal, 55% CP|Harina de carne, 55% PB
325|Leite integral em pó|Whole milk, dried, feed grade|Leche entera en polvo
326|Milheto, grão|Pearl millet grain|Mijo perla, grano
327|Melaço de beterraba|Beet molasses|Melaza de remolacha
328|Melaço de cana|Cane molasses|Melaza de caña
329|Melaço de cana em pó|Cane molasses, dried|Melaza de caña en polvo
330|Melaço cítrico|Citrus molasses|Melaza de cítricos
331|Melaço de amido de milho|Corn starch molasses|Melaza de almidón de maíz
332|Melaço de madeira|Wood molasses|Melaza de madera
333|Aveia, grão|Oat grain|Avena, grano
334|Aveia, grão, costa do Pacífico|Oat grain, Pacific coast|Avena, grano, costa del Pacífico
335|Aveia descascada|Oat groats (dehulled)|Avena descascarada
336|Casca de aveia|Oat hulls|Cascarilla de avena
337|Ervilha, grão de descarte|Pea seed, cull|Arveja, grano de descarte
338|Farelo de amendoim, extração por solvente|Peanut meal, solvent|Harina de maní, extracción por solvente
339|Farelo de amendoim com casca, extração mecânica|Peanut meal and hulls, mechanically extracted|Harina de maní con cáscara, extracción mecánica
340|Farinha de vísceras de aves|Poultry by-product meal|Harina de subproductos avícolas
341|Esterco de aves de gaiola, seco|Poultry manure, dried, cage|Gallinaza de jaula, seca
342|Cama de aves, seca|Poultry manure, dried, floor|Gallinaza de piso, seca
343|Farelo de colza, extração por solvente|Rapeseed meal, solvent|Harina de colza, extracción por solvente
344|Farelo de arroz integral|Rice bran, unextracted|Salvado de arroz integral
345|Casca de arroz|Rice hulls|Cascarilla de arroz
346|Arroz em casca, grão|Rough rice grain|Arroz con cáscara, grano
347|Centeio, grão|Rye grain|Centeno, grano
348|Farelo de cártamo, extração mecânica|Safflower meal, expeller|Harina de cártamo, extracción mecánica
349|Farelo de cártamo, extração por solvente|Safflower meal, solvent|Harina de cártamo, extracción por solvente
350|Farelo de cártamo, extração por solvente|Safflower meal, solvent|Harina de cártamo, extracción por solvente
351|Farelo de gergelim, extração mecânica|Sesame meal, expeller|Harina de sésamo, extracción mecánica
352|Leite desnatado em pó|Skim milk, dried|Leche descremada en polvo
353|Farelo de glúten de sorgo|Sorghum gluten feed|Gluten feed de sorgo
354|Glúten de sorgo|Sorghum gluten meal|Harina de gluten de sorgo
355|Sorgo milo, grão|Sorghum, milo, grain|Sorgo milo, grano
356|Soja integral cozida|Soybeans, full-fat, cooked|Soya integral cocida
357|Farelo de soja, extração mecânica|Soybean meal, expeller|Harina de soya, extracción mecánica
358|Farelo de soja, extração por solvente|Soybean meal, solvent|Harina de soya, extracción por solvente
359|Farelo de soja sem casca, extração por solvente|Soybean meal, dehulled, solvent|Harina de soya descascarada, extracción por solvente
360|Farelo de girassol, extração mecânica|Sunflower meal, expeller|Harina de girasol, extracción mecánica
361|Farelo de girassol, extração por solvente|Sunflower meal, solvent|Harina de girasol, extracción por solvente
362|Farelo de girassol parcialmente descascado, solvente|Sunflower meal, partially dehulled, solvent|Harina de girasol parcialmente descascarada, solvente
363|Polpa de tomate, seca|Tomato pulp, dried|Pulpa de tomate, seca
364|Triticale, grão|Triticale grain|Triticale, grano
365|Trigo duro, grão|Wheat, hard, grain|Trigo duro, grano
366|Trigo mole, grão|Wheat, soft, grain|Trigo blando, grano
367|Farelo de trigo|Wheat bran|Salvado de trigo
368|Farelo de trigo, shorts|Wheat shorts|Afrechillo de trigo, shorts
369|Farelo de gérmen de trigo|Wheat germ meal|Harina de germen de trigo
370|Farelo de trigo fino (middlings)|Wheat middlings|Afrechillo de trigo (middlings)
371|Resíduo de limpeza de trigo, nº 1|Wheat grain screenings, no. 1|Granza de trigo, n.º 1
372|Resíduo de limpeza de trigo, nº 2|Wheat grain screenings, no. 2|Granza de trigo, n.º 2
373|Resíduo de limpeza de trigo, refugo|Wheat refuse screenings|Granza de trigo, desecho
374|Soro de leite em pó, baixa lactose|Whey, low lactose, dried|Suero de leche en polvo, bajo en lactosa
375|Soro de leite em pó|Whey, dried|Suero de leche en polvo
376|Cultura de leveduras|Yeast culture|Cultivo de levaduras
377|Levedura torula, seca|Torula yeast, dried|Levadura torula, seca`.trim().split('\n').map((l) => { const [i, pt, en, es] = l.split('|'); return [i, { pt, en, es }]; }));

// The Viçosa feeds have their English and Spanish names in the dairy library (index - 60). Here: Portuguese, and what differs.
const VICOSA = Object.fromEntries(`
186|Alfafa, floração
187|Aveia, forragem verde
188|Cana-de-açúcar picada
189|Capim-andropógon
190|Capim-bahia (Paspalum)
191|Capim-bermuda (Cynodon)
192|Capim-braquiária
193|Capim-colonião
194|Capim-elefante (média)
195|Capim-gordura
196|Capim-jaraguá
197|Capim-pangola (Digitaria)
198|Pastagem (período das águas)
199|Pastagem (período da seca)
200|Silagem de girassol
201|Silagem de milho maduro
202|Silagem de sorgo
204|Farelo de arroz (Brasil)
205|Farelo de arroz desengordurado
206|Mandioca, raspa
207|Melaço
208|Milho (grão)
209|Milho desintegrado com palha e sabugo (MDPS)
210|Óleo
211|Polpa cítrica
212|Sorgo (grão)
213|Farelo de trigo (Brasil)
214|Trigo, grão
216|Caroço de algodão
217|Farelo de algodão (30% PB)
218|Farelo de algodão (44% PB)
219|Farelo de amendoim
220|Farelo de babaçu
221|Farelo de canola
222|Farelo de coco
223|Feijão
224|Farelo de girassol, 34%
225|Farelo de girassol, 45%
226|Farelo de guandu
227|Farelo de ouricuri
228|Farinha de peixe
229|Refinazil (farelo de glúten de milho)
230|Farelo de soja (44%)
231|Soja (grão)
232|Ureia
234|Calcário (Ca)
235|Fosfato bicálcico (P)
236|Sulfato de magnésio
237|Sal (Na)
238|Bicarbonato de potássio
239|Flor de enxofre
240|Sulfato de cobre
241|Sulfato de zinco
242|Sulfato de ferro
243|Sulfato de manganês
244|Iodato de potássio (I)
245|Sulfato de cobalto
246|Selenito de sódio (Se)
247|Vitamina A comercial
248|Vitamina D comercial
249|Vitamina E comercial
251|Cloreto de cálcio (CaCl2)
252|Bicarbonato de sódio (NaHCO3)
253|Cloreto de potássio (KCl)`.trim().split('\n').map((l) => l.split('|')));
const OWN = {
  187: { en: 'Oat forage, fresh', es: 'Avena, forraje verde' }, // 14% dry matter, all forage: not the grain
  228: { en: 'Fish meal', es: 'Harina de pescado' }, // left out of the dairy names
};
// Rows that would share one name: the crude protein tells them apart.
const CP = { 259: 20, 260: 17, 261: 15, 349: 22, 350: 42 };
const plain = (i, lang) => (NAMES[i] ? NAMES[i][lang] + (CP[i] ? `, ${CP[i]}% ${lang === 'en' ? 'CP' : 'PB'}` : '') : lang === 'pt' ? VICOSA[i] : OWN[i]?.[lang] ?? (VICOSA[i] && dairy(i - 60, lang)));
const all = [...Object.keys(NAMES), ...Object.keys(VICOSA)].map(Number), seen = {};
// The same feed in two of the lists has two compositions: the later one says where it comes from.
export function feedName(i, lang) {
  const n = plain(i, lang), first = (seen[lang] ??= all.sort((a, b) => a - b).reduce((m, k) => m.set(plain(k, lang), m.get(plain(k, lang)) ?? k), new Map())).get(n);
  return n && first !== i && i >= 186 ? `${n} (${i >= 259 ? 'Feedstuffs' : 'Viçosa'})` : n;
}
// Not offered: dried manure and litter, and urea; and five feeds whose energy is blank in the workbook, which would count as zero.
export const LEFT_OUT = new Set([278, 341, 342, 175, 232, 301, 302, 315, 345, 364]);
