// Ingredient and nutrient names of PPFR Suplemento Mineral (Ingredientes row 45 + index) and PPFR Suplemento Vitamínico (row 43 + index).
// Not offered, mineral: hay (23) and three sources whose main element the workbook leaves blank: soft phosphate without calcium (39; 104 has it),
// monocalcium phosphate without phosphorus (40) and manganese oxide without manganese (56).
export const LEFT_OUT = { mineral: new Set([23, 39, 40, 56]), vitaminico: new Set(), minvit: new Set([23, 39, 40, 56]) };
// Sources whose second element the workbook does not give: it counts as zero. (The elements: rows of NUTRIENTS.)
export const GAPS = { 20: 4, 29: 7, 36: 3, 37: 3, 38: 3, 47: 9, 83: 6, 86: 3, 87: 3 };

// Published variation of the sources' content, coefficient of variation in % (standard deviation / mean, as fed) by library column (I calcium, J phosphorus,
// K sodium, L chlorine): INRAE-CIRAD-AFZ feed tables, feedtables.com, read on 2026-12-29. Samples, calcium/phosphorus: calcium carbonate 2458;
// dicalcium phosphate, dihydrate 599/660; monodicalcium phosphate 109/117 (the workbook's "calcium phosphate", 17% Ca); defluorinated phosphate 151/151;
// tricalcium phosphate 43/41; salt, sodium 176, chlorine 235. The tables give no deviation for the trace mineral sources nor for the vitamins.
const cv = (sd, mean) => (100 * sd) / mean, each = (a, b, v) => Object.fromEntries(Array.from({ length: b - a + 1 }, (_, k) => [a + k, v]));
export const CVS = {
  ...each(3, 3, { I: cv(11.3, 387) }), ...each(5, 5, { I: cv(11.3, 387) }), 18: { K: cv(15.32, 380), L: cv(60.8, 585) }, 25: { I: cv(13.5, 239), J: cv(7.2, 170) },
  ...each(26, 28, { I: cv(15.7, 173), J: cv(13.3, 222) }), ...each(30, 35, { I: cv(8.5, 306), J: cv(4.2, 182) }), ...each(41, 44, { I: cv(29.4, 367), J: cv(22.7, 173) }),
};

