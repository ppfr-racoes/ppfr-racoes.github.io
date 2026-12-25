// Fish feed names by library index (Ingredientes row 38 + index). The workbook joins three lists: 2..16 and 97..101 (the author's own),
// 17..96 (NRC, in English) and 102..140 (Tabelas Brasileiras para a Nutrição de Tilápias, 2010).
// Where lists repeat a feed, the name says which one it comes from.

// Not offered: 67, a heading (dextrin, whose values are in 68 and 69).
export const LEFT_OUT = new Set([67]);
// Minerals, amino acids, binders and premixes: no energy is expected of them (see gaps in species.js).
export const ADDITIVES = new Set([8, 9, 10, 11, 12, 13, 14, 15, 98, 99, 100, 101, 141]);

// index | Portuguese | English | Spanish
const NAMES = Object.fromEntries(`
2|Glúten de milho 60%|Corn gluten meal, 60%|Gluten de maíz 60%
3|Milho|Corn|Maíz
4|Farelo de soja 45%|Soybean meal, 45%|Harina de soja 45%
5|Farelo de algodão 41%|Cottonseed meal, 41%|Harina de algodón 41%
6|Farinha de peixe 60%|Fish meal, 60%|Harina de pescado 60%
7|Óleo de soja|Soybean oil|Aceite de soja
8|Calcário calcítico|Limestone|Carbonato de calcio (caliza)
9|Fosfato bicálcico|Dicalcium phosphate|Fosfato dicálcico
10|Cloreto de sódio (sal comum)|Sodium chloride (salt)|Cloruro de sodio (sal común)
11|Aglutinante (alginato)|Binder (alginate)|Aglutinante (alginato)
12|BHT (antioxidante)|BHT (antioxidant)|BHT (antioxidante)
13|L-Lisina HCl|L-Lysine HCl|L-Lisina HCl
14|DL-Metionina|DL-Methionine|DL-Metionina
15|Premix vitamínico e mineral|Vitamin and mineral premix|Premezcla vitamínica y mineral
16|Bagaço de cana cru|Sugarcane bagasse, raw|Bagazo de caña crudo
17|Alfafa desidratada, farinha, 17% de proteína|Alfalfa meal, dehydrated, 17% protein|Alfalfa deshidratada, harina, 17% de proteína
18|Farinha de sangue, spray-dried (NRC)|Blood meal, spray-dried (NRC)|Harina de sangre, secada por aspersión (NRC)
19|Resíduo de cervejaria, seco|Brewers grains, dried|Bagazo de cervecería, seco
20|Caseína, desidratada|Casein, dehydrated|Caseína, deshidratada
21|Farelo de canola, pré-prensagem e solvente (NRC)|Canola meal, prepress solvent extracted (NRC)|Harina de canola, preprensado y solvente (NRC)
22|Milho, grãos secos de destilaria com solúveis (DDGS)|Corn distillers grains with solubles, dried (DDGS)|Maíz, granos secos de destilería con solubles (DDGS)
23|Milho, grão (NRC)|Corn, grain (NRC)|Maíz, grano (NRC)
24|Milho, solúveis de destilaria, secos|Corn distillers solubles, dried|Maíz, solubles de destilería, secos
25|Glúten de milho 60% (NRC)|Corn gluten meal, 60% (NRC)|Gluten de maíz 60% (NRC)
26|Farelo de algodão, extração por solvente (NRC)|Cottonseed meal, solvent extracted (NRC)|Harina de algodón, extracción por solvente (NRC)
27|Farinha de caranguejo, resíduo do processamento|Crab meal, process residue|Harina de cangrejo, residuo del procesamiento
28|Milho extrusado|Corn, extrusion cooked|Maíz extruido
29|Solúveis de peixe, condensados|Fish solubles, condensed|Solubles de pescado, condensados
30|Farinha de peixe, anchova, extração mecânica|Fish meal, anchovy, mechanically extracted|Harina de pescado, anchoveta, extracción mecánica
31|Farinha de peixe, arenque, extração mecânica|Fish meal, herring, mechanically extracted|Harina de pescado, arenque, extracción mecánica
32|Solúveis de peixe, desidratados|Fish solubles, dehydrated|Solubles de pescado, deshidratados
33|Farinha de peixe, resíduo de bagre, extração mecânica|Fish meal, catfish by-product, mechanically extracted|Harina de pescado, residuo de bagre, extracción mecánica
34|Farinha de peixe, menhaden, extração mecânica|Fish meal, menhaden, mechanically extracted|Harina de pescado, menhaden, extracción mecánica
35|Farinha de peixe, atum, extração mecânica|Fish meal, tuna, mechanically extracted|Harina de pescado, atún, extracción mecánica
36|Farinha de peixe branco, extração mecânica|Fish meal, white fish, mechanically extracted|Harina de pescado blanco, extracción mecánica
37|Gelatina (NRC, sem valor de energia)|Gelatin (NRC, no energy value)|Gelatina (NRC, sin valor de energía)
38|Farinha de carne|Meat meal|Harina de carne
39|Farinha de carne e ossos (NRC)|Meat and bone meal (NRC)|Harina de carne y hueso (NRC)
40|Melaço de cana|Sugarcane molasses|Melaza de caña
41|Melaço de cana, desidratado|Sugarcane molasses, dehydrated|Melaza de caña, deshidratada
42|Farelo de amendoim, extração por solvente|Peanut meal, solvent extracted|Harina de maní, extracción por solvente
43|Farinha de subprodutos de aves|Poultry by-product meal|Harina de subproductos de aves
44|Farinha de penas de aves (NRC)|Poultry feather meal (NRC)|Harina de plumas de aves (NRC)
45|Farelo de arroz com gérmen, extração por solvente|Rice bran with germ, solvent extracted|Salvado de arroz con germen, extracción por solvente
46|Arroz, farinha de polimento|Rice polishings|Arroz, harina de pulido
47|Farelo de cártamo, extração por solvente|Safflower meal, solvent extracted|Harina de cártamo, extracción por solvente
48|Farelo de arroz com farinha de polimento|Rice bran with polishings|Salvado de arroz con harina de pulido
49|Sorgo, grão (NRC)|Sorghum, grain (milo) (NRC)|Sorgo, grano (NRC)
50|Farinha de camarão, resíduo do processamento|Shrimp meal, process residue|Harina de camarón, residuo del procesamiento
51|Farelo de soja sem casca, extração por solvente|Soybean meal without hulls, solvent extracted|Harina de soja sin cáscara, extracción por solvente
52|Soja integral, cozida a vapor|Soybeans, full fat, steam cooked|Soja integral, cocida al vapor
53|Farelo de soja, extração por solvente (NRC)|Soybean meal, solvent extracted (NRC)|Harina de soja, extracción por solvente (NRC)
54|Farelo de girassol, extração por solvente|Sunflower meal, solvent extracted|Harina de girasol, extracción por solvente
55|Trigo, grão (NRC)|Wheat, grain (NRC)|Trigo, grano (NRC)
56|Farelo de trigo (NRC)|Wheat bran (NRC)|Salvado de trigo (NRC)
57|Trigo, farelinho|Wheat middlings|Trigo, acemite
58|Levedura de cervejaria, desidratada|Brewers yeast, dehydrated|Levadura de cerveza, deshidratada
59|Farinha de trigo|Wheat flour|Harina de trigo
60|Levedura torula, desidratada|Torula yeast, dehydrated|Levadura torula, deshidratada
61|Caseína|Casein|Caseína
62|Celulose em pó|Cellulose, powdered|Celulosa en polvo
63|Amido de milho|Corn starch|Almidón de maíz
65|Amido de milho cozido, 20% da dieta|Corn starch, cooked, 20% of diet|Almidón de maíz cocido, 20% de la dieta
66|Amido de milho cozido, 40% da dieta|Corn starch, cooked, 40% of diet|Almidón de maíz cocido, 40% de la dieta
68|Dextrina, 30% da dieta|Dextrin, 30% of diet|Dextrina, 30% de la dieta
69|Dextrina, 60% da dieta|Dextrin, 60% of diet|Dextrina, 60% de la dieta
70|Gelatina|Gelatin|Gelatina
73|Sebo bovino|Beef tallow|Sebo bovino
74|Gordura suína (banha)|Pork fat (lard)|Grasa de cerdo (manteca)
75|Gordura de aves|Poultry fat|Grasa de aves
76|Óleo de peixe (sem perfil de ácidos graxos)|Fish oil (no fatty acid profile)|Aceite de pescado (sin perfil de ácidos grasos)
77|Óleo de peixe, anchova|Fish oil, anchovy|Aceite de pescado, anchoveta
78|Óleo de fígado de bacalhau|Cod liver oil|Aceite de hígado de bacalao
79|Óleo de peixe, capelim|Fish oil, capelin|Aceite de pescado, capelán
80|Óleo de peixe, bagre-do-canal de cultivo|Fish oil, channel catfish, cultured|Aceite de pescado, bagre de canal de cultivo
81|Óleo de peixe, arenque do Atlântico|Fish oil, Atlantic herring|Aceite de pescado, arenque del Atlántico
82|Óleo de peixe, arenque do Pacífico|Fish oil, Pacific herring|Aceite de pescado, arenque del Pacífico
83|Óleo de peixe, menhaden|Fish oil, menhaden|Aceite de pescado, menhaden
84|Óleo de peixe, redfish|Fish oil, redfish|Aceite de pescado, gallineta
85|Óleo de peixe, salmão capturado no mar|Fish oil, salmon, sea caught|Aceite de pescado, salmón capturado en el mar
87|Óleo de canola|Canola oil|Aceite de canola
88|Óleo de coco|Coconut oil|Aceite de coco
89|Óleo de milho|Corn oil|Aceite de maíz
90|Óleo de algodão|Cottonseed oil|Aceite de algodón
91|Óleo de linhaça|Linseed oil|Aceite de linaza
92|Óleo de palma|Palm oil|Aceite de palma
93|Óleo de amendoim|Peanut oil|Aceite de maní
94|Óleo de cártamo|Safflower oil|Aceite de cártamo
95|Óleo de soja (NRC)|Soybean oil (NRC)|Aceite de soja (NRC)
96|Óleo de girassol|Sunflower oil|Aceite de girasol
97|Bagaço de cana hidrolisado|Sugarcane bagasse, hydrolyzed|Bagazo de caña hidrolizado
98|Cloreto de colina 70%|Choline chloride, 70%|Cloruro de colina 70%
99|Premix mineral|Mineral premix|Premezcla mineral
100|Premix vitamínico|Vitamin premix|Premezcla vitamínica
101|Inerte|Inert filler|Inerte
102|Farelo de algaroba|Mesquite pod meal|Harina de algarrobo
103|Farelo de algodão 45% (Tabelas Brasileiras)|Cottonseed meal, 45% (Brazilian Tables)|Harina de algodón 45% (Tablas Brasileñas)
104|Farelo de algodão 30% (Tabelas Brasileiras)|Cottonseed meal, 30% (Brazilian Tables)|Harina de algodón 30% (Tablas Brasileñas)
105|Farelo de algodão 34% (Tabelas Brasileiras)|Cottonseed meal, 34% (Brazilian Tables)|Harina de algodón 34% (Tablas Brasileñas)
106|Farelo de algodão 40% (Tabelas Brasileiras)|Cottonseed meal, 40% (Brazilian Tables)|Harina de algodón 40% (Tablas Brasileñas)
107|Amido|Starch|Almidón
108|Farelo de arroz|Rice bran|Salvado de arroz
109|Arroz, quirera|Broken rice|Arroz partido
110|Aveia, grão|Oats, grain|Avena, grano
111|Farelo de canola (Tabelas Brasileiras)|Canola meal (Brazilian Tables)|Harina de canola (Tablas Brasileñas)
112|Farinha de carne e ossos (Tabelas Brasileiras)|Meat and bone meal (Brazilian Tables)|Harina de carne y hueso (Tablas Brasileñas)
113|Farelo de coco|Coconut meal|Harina de coco
114|Soro de leite desidratado|Dried whey|Suero de leche deshidratado
115|Levedura autolisada|Yeast, autolyzed|Levadura autolizada
116|Levedura íntegra|Yeast, whole cell|Levadura íntegra
117|Levedura, parede celular|Yeast cell wall|Levadura, pared celular
118|Mandioca, raspa|Cassava root meal|Yuca, raíz seca
119|Milho, fubá|Corn meal (fubá)|Maíz, harina fina
120|Milho, gérmen|Corn germ|Maíz, germen
121|Glúten de milho 21% (Tabelas Brasileiras)|Corn gluten feed, 21% (Brazilian Tables)|Gluten de maíz 21% (Tablas Brasileñas)
122|Glúten de milho 60% (Tabelas Brasileiras)|Corn gluten meal, 60% (Brazilian Tables)|Gluten de maíz 60% (Tablas Brasileñas)
123|Milho, grão (Tabelas Brasileiras)|Corn, grain (Brazilian Tables)|Maíz, grano (Tablas Brasileñas)
124|Farelo de nabo|Turnip meal|Harina de nabo
125|Farinha de peixe (Tabelas Brasileiras)|Fish meal (Brazilian Tables)|Harina de pescado (Tablas Brasileñas)
126|Farinha de penas (Tabelas Brasileiras)|Feather meal (Brazilian Tables)|Harina de plumas (Tablas Brasileñas)
127|Farinha de sangue (Tabelas Brasileiras)|Blood meal (Brazilian Tables)|Harina de sangre (Tablas Brasileñas)
128|Farinha de sangue, spray-dried (Tabelas Brasileiras)|Blood meal, spray-dried (Brazilian Tables)|Harina de sangre, secada por aspersión (Tablas Brasileñas)
129|Farelo de soja 45% (Tabelas Brasileiras)|Soybean meal, 45% (Brazilian Tables)|Harina de soja 45% (Tablas Brasileñas)
130|Farelo de soja 48% (Tabelas Brasileiras)|Soybean meal, 48% (Brazilian Tables)|Harina de soja 48% (Tablas Brasileñas)
131|Soja integral|Soybeans, full fat|Soja integral
132|Soja, isolado proteico|Soy protein isolate|Soja, aislado proteico
133|Óleo de soja (Tabelas Brasileiras)|Soybean oil (Brazilian Tables)|Aceite de soja (Tablas Brasileñas)
134|Soja semi-integral|Soybeans, partially defatted|Soja semiintegral
135|Sorgo, alto tanino|Sorghum, high tannin|Sorgo, alto tanino
136|Sorgo, baixo tanino|Sorghum, low tannin|Sorgo, bajo tanino
137|Farelo de trigo (Tabelas Brasileiras)|Wheat bran (Brazilian Tables)|Salvado de trigo (Tablas Brasileñas)
138|Trigo, grão (Tabelas Brasileiras)|Wheat, grain (Brazilian Tables)|Trigo, grano (Tablas Brasileñas)
139|Triticale, grão|Triticale, grain|Triticale, grano
140|Farinha de vísceras|Viscera meal|Harina de vísceras
141|Suplemento mineral e vitamínico para tilápia|Mineral and vitamin supplement for tilapia|Suplemento mineral y vitamínico para tilapia
142|Biomassa|Biomass|Biomasa
`.trim().split('\n').map((l) => { const [i, pt, en, es] = l.split('|'); return [i, { pt, en, es }]; }));
export const feedName = (index, lang) => NAMES[index]?.[lang];

