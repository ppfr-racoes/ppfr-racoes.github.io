// Rabbit feed names by library index (Ingredientes row 51 + index): 2..160 from the Tabelas Brasileiras (Rostagno et al., 2005) and the
// author's own premixes, 163..186 roughages and by-products.

// Not offered. The workbook has "?" as the digestible energy of 58 feeds, which spoils its own sums; and four rows hold values that cannot be right:
// 155 and 156, lysine HCl and
// lysine sulfate given as 99.8% and 99.6% lysine (index 136 has the right one); 178, cassava tops with 13,377 kcal/kg; 135, copper sulfate with no copper.
export const LEFT_OUT = new Set([155, 156, 178, 135]);

// index | Portuguese | English | Spanish
const NAMES = Object.fromEntries(`
2|Inerte|Inert filler|Inerte
4|Farinha de algaroba|Mesquite pod meal|Harina de algarrobo
5|Farelo de algodão 30%|Cottonseed meal, 30%|Harina de algodón 30%
6|Farelo de algodão 39%|Cottonseed meal, 39%|Harina de algodón 39%
10|Farelo de arroz|Rice bran|Salvado de arroz
11|Farelo de arroz desengordurado|Rice bran, defatted|Salvado de arroz desgrasado
16|Melaço de cana em pó|Sugarcane molasses, powdered|Melaza de caña en polvo
17|Farelo de canola|Canola meal|Harina de canola
26|Polpa cítrica|Citrus pulp|Pulpa de cítricos
27|Farelo de coco|Coconut meal|Harina de coco
40|Mandioca integral, raspa|Cassava root meal, whole|Yuca integral, raíz seca
42|Milheto|Pearl millet|Mijo perla
43|Milho|Corn|Maíz
53|Óleo de soja|Soybean oil|Aceite de soja
63|Casca de soja|Soybean hulls|Cascarilla de soja
65|Farelo de soja 45%|Soybean meal, 45%|Harina de soja 45%
66|Farelo de soja 48%|Soybean meal, 48%|Harina de soja 48%
70|Sorgo, alto tanino|Sorghum, high tannin|Sorgo, alto tanino
71|Sorgo, baixo tanino|Sorghum, low tannin|Sorgo, bajo tanino
73|Farelo de trigo|Wheat bran|Salvado de trigo
77|Triguilho|Wheat screenings|Triguillo
78|Triticale|Triticale|Triticale
82|Ácido fosfórico|Phosphoric acid|Ácido fosfórico
83|Farinha de ossos autoclavada|Bone meal, steamed|Harina de huesos autoclavada
84|Farinha de ossos calcinada|Bone meal, calcined|Harina de huesos calcinada
85|Fosfato bicálcico|Dicalcium phosphate|Fosfato dicálcico
86|Fosfato monobicálcico|Monodicalcium phosphate|Fosfato monodicálcico
87|Fosfato monocálcico|Monocalcium phosphate|Fosfato monocálcico
88|Fosfato monoamônio|Monoammonium phosphate|Fosfato monoamónico
89|Fosfato diamônio|Diammonium phosphate|Fosfato diamónico
90|Fosfato tricálcico|Tricalcium phosphate|Fosfato tricálcico
92|Fosfato de rocha, Araxá|Rock phosphate, Araxá|Roca fosfórica, Araxá
93|Fosfato de rocha, Catalão|Rock phosphate, Catalão|Roca fosfórica, Catalão
94|Fosfato de rocha, Jacupiranga|Rock phosphate, Jacupiranga|Roca fosfórica, Jacupiranga
95|Fosfato de rocha, Patos de Minas|Rock phosphate, Patos de Minas|Roca fosfórica, Patos de Minas
96|Fosfato de rocha, Tapira|Rock phosphate, Tapira|Roca fosfórica, Tapira
97|Fosfato semidesfluorizado|Phosphate, partially defluorinated|Fosfato semidesfluorado
98|Superfosfato simples|Single superphosphate|Superfosfato simple
99|Superfosfato triplo|Triple superphosphate|Superfosfato triple
100|Calcário calcítico|Limestone|Carbonato de calcio (caliza)
101|Calcário dolomítico|Dolomitic limestone|Caliza dolomítica
102|Farinha de ostras|Oyster shell meal|Harina de ostras
103|Sal comum|Salt|Sal común
104|Bicarbonato de sódio|Sodium bicarbonate|Bicarbonato de sodio
105|Carbonato de cobalto, 45% Co|Cobalt carbonate, 45% Co|Carbonato de cobalto, 45% Co
106|Sulfato de cobalto monoidratado, 33% Co|Cobalt sulfate monohydrate, 33% Co|Sulfato de cobalto monohidratado, 33% Co
107|Sulfato de cobalto heptaidratado, 21% Co|Cobalt sulfate heptahydrate, 21% Co|Sulfato de cobalto heptahidratado, 21% Co
108|Carbonato de cobre, 53% Cu|Copper carbonate, 53% Cu|Carbonato de cobre, 53% Cu
109|Óxido de cobre, 75% Cu|Copper oxide, 75% Cu|Óxido de cobre, 75% Cu
110|Sulfato de cobre monoidratado, 34,5% Cu|Copper sulfate monohydrate, 34.5% Cu|Sulfato de cobre monohidratado, 34,5% Cu
111|Sulfato de cobre pentaidratado, 25% Cu|Copper sulfate pentahydrate, 25% Cu|Sulfato de cobre pentahidratado, 25% Cu
112|Carbonato de ferro, 43% Fe|Iron carbonate, 43% Fe|Carbonato de hierro, 43% Fe
113|Sulfato ferroso monoidratado, 30% Fe|Ferrous sulfate monohydrate, 30% Fe|Sulfato ferroso monohidratado, 30% Fe
114|Sulfato ferroso heptaidratado, 20% Fe|Ferrous sulfate heptahydrate, 20% Fe|Sulfato ferroso heptahidratado, 20% Fe
115|Iodato de cálcio|Calcium iodate|Yodato de calcio
116|Iodeto de cobre|Copper iodide|Yoduro de cobre
117|Iodato de potássio|Potassium iodate|Yodato de potasio
118|Iodeto de potássio|Potassium iodide|Yoduro de potasio
119|Carbonato de manganês, 47% Mn|Manganese carbonate, 47% Mn|Carbonato de manganeso, 47% Mn
120|Óxido de manganês, 52% Mn|Manganese oxide, 52% Mn|Óxido de manganeso, 52% Mn
121|Óxido de manganês, 57% Mn|Manganese oxide, 57% Mn|Óxido de manganeso, 57% Mn
122|Óxido de manganês, 62% Mn|Manganese oxide, 62% Mn|Óxido de manganeso, 62% Mn
123|Sulfato de manganês monoidratado, 31% Mn|Manganese sulfate monohydrate, 31% Mn|Sulfato de manganeso monohidratado, 31% Mn
124|Sulfato de manganês pentaidratado, 22,7% Mn|Manganese sulfate pentahydrate, 22.7% Mn|Sulfato de manganeso pentahidratado, 22,7% Mn
125|Selenato de sódio, 42% Se|Sodium selenate, 42% Se|Selenato de sodio, 42% Se
126|Selenito de sódio, 45% Se|Sodium selenite, 45% Se|Selenito de sodio, 45% Se
127|Carbonato de zinco, 52% Zn|Zinc carbonate, 52% Zn|Carbonato de zinc, 52% Zn
128|Óxido de zinco, 73% Zn|Zinc oxide, 73% Zn|Óxido de zinc, 73% Zn
129|Sulfato de zinco monoidratado, 35% Zn|Zinc sulfate monohydrate, 35% Zn|Sulfato de zinc monohidratado, 35% Zn
130|Sulfato de zinco heptaidratado, 22% Zn|Zinc sulfate heptahydrate, 22% Zn|Sulfato de zinc heptahidratado, 22% Zn
132|Agente anticoccidiano|Anticoccidial agent|Agente anticoccidiano
133|Antibiótico|Antibiotic|Antibiótico
134|Cloreto de colina 70%|Choline chloride, 70%|Cloruro de colina 70%
136|L-Lisina HCl|L-Lysine HCl|L-Lisina HCl
137|Metionina MHA|Methionine hydroxy analogue (MHA)|Metionina MHA
138|Premix mineral|Mineral premix|Premezcla mineral
139|Premix vitamínico|Vitamin premix|Premezcla vitamínica
140|Farinha de ostras (com manganês e sódio)|Oyster shell meal (with manganese and sodium)|Harina de ostras (con manganeso y sodio)
141|Bicarbonato de sódio, puro|Sodium bicarbonate, pure|Bicarbonato de sodio, puro
142|Cloreto de potássio|Potassium chloride|Cloruro de potasio
143|Bicarbonato de potássio|Potassium bicarbonate|Bicarbonato de potasio
144|Cloreto de cálcio|Calcium chloride|Cloruro de calcio
145|Cloreto de sódio, puro|Sodium chloride, pure|Cloruro de sodio, puro
146|DL-Metionina 98%|DL-Methionine, 98%|DL-Metionina 98%
147|L-Triptofano 98,5%|L-Tryptophan, 98.5%|L-Triptófano 98,5%
150|L-Arginina|L-Arginine|L-Arginina
151|L-Fenilalanina|L-Phenylalanine|L-Fenilalanina
152|L-Histidina|L-Histidine|L-Histidina
153|L-Isoleucina|L-Isoleucine|L-Isoleucina
154|L-Leucina|L-Leucine|L-Leucina
157|DL-Metionina 99,2%|DL-Methionine, 99.2%|DL-Metionina 99,2%
158|L-Treonina|L-Threonine|L-Treonina
159|L-Triptofano 99,3%|L-Tryptophan, 99.3%|L-Triptófano 99,3%
160|L-Valina|L-Valine|L-Valina
163|Premix mineral, crescimento|Mineral premix, growth|Premezcla mineral, crecimiento
164|Premix mineral, manutenção|Mineral premix, maintenance|Premezcla mineral, mantenimiento
165|Premix mineral, gestação|Mineral premix, gestation|Premezcla mineral, gestación
166|Premix mineral, lactação|Mineral premix, lactation|Premezcla mineral, lactancia
168|Feno de alfafa|Alfalfa hay|Heno de alfalfa
169|Feno de amoreira|Mulberry hay|Heno de morera
170|Feno de aveia|Oat hay|Heno de avena
171|Feno de coast-cross|Coastcross hay|Heno de coast-cross
172|Palha de feijão|Bean straw|Paja de frijol
173|Feno de guandu|Pigeon pea hay|Heno de guandú
174|Feno da parte aérea da mandioca|Cassava foliage hay|Heno de la parte aérea de la yuca
175|Mandioca, raspa|Cassava root meal|Yuca, raíz seca
176|Mandioca, farinha de varredura|Cassava flour sweepings|Yuca, harina de barrido
177|Casca de mandioca desidratada|Cassava peel, dehydrated|Cáscara de yuca deshidratada
179|Milho desintegrado com palha e sabugo (MDPS)|Ground ear corn with husks (MDPS)|Maíz molido con chala y olote (MDPS)
180|Milho, palha e sabugo|Corn husks and cobs|Maíz, chala y olote
181|Silagem de grãos úmidos de milho|High-moisture corn grain silage|Ensilaje de granos húmedos de maíz
182|Feno de rami|Ramie hay|Heno de ramio
183|Feno de soja perene|Perennial soybean hay|Heno de soja perenne
184|Silagem de sorgo, baixo tanino|Sorghum silage, low tannin|Ensilaje de sorgo, bajo tanino
185|Silagem de sorgo, alto tanino|Sorghum silage, high tannin|Ensilaje de sorgo, alto tanino
186|Feno de Tifton 85|Tifton 85 hay|Heno de Tifton 85
`.trim().split('\n').map((l) => { const [i, pt, en, es] = l.split('|'); return [i, { pt, en, es }]; }));
export const feedName = (index, lang) => NAMES[index]?.[lang];