// first index | Portuguese | English | Spanish | the grades of a series ({}), one index each
const table = (s) => Object.fromEntries(s.trim().split('\n').flatMap((l) => {
  const [i, pt, en, es, grades] = l.split('|');
  return (grades?.split(' ') ?? ['']).map((g, k) => [+i + k, { pt: pt.replace('{}', g), en: en.replace('{}', g), es: es.replace('{}', g) }]);
}));
const NAMES = {
  mineral: table(`
2|Ácido fosfórico|Phosphoric acid|Ácido fosfórico
3|Calcário calcítico|Calcitic limestone|Caliza calcítica
4|Calcário dolomítico|Dolomitic limestone|Caliza dolomítica
5|Carbonato de cálcio|Calcium carbonate|Carbonato de calcio
6|Carbonato de cobalto, {}% Co|Cobalt carbonate, {}% Co|Carbonato de cobalto, {}% Co|46 48 50 52 55
11|Carbonato de cobre|Copper carbonate|Carbonato de cobre
12|Carbonato de ferro, {}% Fe|Iron carbonate, {}% Fe|Carbonato de hierro, {}% Fe|36 38 40 42
16|Carbonato de zinco|Zinc carbonate|Carbonato de zinc
17|Cloreto de cobalto|Cobalt chloride|Cloruro de cobalto
18|Cloreto de sódio (sal comum)|Sodium chloride (salt)|Cloruro de sodio (sal común)
19|Cloreto de cobre|Copper chloride|Cloruro de cobre
20|Cloreto de potássio|Potassium chloride|Cloruro de potasio
21|Cloreto de zinco|Zinc chloride|Cloruro de zinc
22|Etilenodiamino di-hidroiodeto (EDDI)|Ethylenediamine dihydroiodide (EDDI)|Etilendiamina dihidroyoduro (EDDI)
24|Flor de enxofre|Sulfur, flowers|Flor de azufre
25|Fosfato bicálcico|Dicalcium phosphate|Fosfato dicálcico
26|Fosfato de cálcio, {}% P|Calcium phosphate, {}% P|Fosfato de calcio, {}% P|19 20 21
29|Fosfato de potássio|Potassium phosphate|Fosfato de potasio
30|Fosfato de rocha desfluorizado, {}% P|Defluorinated rock phosphate, {}% P|Fosfato de roca desfluorado, {}% P|9 11 13 15 17 21
36|Fosfato de sódio, {}% P|Sodium phosphate, {}% P|Fosfato de sodio, {}% P|21 23 25
41|Fosfato tricálcico, {}% Ca|Tricalcium phosphate, {}% Ca|Fosfato tricálcico, {}% Ca|31 32 33 34
45|Iodato de cálcio|Calcium iodate|Yodato de calcio
46|Iodato de potássio estabilizado|Potassium iodate, stabilized|Yodato de potasio estabilizado
47|Iodeto de cobre|Copper iodide|Yoduro de cobre
48|Nitrato de cobre|Copper nitrate|Nitrato de cobre
49|Óxido de cobre|Copper oxide|Óxido de cobre
50|Óxido de ferro, {}% Fe|Iron oxide, {}% Fe|Óxido de hierro, {}% Fe|46 49 52 55 58 60
57|Óxido de zinco, {}% Zn|Zinc oxide, {}% Zn|Óxido de zinc, {}% Zn|46 49 52 55 58 61 64 67 70 73
67|Selenato de sódio|Sodium selenate|Selenato de sodio
68|Selenito de sódio|Sodium selenite|Selenito de sodio
69|Sulfato de amônio|Ammonium sulfate|Sulfato de amonio
70|Sulfato de cálcio (gesso), {}% S|Calcium sulfate (gypsum), {}% S|Sulfato de calcio (yeso), {}% S|12 14 16 18 20
75|Sulfato de cobalto|Cobalt sulfate|Sulfato de cobalto
76|Sulfato de cobre|Copper sulfate|Sulfato de cobre
77|Sulfato de ferro, {}% Fe|Iron sulfate, {}% Fe|Sulfato de hierro, {}% Fe|20 22 24 26 28 30
83|Sulfato de magnésio e potássio|Magnesium and potassium sulfate|Sulfato de magnesio y potasio
84|Sulfato de manganês|Manganese sulfate|Sulfato de manganeso
85|Sulfato de potássio|Potassium sulfate|Sulfato de potasio
86|Sulfato de sódio|Sodium sulfate|Sulfato de sodio
87|Sulfato de sódio anidro|Sodium sulfate, anhydrous|Sulfato de sodio anhidro
88|Sulfato de zinco, {}% Zn|Zinc sulfate, {}% Zn|Sulfato de zinc, {}% Zn|22 24 26 28 30 32 34 36
96|Farinha de ossos autoclavada, {}% Ca (não usar para ruminantes)|Bone meal, autoclaved, {}% Ca (not for ruminants)|Harina de huesos autoclavada, {}% Ca (no usar para rumiantes)|23 25 27 29 31 33 35 37
104|Fosfato mole|Soft rock phosphate|Fosfato blando
105|Inerte (excipiente)|Inert carrier|Inerte (excipiente)
106|Ácido bórico, 17,5% B|Boric acid, 17.5% B|Ácido bórico, 17,5% B
107|Vitamina A 650 (650.000 UI/g)|Vitamin A 650 (650,000 IU/g)|Vitamina A 650 (650.000 UI/g)
108|Vitamina D3 1000 (1.000.000 UI/g)|Vitamin D3 1000 (1,000,000 IU/g)|Vitamina D3 1000 (1.000.000 UI/g)
109|Vitamina E 50%|Vitamin E 50%|Vitamina E 50%
110|Niacina 50%|Niacin 50%|Niacina 50%
111|Antioxidante BHT|Antioxidant BHT|Antioxidante BHT`),
  vitaminico: table(`
2|Vitamina A {}.000 UI/g|Vitamin A {},000 IU/g|Vitamina A {}.000 UI/g|750 650 500
5|Vitamina A/D3, 650.000/325.000 UI/g|Vitamin A/D3, 650,000/325,000 IU/g|Vitamina A/D3, 650.000/325.000 UI/g
6|Vitamina A/D3, 500.000/100.000 UI/g|Vitamin A/D3, 500,000/100,000 IU/g|Vitamina A/D3, 500.000/100.000 UI/g
7|Vitamina D3 2.000.000 UI/g|Vitamin D3 2,000,000 IU/g|Vitamina D3 2.000.000 UI/g
8|Vitamina D3 1.000.000 UI/g|Vitamin D3 1,000,000 IU/g|Vitamina D3 1.000.000 UI/g
9|Vitamina D3 {}.000 UI/g|Vitamin D3 {},000 IU/g|Vitamina D3 {}.000 UI/g|500 400
11|Vitamina E {}%|Vitamin E {}%|Vitamina E {}%|100 50
13|Vitamina K3 MSBC 100% (33% de menadiona)|Vitamin K3 MSBC 100% (33% menadione)|Vitamina K3 MSBC 100% (33% de menadiona)
14|Vitamina K3 MSBC 50% (16,5% de menadiona)|Vitamin K3 MSBC 50% (16.5% menadione)|Vitamina K3 MSBC 50% (16,5% de menadiona)
15|Vitamina K3 MPB 100% (45,4% de menadiona)|Vitamin K3 MPB 100% (45.4% menadione)|Vitamina K3 MPB 100% (45,4% de menadiona)
16|Vitamina K3 MPB 50% (22,7% de menadiona)|Vitamin K3 MPB 50% (22.7% menadione)|Vitamina K3 MPB 50% (22,7% de menadiona)
17|Vitamina K3 MSB 100% (50% de menadiona)|Vitamin K3 MSB 100% (50% menadione)|Vitamina K3 MSB 100% (50% de menadiona)
18|Vitamina K3 MSB 50% (26% de menadiona)|Vitamin K3 MSB 50% (26% menadione)|Vitamina K3 MSB 50% (26% de menadiona)
19|Vitamina B12 {}%|Vitamin B12 {}%|Vitamina B12 {}%|10 2 1
22|Vitamina B12 2000 (0,44%)|Vitamin B12 2000 (0.44%)|Vitamina B12 2000 (0,44%)
23|Vitamina B12 1000 (0,22%)|Vitamin B12 1000 (0.22%)|Vitamina B12 1000 (0,22%)
24|Vitamina B12 600 (0,13%)|Vitamin B12 600 (0.13%)|Vitamina B12 600 (0,13%)
25|Vitamina B12 0,1%|Vitamin B12 0.1%|Vitamina B12 0,1%
26|Vitamina B12 300 (0,066%)|Vitamin B12 300 (0.066%)|Vitamina B12 300 (0,066%)
27|Biotina {}%|Biotin {}%|Biotina {}%|2 1
29|Biotina 1000 (0,22%)|Biotin 1000 (0.22%)|Biotina 1000 (0,22%)
30|Biotina 100 (0,022%)|Biotin 100 (0.022%)|Biotina 100 (0,022%)
31|d-Pantotenato de cálcio 100%|d-Calcium pantothenate 100%|d-Pantotenato de calcio 100%
32|dl-Pantotenato de cálcio 100%|dl-Calcium pantothenate 100%|dl-Pantotenato de calcio 100%
33|d-Pantotenato de cálcio 45%|d-Calcium pantothenate 45%|d-Pantotenato de calcio 45%
34|d-Pantotenato de cálcio 160|d-Calcium pantothenate 160|d-Pantotenato de calcio 160
35|d-Pantotenato de cálcio 80|d-Calcium pantothenate 80|d-Pantotenato de calcio 80
36|Cloreto de colina {}%|Choline chloride {}%|Cloruro de colina {}%|100 70 60 50
40|Ácido fólico {}%|Folic acid {}%|Ácido fólico {}%|100 80 20 10
44|Cloridrato de piridoxina (B6) 99%|Pyridoxine hydrochloride (B6) 99%|Clorhidrato de piridoxina (B6) 99%
45|Niacina 99,5%|Niacin 99.5%|Niacina 99,5%
46|Niacinamida 99,5%|Niacinamide 99.5%|Niacinamida 99,5%
47|Niacina 50%|Niacin 50%|Niacina 50%
48|Riboflavina (B2) {}%|Riboflavin (B2) {}%|Riboflavina (B2) {}%|100 96 60
51|Cloridrato de tiamina (B1) 100%|Thiamine hydrochloride (B1) 100%|Clorhidrato de tiamina (B1) 100%
52|Mononitrato de tiamina (B1) 100%|Thiamine mononitrate (B1) 100%|Mononitrato de tiamina (B1) 100%
53|Vitamina C, ácido ascórbico|Vitamin C, ascorbic acid|Vitamina C, ácido ascórbico
54|Vitamina C, ascorbato de sódio|Vitamin C, sodium ascorbate|Vitamina C, ascorbato de sodio
55|Vitamina C, ácido ascórbico com etilcelulose|Vitamin C, ascorbic acid with ethylcellulose|Vitamina C, ácido ascórbico con etilcelulosa
56|Vitamina C, ácido ascórbico com triglicerídeos|Vitamin C, ascorbic acid with triglycerides|Vitamina C, ácido ascórbico con triglicéridos
57|Vitamina C, L-ascorbil-2-polifosfato|Vitamin C, L-ascorbyl-2-polyphosphate|Vitamina C, L-ascorbil-2-polifosfato
58|Antioxidante BHT|Antioxidant BHT|Antioxidante BHT
59|Inerte (excipiente)|Inert carrier|Inerte (excipiente)`),
};
// Both in one product (minvit): the mineral library, then the vitamin one from index 112, less the six ingredients that both have.
const BOTH = { 107: 3, 108: 8, 109: 12, 110: 47, 111: 58, 105: 59 };
export const VITAMINS = Array.from({ length: 58 }, (_, k) => k + 2).filter((i) => !Object.values(BOTH).includes(i));
NAMES.minvit = { ...NAMES.mineral, ...Object.fromEntries(Object.entries(BOTH).map(([i, v]) => [i, NAMES.vitaminico[v]])), ...Object.fromEntries(VITAMINS.map((v, k) => [112 + k, NAMES.vitaminico[v]])) };
export const feedName = (id, i, lang) => NAMES[id][i]?.[lang];