// Nutrients of Formular rows 8..79, in the workbook's order (it has them in English, with the unit in the name).
const FATTY = ['14:0', '16:0', '16:1', '18:0', '18:1', '18:2 n-6', '18:3 n-3', '18:4 n-3', '20:1', '20:4 n-6', '20:5 n-3 (EPA)', '22:1', '22:5 n-3', '22:6 n-3 (DHA)'];
export const NUTRIENTS = {
  pt: ['Matéria seca', 'Energia digestível, tilápia', 'Energia digestível, truta', 'Energia digestível, bagre-do-canal', 'Energia digestível, salmão', 'Energia digestível, carpa', 'Proteína bruta', 'Proteína digestível', 'Gordura', 'Fibra bruta', 'Cinzas',
    'Arginina', 'Histidina', 'Isoleucina', 'Leucina', 'Lisina', 'Metionina', 'Metionina + cistina', 'Cistina', 'Fenilalanina', 'Tirosina', 'Fenilalanina + tirosina', 'Treonina', 'Triptofano', 'Valina',
    'Cálcio', 'Fósforo', 'Potássio', 'Cloro', 'Magnésio', 'Sódio', 'Enxofre', 'Cobre', 'Ferro', 'Manganês', 'Selênio', 'Zinco', 'Iodo',
    'Biotina', 'Colina', 'Ácido fólico', 'Niacina', 'Ácido pantotênico', 'Vitamina B6 (piridoxina)', 'Vitamina B2 (riboflavina)', 'Vitamina B1 (tiamina)', 'Vitamina B12', 'Vitamina A', 'Vitamina D', 'Vitamina E', 'Vitamina K', 'Mioinositol', 'Vitamina C',
    ...FATTY.map((x) => `Ácido graxo ${x}`), 'Ácidos graxos n-6, total', 'Ácidos graxos n-3, total', 'Ácidos graxos, relação n-3:n-6', 'Proteína de peixe', 'Cobalto'],
  en: ['Dry matter', 'Digestible energy, tilapia', 'Digestible energy, trout', 'Digestible energy, channel catfish', 'Digestible energy, salmon', 'Digestible energy, carp', 'Crude protein', 'Digestible protein', 'Fat', 'Crude fiber', 'Ash',
    'Arginine', 'Histidine', 'Isoleucine', 'Leucine', 'Lysine', 'Methionine', 'Methionine + cystine', 'Cystine', 'Phenylalanine', 'Tyrosine', 'Phenylalanine + tyrosine', 'Threonine', 'Tryptophan', 'Valine',
    'Calcium', 'Phosphorus', 'Potassium', 'Chlorine', 'Magnesium', 'Sodium', 'Sulfur', 'Copper', 'Iron', 'Manganese', 'Selenium', 'Zinc', 'Iodine',
    'Biotin', 'Choline', 'Folic acid', 'Niacin', 'Pantothenic acid', 'Vitamin B6 (pyridoxine)', 'Vitamin B2 (riboflavin)', 'Vitamin B1 (thiamin)', 'Vitamin B12', 'Vitamin A', 'Vitamin D', 'Vitamin E', 'Vitamin K', 'Myo-inositol', 'Vitamin C',
    ...FATTY.map((x) => `Fatty acid ${x}`), 'n-6 fatty acids, total', 'n-3 fatty acids, total', 'Fatty acids, n-3:n-6 ratio', 'Fish protein', 'Cobalt'],
  es: ['Materia seca', 'Energía digestible, tilapia', 'Energía digestible, trucha', 'Energía digestible, bagre de canal', 'Energía digestible, salmón', 'Energía digestible, carpa', 'Proteína bruta', 'Proteína digestible', 'Grasa', 'Fibra bruta', 'Cenizas',
    'Arginina', 'Histidina', 'Isoleucina', 'Leucina', 'Lisina', 'Metionina', 'Metionina + cistina', 'Cistina', 'Fenilalanina', 'Tirosina', 'Fenilalanina + tirosina', 'Treonina', 'Triptófano', 'Valina',
    'Calcio', 'Fósforo', 'Potasio', 'Cloro', 'Magnesio', 'Sodio', 'Azufre', 'Cobre', 'Hierro', 'Manganeso', 'Selenio', 'Zinc', 'Yodo',
    'Biotina', 'Colina', 'Ácido fólico', 'Niacina', 'Ácido pantoténico', 'Vitamina B6 (piridoxina)', 'Vitamina B2 (riboflavina)', 'Vitamina B1 (tiamina)', 'Vitamina B12', 'Vitamina A', 'Vitamina D', 'Vitamina E', 'Vitamina K', 'Mioinositol', 'Vitamina C',
    ...FATTY.map((x) => `Ácido graso ${x}`), 'Ácidos grasos n-6, total', 'Ácidos grasos n-3, total', 'Ácidos grasos, relación n-3:n-6', 'Proteína de pescado', 'Cobalto'],
};
