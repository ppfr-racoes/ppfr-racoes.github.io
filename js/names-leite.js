// Dairy feed names by library index. The workbook has the NRC 2001 feeds (2..122) in English and the Brazilian ones (126..193) in Portuguese.
const table = (text) => Object.fromEntries(text.trim().split('\n').map((l) => { const [i, a, b] = l.split('|'); return [i, [a, b]]; }));
// index | Portuguese | Spanish
const NRC = table(`
2|Farinha de alfafa, 17% PB|Harina de alfalfa, 17% PB
3|Casca de amêndoa|Cáscara de almendra
4|Bagaço de maçã, úmido|Bagazo de manzana, húmedo
5|Resíduo de panificação, farelo|Subproducto de panadería, harina
6|Resíduo de panificação, pão|Subproducto de panadería, pan
7|Resíduo de cereais matinais|Subproducto de cereales de desayuno
8|Resíduo de biscoito|Subproducto de galletas
9|Cevada, grão laminado|Cebada, grano rolado
10|Cevada, radícula de malte|Cebada, raicillas de malta
11|Silagem de cevada, espigada|Ensilaje de cebada, espigada
12|Polpa de beterraba, seca|Pulpa de remolacha, seca
13|Feno de capim-bermuda Coastal, início do florescimento|Heno de bermuda Coastal, inicio de espigado
14|Feno de capim-bermuda Tifton 85, 3 a 4 semanas|Heno de bermuda Tifton 85, 3 a 4 semanas
17|Resíduo de cervejaria, seco|Bagazo de cervecería, seco
18|Resíduo de cervejaria, úmido|Bagazo de cervecería, húmedo
19|Canola, grão|Canola, semilla
20|Farelo de canola, extração mecânica|Harina de canola, extracción mecánica
21|Resíduo de chocolate|Subproducto de chocolate
22|Polpa cítrica, seca|Pulpa de cítricos, seca
23|Sabugo de milho|Olote de maíz (marlo)
24|Milho, grãos secos de destilaria com solúveis (DDGS)|Maíz, granos secos de destilería con solubles (DDGS)
25|Farelo de glúten de milho, seco|Gluten feed de maíz, seco
26|Glúten de milho, seco|Harina de gluten de maíz, seca
27|Milho, grão seco quebrado|Maíz, grano seco quebrado
28|Milho, grão seco moído|Maíz, grano seco molido
29|Milho, grão floculado a vapor|Maíz, grano en hojuelas al vapor
30|Milho, grão úmido laminado|Maíz, grano húmedo rolado
31|Milho, grão úmido moído|Maíz, grano húmedo molido
32|Milho, espiga (grão e sabugo) seca moída|Maíz, mazorca (grano y olote) seca molida
33|Milho, espiga (grão e sabugo) úmida|Maíz, mazorca (grano y olote) húmeda
34|Milho, farelo de canjica (hominy)|Maíz, hominy
35|Silagem de milho, imatura, 25% MS|Ensilaje de maíz, inmaduro, 25% MS
36|Silagem de milho, normal, 32-38% MS|Ensilaje de maíz, normal, 32-38% MS
37|Silagem de milho, madura, 40% MS|Ensilaje de maíz, maduro, 40% MS
38|Caroço de algodão, inteiro com línter|Semilla de algodón, entera con línter
39|Casca de algodão|Cáscara de algodón
40|Farelo de algodão, solvente, 41% PB|Harina de algodón, solvente, 41% PB
41|Gordura, sabões de cálcio|Grasa, jabones de calcio
45|Óleo vegetal|Aceite vegetal
50|Gramíneas de clima temperado, pasto em manejo intensivo|Gramíneas de clima templado, pastura con manejo intensivo
51|Gramíneas de clima temperado, feno, todas as amostras|Gramíneas de clima templado, heno, todas las muestras
52|Gramíneas de clima temperado, feno imaturo, 55% FDN|Gramíneas de clima templado, heno inmaduro, 55% FDN
53|Gramíneas de clima temperado, feno de meia maturidade, 55-60% FDN|Gramíneas de clima templado, heno de madurez media, 55-60% FDN
54|Gramíneas de clima temperado, feno maduro, 60% FDN|Gramíneas de clima templado, heno maduro, 60% FDN
55|Gramíneas de clima temperado, silagem, todas as amostras|Gramíneas de clima templado, ensilaje, todas las muestras
56|Gramíneas de clima temperado, silagem imatura, 55% FDN|Gramíneas de clima templado, ensilaje inmaduro, 55% FDN
57|Gramíneas de clima temperado, silagem de meia maturidade, 55-60% FDN|Gramíneas de clima templado, ensilaje de madurez media, 55-60% FDN
58|Gramíneas de clima temperado, silagem madura, 60% FDN|Gramíneas de clima templado, ensilaje maduro, 60% FDN
59|Gramínea-leguminosa, mais gramínea, feno imaturo, 51% FDN|Gramínea-leguminosa, más gramínea, heno inmaduro, 51% FDN
60|Gramínea-leguminosa, mais gramínea, feno de meia maturidade, 51-57% FDN|Gramínea-leguminosa, más gramínea, heno de madurez media, 51-57% FDN
61|Gramínea-leguminosa, mais gramínea, feno maduro, 57% FDN|Gramínea-leguminosa, más gramínea, heno maduro, 57% FDN
62|Gramínea-leguminosa, mais gramínea, silagem imatura, 51% FDN|Gramínea-leguminosa, más gramínea, ensilaje inmaduro, 51% FDN
63|Gramínea-leguminosa, mais gramínea, silagem de meia maturidade, 51-57% FDN|Gramínea-leguminosa, más gramínea, ensilaje de madurez media, 51-57% FDN
64|Gramínea-leguminosa, mais gramínea, silagem madura, 57% FDN|Gramínea-leguminosa, más gramínea, ensilaje maduro, 57% FDN
65|Gramínea-leguminosa, mistura igual, feno imaturo, 47% FDN|Gramínea-leguminosa, mezcla pareja, heno inmaduro, 47% FDN
66|Gramínea-leguminosa, mistura igual, feno de meia maturidade, 47-53% FDN|Gramínea-leguminosa, mezcla pareja, heno de madurez media, 47-53% FDN
67|Gramínea-leguminosa, mistura igual, feno maduro, 53% FDN|Gramínea-leguminosa, mezcla pareja, heno maduro, 53% FDN
68|Gramínea-leguminosa, mistura igual, silagem imatura, 47% FDN|Gramínea-leguminosa, mezcla pareja, ensilaje inmaduro, 47% FDN
69|Gramínea-leguminosa, mistura igual, silagem de meia maturidade, 47-53% FDN|Gramínea-leguminosa, mezcla pareja, ensilaje de madurez media, 47-53% FDN
70|Gramínea-leguminosa, mistura igual, silagem madura, 47% FDN|Gramínea-leguminosa, mezcla pareja, ensilaje maduro, 47% FDN
71|Gramínea-leguminosa, mais leguminosa, feno imaturo, 44% FDN|Gramínea-leguminosa, más leguminosa, heno inmaduro, 44% FDN
72|Gramínea-leguminosa, mais leguminosa, feno de meia maturidade, 44-50% FDN|Gramínea-leguminosa, más leguminosa, heno de madurez media, 44-50% FDN
73|Gramínea-leguminosa, mais leguminosa, feno maduro, 50% FDN|Gramínea-leguminosa, más leguminosa, heno maduro, 50% FDN
74|Gramínea-leguminosa, mais leguminosa, silagem imatura, 44% FDN|Gramínea-leguminosa, más leguminosa, ensilaje inmaduro, 44% FDN
75|Gramínea-leguminosa, mais leguminosa, silagem de meia maturidade, 44-50% FDN|Gramínea-leguminosa, más leguminosa, ensilaje de madurez media, 44-50% FDN
76|Gramínea-leguminosa, mais leguminosa, silagem madura, 50% FDN|Gramínea-leguminosa, más leguminosa, ensilaje maduro, 50% FDN
77|Leguminosas forrageiras, pasto em manejo intensivo|Leguminosas forrajeras, pastura con manejo intensivo
78|Leguminosas forrageiras, feno, todas as amostras|Leguminosas forrajeras, heno, todas las muestras
79|Leguminosas forrageiras, feno imaturo, 40% FDN|Leguminosas forrajeras, heno inmaduro, 40% FDN
80|Leguminosas forrageiras, feno de meia maturidade, 40-46% FDN|Leguminosas forrajeras, heno de madurez media, 40-46% FDN
81|Leguminosas forrageiras, feno maduro, 46% FDN|Leguminosas forrajeras, heno maduro, 46% FDN
82|Leguminosas forrageiras, silagem, todas as amostras|Leguminosas forrajeras, ensilaje, todas las muestras
83|Leguminosas forrageiras, silagem imatura, 40% FDN|Leguminosas forrajeras, ensilaje inmaduro, 40% FDN
84|Leguminosas forrageiras, silagem de meia maturidade, 40-46% FDN|Leguminosas forrajeras, ensilaje de madurez media, 40-46% FDN
85|Leguminosas forrageiras, silagem madura, 46% FDN|Leguminosas forrajeras, ensilaje maduro, 46% FDN
86|Farelo de linhaça, solvente|Harina de linaza, solvente
89|Melaço de beterraba|Melaza de remolacha
90|Melaço de cana|Melaza de caña
91|Aveia, grão laminado|Avena, grano rolado
92|Feno de aveia, espigada|Heno de avena, espigada
93|Silagem de aveia, espigada|Ensilaje de avena, espigada
94|Farelo de amendoim, solvente|Harina de maní, solvente
95|Resíduo de batata, farelo|Subproducto de papa, harina
96|Farelo de arroz|Salvado de arroz
97|Silagem de azevém anual, vegetativo|Ensilaje de raigrás anual, vegetativo
98|Farelo de cártamo, solvente|Harina de cártamo, solvente
99|Sorgo granífero, grão seco laminado|Sorgo granífero, grano seco rolado
100|Sorgo granífero, grão floculado a vapor|Sorgo granífero, grano en hojuelas al vapor
101|Silagem de sorgo granífero|Ensilaje de sorgo granífero
102|Feno de sorgo-sudão|Heno de sorgo-sudán
103|Silagem de sorgo-sudão|Ensilaje de sorgo-sudán
104|Casca de soja|Cascarilla de soya
105|Farelo de soja, expeller, 45% PB|Harina de soya, expeller, 45% PB
106|Farelo de soja, tratado por calor (escurecimento não enzimático)|Harina de soya, tratada con calor (pardeamiento no enzimático)
107|Farelo de soja, solvente, 44% PB|Harina de soya, solvente, 44% PB
108|Farelo de soja, solvente, 48% PB|Harina de soya, solvente, 48% PB
109|Soja, grão inteiro|Soya, grano entero
110|Soja, grão inteiro tostado|Soya, grano entero tostado
111|Silagem de soja, início da maturidade|Ensilaje de soya, madurez temprana
112|Farelo de girassol, solvente|Harina de girasol, solvente
113|Girassol, semente inteira|Girasol, semilla entera
114|Bagaço de tomate|Bagazo de tomate
115|Silagem de triticale, espigado|Ensilaje de triticale, espigado
116|Farelo de trigo|Salvado de trigo
117|Trigo, grão laminado|Trigo, grano rolado
118|Feno de trigo, espigado|Heno de trigo, espigado
119|Farelinho de trigo (middlings)|Afrechillo de trigo (middlings)
120|Silagem de trigo, início do espigamento|Ensilaje de trigo, inicio de espigado
121|Palha de trigo|Paja de trigo
122|Soro de leite, úmido|Suero de leche, húmedo`);
// index | Spanish | English
const BR = table(`
126|Alfalfa, floración|Alfalfa, bloom
127|Avena|Oats
128|Caña de azúcar picada|Sugarcane, chopped
129|Pasto andropogon|Gamba grass (Andropogon)
130|Pasto bahía (Paspalum)|Bahiagrass (Paspalum)
131|Pasto bermuda (Cynodon)|Bermudagrass (Cynodon)
132|Pasto braquiaria|Brachiaria grass
133|Pasto guinea (colonião)|Guinea grass (colonião)
134|Pasto elefante (promedio)|Elephant grass (average)
135|Pasto gordura|Molasses grass
136|Pasto jaragua|Jaragua grass
137|Pasto pangola (Digitaria)|Pangola grass (Digitaria)
138|Pastura (época de lluvias)|Pasture (rainy season)
139|Pastura (época seca)|Pasture (dry season)
140|Ensilaje de girasol|Sunflower silage
141|Ensilaje de maíz maduro|Corn silage, mature
142|Ensilaje de sorgo|Sorghum silage
144|Salvado de arroz (Brasil)|Rice bran (Brazil)
145|Salvado de arroz desgrasado|Rice bran, defatted
146|Yuca, raspa seca|Cassava, dried chips
147|Melaza|Molasses
148|Maíz (grano)|Corn (grain)
149|Maíz, mazorca con hojas molida (MDPS)|Ground ear corn with husks (MDPS)
150|Aceite|Oil
151|Pulpa de cítricos|Citrus pulp
152|Sorgo (grano)|Sorghum (grain)
153|Salvado de trigo (Brasil)|Wheat bran (Brazil)
154|Trigo, grano|Wheat, grain
156|Semilla de algodón|Cottonseed
157|Harina de algodón (30% PB)|Cottonseed meal (30% CP)
158|Harina de algodón (44% PB)|Cottonseed meal (44% CP)
159|Harina de maní|Peanut meal
160|Harina de babasú|Babassu meal
161|Harina de canola|Canola meal
162|Harina de coco|Coconut meal
163|Frijol|Beans
164|Harina de girasol, 34%|Sunflower meal, 34%
165|Harina de girasol, 45%|Sunflower meal, 45%
166|Harina de gandul|Pigeon pea meal
167|Harina de ouricuri|Ouricuri palm meal
169|Refinazil (gluten feed de maíz)|Refinazil (corn gluten feed)
170|Harina de soya (44%)|Soybean meal (44%)
171|Soya (grano)|Soybeans (whole)
172|Urea|Urea
174|Caliza (Ca)|Limestone (Ca)
175|Fosfato bicálcico (P)|Dicalcium phosphate (P)
176|Sulfato de magnesio|Magnesium sulfate
177|Sal (Na)|Salt (Na)
178|Bicarbonato de potasio|Potassium bicarbonate
179|Flor de azufre|Flowers of sulfur
180|Sulfato de cobre|Copper sulfate
181|Sulfato de zinc|Zinc sulfate
182|Sulfato de hierro|Iron sulfate
183|Sulfato de manganeso|Manganese sulfate
184|Yodato de potasio (I)|Potassium iodate (I)
185|Sulfato de cobalto|Cobalt sulfate
186|Selenito de sodio (Se)|Sodium selenite (Se)
187|Vitamina A comercial|Vitamin A, commercial
188|Vitamina D comercial|Vitamin D, commercial
189|Vitamina E comercial|Vitamin E, commercial
191|Cloruro de calcio (CaCl2)|Calcium chloride (CaCl2)
192|Bicarbonato de sodio (NaHCO3)|Sodium bicarbonate (NaHCO3)
193|Cloruro de potasio (KCl)|Potassium chloride (KCl)`);
export const feedName = (index, lang) => (lang === 'en' ? BR[index]?.[1] : lang === 'es' ? NRC[index]?.[1] ?? BR[index]?.[0] : NRC[index]?.[0]);
// Protein and fat of animal origin, which Brazil forbids in ruminant feed (milk products are allowed): blood, tallow, feather, fish and meat meals.
export const BANNED = new Set([15, 16, 42, 43, 44, 46, 47, 48, 49, 87, 88, 168]);