// Formular rows 9 to 29 (mineral) and 9 to 25 (vitamin).
export const NUTRIENTS = {
  mineral: {
    pt: ['Matéria seca', 'Cálcio', 'Fósforo', 'Sódio', 'Cloro', 'Magnésio', 'Enxofre', 'Potássio', 'Cobalto', 'Cobre', 'Ferro', 'Iodo', 'Manganês', 'Selênio', 'Zinco', 'Boro', 'Niacina', 'Vitamina A', 'Vitamina D3', 'Vitamina E', 'Antioxidante'],
    en: ['Dry matter', 'Calcium', 'Phosphorus', 'Sodium', 'Chlorine', 'Magnesium', 'Sulfur', 'Potassium', 'Cobalt', 'Copper', 'Iron', 'Iodine', 'Manganese', 'Selenium', 'Zinc', 'Boron', 'Niacin', 'Vitamin A', 'Vitamin D3', 'Vitamin E', 'Antioxidant'],
    es: ['Materia seca', 'Calcio', 'Fósforo', 'Sodio', 'Cloro', 'Magnesio', 'Azufre', 'Potasio', 'Cobalto', 'Cobre', 'Hierro', 'Yodo', 'Manganeso', 'Selenio', 'Zinc', 'Boro', 'Niacina', 'Vitamina A', 'Vitamina D3', 'Vitamina E', 'Antioxidante'],
  },
  vitaminico: {
    pt: ['Matéria seca', 'Vitamina A', 'Vitamina D3', 'Vitamina E', 'Vitamina K3', 'Vitamina B12', 'Biotina', 'Ácido pantotênico (B5)', 'Colina', 'Ácido fólico', 'Piridoxina (B6)', 'Niacina (B3)', 'Riboflavina (B2)', 'Tiamina (B1)', 'Vitamina C', 'Antioxidante', 'Inerte'],
    en: ['Dry matter', 'Vitamin A', 'Vitamin D3', 'Vitamin E', 'Vitamin K3', 'Vitamin B12', 'Biotin', 'Pantothenic acid (B5)', 'Choline', 'Folic acid', 'Pyridoxine (B6)', 'Niacin (B3)', 'Riboflavin (B2)', 'Thiamine (B1)', 'Vitamin C', 'Antioxidant', 'Inert carrier'],
    es: ['Materia seca', 'Vitamina A', 'Vitamina D3', 'Vitamina E', 'Vitamina K3', 'Vitamina B12', 'Biotina', 'Ácido pantoténico (B5)', 'Colina', 'Ácido fólico', 'Piridoxina (B6)', 'Niacina (B3)', 'Riboflavina (B2)', 'Tiamina (B1)', 'Vitamina C', 'Antioxidante', 'Inerte'],
  },
};
// minvit, Formular rows 9 to 39: the mineral workbook's nutrients, then vitamins K3, B12, biotin, B5, choline, folic acid, B6, B2, B1 and C.
NUTRIENTS.minvit = Object.fromEntries(['pt', 'en', 'es'].map((l) => [l, [...NUTRIENTS.mineral[l], ...[4, 5, 6, 7, 8, 9, 10, 12, 13, 14].map((i) => NUTRIENTS.vitaminico[l][i])]]));