// Nutrients of Formular rows 8..77, in the workbook's order.
export const NUTRIENTS = {
  pt: ['Energia digestível', 'Proteína bruta', 'Cálcio', 'Fósforo total', 'Potássio', 'Sódio', 'Cloro', 'Ácido linoleico', 'Lisina total', 'Metionina total', 'Metionina + cistina total', 'Triptofano total', 'Treonina total', 'Arginina total', 'Glicina + serina total', 'Valina total', 'Isoleucina total', 'Leucina total', 'Histidina total', 'Fenilalanina total', 'Fenilalanina + tirosina total',
    'Matéria seca', 'Gordura', 'Ácido linolênico', 'Amido', 'Fibra bruta', 'Fibra em detergente neutro (FDN)', 'Fibra em detergente ácido (FDA)', 'Extrativo não nitrogenado', 'Matéria orgânica', 'Matéria mineral', 'Energia bruta',
    'Magnésio', 'Manganês', 'Ferro', 'Cobre', 'Zinco', 'Selênio', 'Cobalto', 'Iodo', 'Balanço eletrolítico (Na + K − Cl)', 'Cloro, em mEq', 'K + Cl, em mEq', 'Sódio, em mEq', 'Relação eletrolítica (K + Cl)/Na',
    'Colina', 'Vitamina A', 'Vitamina D3', 'Vitamina E', 'Vitamina K3', 'Vitamina B1', 'Vitamina B2', 'Ácido nicotínico', 'Ácido pantotênico', 'Vitamina B6', 'Vitamina B12', 'Ácido fólico', 'Biotina',
    'Flúor', 'Cromo', 'Chumbo', 'Níquel', 'Cádmio', 'Vanádio', 'Coccidiostático', 'Promotor de crescimento', 'Antioxidante', 'Probiótico', 'Prebiótico', 'Enzima'],
  en: ['Digestible energy', 'Crude protein', 'Calcium', 'Total phosphorus', 'Potassium', 'Sodium', 'Chlorine', 'Linoleic acid', 'Total lysine', 'Total methionine', 'Total methionine + cystine', 'Total tryptophan', 'Total threonine', 'Total arginine', 'Total glycine + serine', 'Total valine', 'Total isoleucine', 'Total leucine', 'Total histidine', 'Total phenylalanine', 'Total phenylalanine + tyrosine',
    'Dry matter', 'Fat', 'Linolenic acid', 'Starch', 'Crude fiber', 'Neutral detergent fiber (NDF)', 'Acid detergent fiber (ADF)', 'Nitrogen-free extract', 'Organic matter', 'Ash', 'Gross energy',
    'Magnesium', 'Manganese', 'Iron', 'Copper', 'Zinc', 'Selenium', 'Cobalt', 'Iodine', 'Electrolyte balance (Na + K − Cl)', 'Chlorine, in mEq', 'K + Cl, in mEq', 'Sodium, in mEq', 'Electrolyte ratio (K + Cl)/Na',
    'Choline', 'Vitamin A', 'Vitamin D3', 'Vitamin E', 'Vitamin K3', 'Vitamin B1', 'Vitamin B2', 'Nicotinic acid', 'Pantothenic acid', 'Vitamin B6', 'Vitamin B12', 'Folic acid', 'Biotin',
    'Fluorine', 'Chromium', 'Lead', 'Nickel', 'Cadmium', 'Vanadium', 'Coccidiostat', 'Growth promoter', 'Antioxidant', 'Probiotic', 'Prebiotic', 'Enzyme'],
  es: ['Energía digestible', 'Proteína bruta', 'Calcio', 'Fósforo total', 'Potasio', 'Sodio', 'Cloro', 'Ácido linoleico', 'Lisina total', 'Metionina total', 'Metionina + cistina total', 'Triptófano total', 'Treonina total', 'Arginina total', 'Glicina + serina total', 'Valina total', 'Isoleucina total', 'Leucina total', 'Histidina total', 'Fenilalanina total', 'Fenilalanina + tirosina total',
    'Materia seca', 'Grasa', 'Ácido linolénico', 'Almidón', 'Fibra bruta', 'Fibra detergente neutro (FDN)', 'Fibra detergente ácido (FDA)', 'Extracto libre de nitrógeno', 'Materia orgánica', 'Cenizas', 'Energía bruta',
    'Magnesio', 'Manganeso', 'Hierro', 'Cobre', 'Zinc', 'Selenio', 'Cobalto', 'Yodo', 'Balance electrolítico (Na + K − Cl)', 'Cloro, en mEq', 'K + Cl, en mEq', 'Sodio, en mEq', 'Relación electrolítica (K + Cl)/Na',
    'Colina', 'Vitamina A', 'Vitamina D3', 'Vitamina E', 'Vitamina K3', 'Vitamina B1', 'Vitamina B2', 'Ácido nicotínico', 'Ácido pantoténico', 'Vitamina B6', 'Vitamina B12', 'Ácido fólico', 'Biotina',
    'Flúor', 'Cromo', 'Plomo', 'Níquel', 'Cadmio', 'Vanadio', 'Coccidiostático', 'Promotor de crecimiento', 'Antioxidante', 'Probiótico', 'Prebiótico', 'Enzima'],
};
