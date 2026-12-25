// Feed and nutrient names of PPFR Avestruz (Ingredientes row 49 + index) and PPFR Aves, "Aves exóticas" (row 34 + index).
// Indexes 2..147 are the same feeds, in the same order, as in PPFR Coelhos (Rostagno et al., 2005): only the ones missing there are listed here.
import { feedName as shared } from './names-coelhos.js?v=20261225h';

// Not offered: 135, copper sulfate with no copper;
// lysine HCl and sulfate given as 99.8% and 99.6% lysine (136 has the right one); and, exotic birds, 162: the mineral premix of 138 again.
// Five pure amino acids and the ostrich vitamin B12 are offered with corrected data (tools/correcoes-peixes-coelhos.mjs).
export const LEFT_OUT = { avestruz: new Set([135, 155, 156]), exoticas: new Set([135, 154, 155, 162]) };

// index | Portuguese | English | Spanish
const table = (s) => Object.fromEntries(s.trim().split('\n').map((l) => { const [i, pt, en, es] = l.split('|'); return [i, { pt, en, es }]; }));
const NAMES = table(`
3|Açúcar|Sugar|Azúcar
7|Farelo de amendoim|Peanut meal|Harina de maní
8|Amido|Starch|Almidón
9|Quirera de arroz|Broken rice|Arroz partido
12|Farinha de batata-doce|Sweet potato meal|Harina de batata
13|Resíduo de biscoito|Biscuit by-product|Residuo de galletas
14|Caldo de cana|Sugarcane juice|Jugo de caña
15|Melaço de cana|Sugarcane molasses|Melaza de caña
18|Farinha de carne e ossos 35%|Meat and bone meal, 35%|Harina de carne y huesos 35%
19|Farinha de carne e ossos 38%|Meat and bone meal, 38%|Harina de carne y huesos 38%
20|Farinha de carne e ossos 41%|Meat and bone meal, 41%|Harina de carne y huesos 41%
21|Farinha de carne e ossos 45%|Meat and bone meal, 45%|Harina de carne y huesos 45%
22|Farinha de carne e ossos 51%|Meat and bone meal, 51%|Harina de carne y huesos 51%
23|Farinha de carne e ossos 55%|Meat and bone meal, 55%|Harina de carne y huesos 55%
24|Farinha de carne e ossos 60%|Meat and bone meal, 60%|Harina de carne y huesos 60%
25|Caseína|Casein|Caseína
28|Glicose|Glucose|Glucosa
29|Gordura de aves|Poultry fat|Grasa de aves
30|Gordura de coco|Coconut fat|Grasa de coco
31|Gordura suína (banha)|Pork fat (lard)|Grasa de cerdo (manteca)
32|Hemácias|Blood cells, dried|Glóbulos rojos
33|Lecitina|Lecithin|Lecitina
34|Leite desnatado em pó|Skim milk powder|Leche descremada en polvo
35|Soro de leite em pó|Whey powder|Suero de leche en polvo
36|Levedura de destilaria de álcool|Distillers yeast|Levadura de destilería de alcohol
37|Levedura de cervejaria|Brewers yeast|Levadura de cerveza
38|Resíduo de macarrão|Pasta by-product|Residuo de pastas
39|Farelo de mamona|Castor bean meal|Harina de ricino
41|Pasta integral de maracujá|Passion fruit paste, whole|Pasta integral de maracuyá
44|Milho de alta gordura|Corn, high oil|Maíz de alta grasa
45|Milho de alta lisina|Corn, high lysine|Maíz de alta lisina
46|Glúten de milho 21%|Corn gluten feed, 21%|Gluten de maíz 21%
47|Glúten de milho 60%|Corn gluten meal, 60%|Gluten de maíz 60%
48|Gérmen de milho|Corn germ|Germen de maíz
49|Milho pré-cozido|Corn, precooked|Maíz precocido
50|Óleo de canola|Canola oil|Aceite de canola
51|Óleo de milho|Corn oil|Aceite de maíz
52|Óleo de dendê|Palm oil|Aceite de palma
54|Farelo de ouricuri|Ouricuri palm meal|Harina de ouricuri
55|Farinha de peixe 54%|Fish meal, 54%|Harina de pescado 54%
56|Farinha de peixe 61%|Fish meal, 61%|Harina de pescado 61%
57|Farinha de penas 75%|Feather meal, 75%|Harina de plumas 75%
58|Farinha de penas 84%|Feather meal, 84%|Harina de plumas 84%
59|Farinha de penas e vísceras|Feather and offal meal|Harina de plumas y vísceras
60|Plasma sanguíneo|Blood plasma, dried|Plasma sanguíneo
61|Farinha de sangue|Blood meal|Harina de sangre
62|Sebo bovino|Beef tallow|Sebo bovino
64|Concentrado proteico de soja|Soy protein concentrate|Concentrado proteico de soja
67|Soja integral extrusada|Soybeans, full fat, extruded|Soja integral extruida
68|Soja integral tostada|Soybeans, full fat, toasted|Soja integral tostada
69|Soja micronizada|Soybeans, micronized|Soja micronizada
72|Trigo|Wheat|Trigo
74|Farinha de trigo|Wheat flour|Harina de trigo
75|Farinha de trigo escura|Wheat flour, dark|Harina de trigo oscura
76|Gérmen de trigo|Wheat germ|Germen de trigo
79|Farinha de vísceras de aves|Poultry offal meal|Harina de vísceras de aves
80|Farinha de vísceras de aves, alta gordura|Poultry offal meal, high fat|Harina de vísceras de aves, alta grasa
81|Farinha de vísceras de suínos|Pork offal meal|Harina de vísceras de cerdo
`);
const OSTRICH = table(`
161|Premix vitamínico, fase inicial|Vitamin premix, starter|Premezcla vitamínica, fase inicial
162|Premix vitamínico, crescimento e terminação|Vitamin premix, grower and finisher|Premezcla vitamínica, crecimiento y terminación
163|Premix vitamínico, reprodução|Vitamin premix, breeding|Premezcla vitamínica, reproducción
164|Premix mineral, fase inicial|Mineral premix, starter|Premezcla mineral, fase inicial
165|Premix mineral, crescimento|Mineral premix, grower|Premezcla mineral, crecimiento
166|Premix mineral, retirada|Mineral premix, withdrawal|Premezcla mineral, retirada
167|Vitamina A 650|Vitamin A 650|Vitamina A 650
168|Vitamina D3 1000|Vitamin D3 1000|Vitamina D3 1000
169|Vitamina E 50%|Vitamin E, 50%|Vitamina E 50%
170|Vitamina K, MSBC 50%|Vitamin K, MSBC 50%|Vitamina K, MSBC 50%
171|Vitamina B12 10%|Vitamin B12, 10%|Vitamina B12 10%
172|Biotina 2%|Biotin, 2%|Biotina 2%
173|D-Pantotenato de cálcio|Calcium D-pantothenate|D-Pantotenato de calcio
174|Cloreto de colina 50%|Choline chloride, 50%|Cloruro de colina 50%
175|Ácido fólico 20%|Folic acid, 20%|Ácido fólico 20%
176|Cloridrato de piridoxina 99% (vitamina B6)|Pyridoxine hydrochloride, 99% (vitamin B6)|Clorhidrato de piridoxina 99% (vitamina B6)
177|Riboflavina 96% (vitamina B2)|Riboflavin, 96% (vitamin B2)|Riboflavina 96% (vitamina B2)
178|Cloridrato de tiamina 100% (vitamina B1)|Thiamine hydrochloride, 100% (vitamin B1)|Clorhidrato de tiamina 100% (vitamina B1)
179|Ascorbato de sódio (vitamina C)|Sodium ascorbate (vitamin C)|Ascorbato de sodio (vitamina C)
180|BHT (antioxidante)|BHT (antioxidant)|BHT (antioxidante)
182|Niacina 50%|Niacin, 50%|Niacina 50%
`);
// The pure amino acids, 150..160 in PPFR Coelhos, stand at the same indexes in the ostrich workbook and one row up in the other.
export const feedName = (id, i, lang) => (NAMES[i] ?? (id === 'avestruz' ? OSTRICH[i] : null))?.[lang] ?? (i < 148 ? shared(i, lang) : i < 161 ? shared(id === 'avestruz' ? i : i + 1, lang) : undefined);

// Nutrients of Formular rows 8..92 (ostrich: 8..97), in the workbooks' order.
const aa = (list, word, before) => list.map((x) => (before ? `${word} ${x[0].toLowerCase()}${x.slice(1)}` : `${x} ${word}`));
const names = (energy, dig, tot, before, AA, rest) => [...energy, ...aa(AA.filter((_, i) => i !== 6), dig, before), ...aa(AA, tot, before), ...rest];
export const NUTRIENTS = {
  pt: names(['Energia metabolizável', 'Proteína bruta', 'Cálcio', 'Fósforo disponível', 'Potássio', 'Sódio', 'Cloro', 'Ácido linoleico'], 'digestível', 'total', false,
    ['Lisina', 'Metionina', 'Metionina + cistina', 'Triptofano', 'Treonina', 'Arginina', 'Glicina + serina', 'Valina', 'Isoleucina', 'Leucina', 'Histidina', 'Fenilalanina', 'Fenilalanina + tirosina'],
    ['Matéria seca', 'Digestibilidade da proteína', 'Proteína digestível', 'Gordura', 'Digestibilidade da gordura', 'Gordura digestível', 'Ácido linolênico', 'Amido', 'Fibra bruta', 'Fibra em detergente neutro (FDN)', 'Fibra em detergente ácido (FDA)', 'Extrato não nitrogenado (ENN)', 'Digestibilidade do ENN', 'ENN digestível', 'Matéria orgânica', 'Matéria mineral', 'Fósforo total', 'Energia bruta', 'Energia metabolizável verdadeira',
      'Magnésio', 'Manganês', 'Ferro', 'Cobre', 'Zinco', 'Selênio', 'Cobalto', 'Iodo', 'Balanço eletrolítico (Na + K − Cl)', 'Na + K, em mEq', 'Cloro, em mEq', 'K + Cl, em mEq', 'Sódio, em mEq', 'Relação eletrolítica (K + Cl)/Na',
      'Colina', 'Vitamina A', 'Vitamina D3', 'Vitamina E', 'Vitamina K3', 'Vitamina B1', 'Vitamina B2', 'Ácido nicotínico', 'Ácido pantotênico', 'Vitamina B6', 'Vitamina B12', 'Ácido fólico', 'Biotina',
      'Flúor', 'Cromo', 'Chumbo', 'Níquel', 'Cádmio', 'Vanádio', 'Antioxidante', 'Probiótico', 'Prebiótico', 'Enzima', 'Vitamina C']),
  en: names(['Metabolizable energy', 'Crude protein', 'Calcium', 'Available phosphorus', 'Potassium', 'Sodium', 'Chlorine', 'Linoleic acid'], 'Digestible', 'Total', true,
    ['Lysine', 'Methionine', 'Methionine + cystine', 'Tryptophan', 'Threonine', 'Arginine', 'Glycine + serine', 'Valine', 'Isoleucine', 'Leucine', 'Histidine', 'Phenylalanine', 'Phenylalanine + tyrosine'],
    ['Dry matter', 'Protein digestibility', 'Digestible protein', 'Fat', 'Fat digestibility', 'Digestible fat', 'Linolenic acid', 'Starch', 'Crude fiber', 'Neutral detergent fiber (NDF)', 'Acid detergent fiber (ADF)', 'Nitrogen-free extract (NFE)', 'NFE digestibility', 'Digestible NFE', 'Organic matter', 'Ash', 'Total phosphorus', 'Gross energy', 'True metabolizable energy',
      'Magnesium', 'Manganese', 'Iron', 'Copper', 'Zinc', 'Selenium', 'Cobalt', 'Iodine', 'Electrolyte balance (Na + K − Cl)', 'Na + K, in mEq', 'Chlorine, in mEq', 'K + Cl, in mEq', 'Sodium, in mEq', 'Electrolyte ratio (K + Cl)/Na',
      'Choline', 'Vitamin A', 'Vitamin D3', 'Vitamin E', 'Vitamin K3', 'Vitamin B1', 'Vitamin B2', 'Nicotinic acid', 'Pantothenic acid', 'Vitamin B6', 'Vitamin B12', 'Folic acid', 'Biotin',
      'Fluorine', 'Chromium', 'Lead', 'Nickel', 'Cadmium', 'Vanadium', 'Antioxidant', 'Probiotic', 'Prebiotic', 'Enzyme', 'Vitamin C']),
  es: names(['Energía metabolizable', 'Proteína bruta', 'Calcio', 'Fósforo disponible', 'Potasio', 'Sodio', 'Cloro', 'Ácido linoleico'], 'digestible', 'total', false,
    ['Lisina', 'Metionina', 'Metionina + cistina', 'Triptófano', 'Treonina', 'Arginina', 'Glicina + serina', 'Valina', 'Isoleucina', 'Leucina', 'Histidina', 'Fenilalanina', 'Fenilalanina + tirosina'],
    ['Materia seca', 'Digestibilidad de la proteína', 'Proteína digestible', 'Grasa', 'Digestibilidad de la grasa', 'Grasa digestible', 'Ácido linolénico', 'Almidón', 'Fibra bruta', 'Fibra detergente neutro (FDN)', 'Fibra detergente ácido (FDA)', 'Extracto libre de nitrógeno (ELN)', 'Digestibilidad del ELN', 'ELN digestible', 'Materia orgánica', 'Cenizas', 'Fósforo total', 'Energía bruta', 'Energía metabolizable verdadera',
      'Magnesio', 'Manganeso', 'Hierro', 'Cobre', 'Zinc', 'Selenio', 'Cobalto', 'Yodo', 'Balance electrolítico (Na + K − Cl)', 'Na + K, en mEq', 'Cloro, en mEq', 'K + Cl, en mEq', 'Sodio, en mEq', 'Relación electrolítica (K + Cl)/Na',
      'Colina', 'Vitamina A', 'Vitamina D3', 'Vitamina E', 'Vitamina K3', 'Vitamina B1', 'Vitamina B2', 'Ácido nicotínico', 'Ácido pantoténico', 'Vitamina B6', 'Vitamina B12', 'Ácido fólico', 'Biotina',
      'Flúor', 'Cromo', 'Plomo', 'Níquel', 'Cadmio', 'Vanadio', 'Antioxidante', 'Probiótico', 'Prebiótico', 'Enzima', 'Vitamina C']),
};
