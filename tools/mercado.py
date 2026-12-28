#!/usr/bin/env python3
"""Market prices by state for the "Preços de mercado" window: reads the public sources and writes dados/mercado.json.

The PPO site (ppo-otimizacao.github.io) reads the same file: suino, boiGordo and ovo are there for it. Keep the names and the units.
Run every week by .github/workflows/mercado.yml; by hand: python3 tools/mercado.py (needs tools/mercado-requirements.txt; on a Mac, SSL_CERT_FILE=/etc/ssl/cert.pem).
The states with both corn and soybean meal from an open source are read; the others are estimated from them (see estimate). A source that fails, or a price that looks wrong,
keeps what the file already had (with its own date) and the program ends with an error, so that the run is reported as failed.
In `world`, each region has `prices` (feed, for this site) and `sales` (what the farm sells, for the PPO site; see "what the farm sells").
"""
import datetime as dt, functools, html, io, json, pathlib, re, sys, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

OUT = pathlib.Path(__file__).resolve().parent.parent / 'dados' / 'mercado.json'
LIMITS = {  # R$/kg: anything outside is a reading error, not a price
    'milho': (0.3, 3), 'milhoProdutor': (0.3, 3), 'fareloSoja': (0.8, 6), 'oleoSoja': (2, 18), 'sojaGrao': (0.8, 6), 'trigo': (0.4, 4), 'cascaSoja': (0.3, 4),
    'gluten': (1, 10), 'caroco': (0.4, 6), 'fareloAlgodao': (0.4, 6), 'sorgo': (0.3, 3),
    'frangoVivo': (2, 15), 'leite': (0.8, 8), 'suino': (2, 15), 'boiGordo': (10, 80), 'ovo': (2, 20),
}
# Imported minerals, vitamins and additives, R$/kg of the ingredient as the supplements' pages have it (see imported)
LIMITS |= {'niacina': (8, 80), 'pantotenato': (6, 60), 'b6': (40, 450), 'b1': (90, 900), 'b2': (35, 400), 'folico': (20, 250), 'vitC': (8, 90), 'bht': (9, 90), 'borico': (3, 25),
           'sulfK': (2, 16), 'enxofre': (0.8, 20), 'sulfZn34': (3, 25), 'iodato': (120, 1200)}
EGG = 30 * 12 * 0.0575  # kg in 30 dozen of large eggs, 55 to 60 g each
JUMP = 0.35  # a change larger than this since the last reading (a week or so) needs a person to look at it


def get(url, body=None):
    req = urllib.request.Request(url, body and json.dumps(body).encode(), {'User-Agent': 'Mozilla/5.0 (compatible; market price reader)', **({'Content-Type': 'application/json'} if body else {})})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


def day(s):  # 17/12/2026
    return dt.datetime.strptime(s, '%d/%m/%Y').date().isoformat()


def parana():
    """Deral/SEAB-PR: weekly means of the state, wholesale and paid to the producer."""
    import xlrd
    base = 'https://www.agricultura.pr.gov.br/system/files/publico/Precos/'
    want = {
        'pva.xls': ('atacado', {'Milho comum': ('milho', '60 kg', 60), 'Farelo soja 48% prot': ('fareloSoja', 't', 1000),
                                'Oleo bruto de soja': ('oleoSoja', 't', 1000), 'Trigo (grao)': ('trigo', '60 kg', 60)}),
        'prp.xls': ('produtor', {'Soja': ('sojaGrao', '60 kg', 60),
                                 'Milho': ('milhoProdutor', '60 kg', 60), 'Frango vivo': ('frangoVivo', 'kg', 1), 'Leite *': ('leite', 'litro', 1.03),  # 1.03 kg per litre
                                 'Suino': ('suino', 'kg', 1), 'Boi gordo': ('boiGordo', 'arroba', 15), 'Ovo grande': ('ovo', '30 dz', EGG)}),
    }
    out = {}
    for name, (level, items) in want.items():
        sh = xlrd.open_workbook(file_contents=get(base + name)).sheet_by_index(0)
        when = re.search(r'(\d\d/\d\d/\d{4})\s*a\s*(\d\d/\d\d/\d{4})', ' '.join(str(c) for c in sh.row_values(0)))
        head = [str(c).strip() for c in sh.row_values(1)]
        mean, unit = head.index('MÉDIA'), head.index('Unid.')
        for r in range(2, sh.nrows):
            row = sh.row_values(r)
            if (label := str(row[1]).strip()) not in items:
                continue
            key, u, kg = items[label]
            if str(row[unit]).strip().lower() not in (u, {'litro': 'l'}.get(u)):
                raise ValueError(f'{label}: unit {row[unit]!r}, expected {u}')
            out[key] = dict(kg=row[mean] / kg, value=row[mean], unit=u, level=level, start=day(when[1]), date=day(when[2]))
        if missing := {k for k, *_ in items.values()} - out.keys():
            raise ValueError(f'{name}: not found: {missing}')
    return out


def mato_grosso():
    """Imea: the state's mean, as in the indicators on its site. Its corn is close to what the producer receives, so BUYING is added to it."""
    out = {}
    for chain, ids in {4: {'705907228083486720': ('fareloSoja', 'R$/t', 't', 1000, 'industria'), '705907578567917568': ('oleoSoja', 'R$/t', 't', 1000, 'industria'),
                           '708192508838936580': ('sojaGrao', 'R$/sc', '60 kg', 60, 'disponivel')},
                       3: {'708192508838936581': ('milho', 'R$/sc', '60 kg', 60, 'margem')},
                       2: {'708192508809576456': ('boiGordo', 'R$/@', 'arroba', 15, 'produtor')},  # paid at sight
                       7: {'727070707335299226': ('suino', 'R$/kg', 'kg', 1, 'produtor')}}.items():
        rows = json.loads(get(f'https://api1.imea.com.br/api/v2/mobile/cadeias/{chain}/cotacoes'))
        for i, (key, sigla, unit, kg, level) in ids.items():
            hits = [x for x in rows if x['IndicadorFinalId'] == i and x['Localidade'].strip() == 'Mato Grosso' and x['Valor'] and x['UnidadeSigla'] == sigla]
            x = max(hits, key=lambda y: y['DataPublicacao'])
            value = x['Valor'] + (BUYING if key == 'milho' else 0)
            out[key] = dict(kg=value / kg, value=value, unit=unit, level=level, date=x['DataPublicacao'][:10])
    return out


def rio_grande_do_sul():
    """ACSURS, the state's pig farmers' association: weekly survey."""
    page = get('https://acsurs.com.br/mercado/').decode('utf-8')
    box = re.search(r'<div class="cotacao-semanal">(.*?)Ver anteriores', page, re.S)[1]
    text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', box)))
    date = day(re.search(r'semana (\d\d/\d\d/\d{4})', text)[1])
    out = {}
    for key, pattern, unit, kg in (('milho', r'Milho Saca', '60 kg', 60), ('fareloSoja', r'Farelo de soja à vista tonelada', 't', 1000), ('cascaSoja', r'Casquinha de soja à vista tonelada', 't', 1000),
                                   ('suino', r'Suíno Independente kg vivo', 'kg', 1)):
        v = float(re.search(pattern + r' R\$ ([\d.]+,\d\d)', text)[1].replace('.', '').replace(',', '.'))
        out[key] = dict(kg=v / kg, value=v, unit=unit, level='pesquisa', date=date)
    return out


STATES = {
    'PR': (parana, 'Deral/SEAB-PR', 'https://www.agricultura.pr.gov.br/deral/precos'),
    'MT': (mato_grosso, 'Imea', 'https://www.imea.com.br/imea-site/indicador-soja'),
    'RS': (rio_grande_do_sul, 'ACSURS', 'https://acsurs.com.br/mercado/'),
}


# Conab, week ending December 25, 2026: corn and soybeans paid to the producer, R$ per 60 kg, as republished by calculadorarural.com.br
# (Conab's own site was out). RO: December 18. CE, PB, AM and AP had no recent price: the mean of their neighbours
# (PI, RN, PE; RN, PE; AC, RO, RR, PA; PA, RR). To be renewed now and then: the differences between states change with the harvests.
CONAB = {
    'AC': (84.00, None), 'AL': (80.00, None), 'AM': (74.96, None), 'AP': (78.99, None), 'BA': (63.76, 150.67), 'CE': (75.77, None), 'DF': (56.50, 150.00),
    'ES': (81.28, None), 'GO': (48.48, 139.86), 'MA': (63.32, 145.25), 'MG': (57.04, 147.61), 'MS': (50.16, 142.54), 'MT': (42.53, 137.82), 'PA': (61.98, 142.54),
    'PB': (80.34, None), 'PE': (90.00, None), 'PI': (66.64, 145.63), 'PR': (53.40, 137.41), 'RJ': (87.00, None), 'RN': (70.67, None), 'RO': (57.86, 135.40),
    'RR': (96.00, None), 'RS': (60.58, 145.97), 'SC': (57.71, 143.00), 'SE': (71.50, None), 'SP': (60.01, 145.15), 'TO': (55.00, 140.00),
}
# The same survey: milk, R$ per litre (SP had no recent price; AP, PE and RO: December 18), and finished cattle, R$ per arroba (no other state had one; MT: December 18).
# Live pigs, broilers and eggs are left out: few states, or contract and free market prices side by side.
CONAB_SALES = {
    'leite': {'AC': 2.05, 'AL': 2.30, 'AM': 7.50, 'AP': 7.00, 'BA': 2.71, 'CE': 2.46, 'DF': 2.60, 'ES': 2.24, 'GO': 2.49, 'MA': 2.27, 'MG': 2.71, 'MS': 2.57, 'MT': 2.04, 'PA': 2.30, 'PB': 3.70,
              'PE': 2.78, 'PI': 2.42, 'PR': 2.59, 'RJ': 2.53, 'RN': 2.54, 'RO': 1.99, 'RR': 6.39, 'RS': 2.33, 'SC': 2.45, 'SE': 2.30, 'TO': 2.00},
    'boiGordo': {'BA': 393.26, 'GO': 380.17, 'MG': 378.74, 'MS': 383.91, 'MT': 368.77, 'PA': 396.17, 'PR': 401.10, 'SP': 386.33, 'TO': 381.63},
}
BUYING = 8  # (the label 'margem' in js/i18n.js says this figure) R$ per 60 kg from the price paid to the producer to the one a feed maker pays: 10.1 in PR, 8.1 in RS, 5.9 in SP (December 2026)
MEAL = 0.94  # see estimate


def estimate(pr, mt, corn_producer):
    """The other states, from this week's prices in Paraná. Checked in December 2026 against real prices:

    corn: Paraná's price paid to the producer + the difference between the states (CONAB) + BUYING. Against ACSURS's price in RS, January to
      November 2026: 4% off on average; São Paulo's ESALQ/B3 index: 3%. The difference kept fixed for a year: 6% off in BA and in MT.
    soybean meal: MEAL × Paraná's price + the difference in corn, R$/t, which stands for the freight. MT, GO, RS, SP and MG, each one left out of the
      fit: 2 to 7% off (Paraná's price as it is: up to 18%). There is no price to check it with in the North and Northeast.
    soybean oil: the mean of PR and MT. Soybeans, milk and finished cattle: Paraná's price + the difference between the states, where Conab has one.
      Cattle in MT, against Imea's price: 2% off.
    """
    out = {}
    for uf, (corn, soy) in CONAB.items():
        gap = corn - CONAB['PR'][0]
        v = {'milho': (corn_producer + gap + BUYING, '60 kg', 60), 'fareloSoja': (MEAL * pr['fareloSoja']['value'] + gap / 60 * 1000, 't', 1000),
             'oleoSoja': ((pr['oleoSoja']['value'] + mt['oleoSoja']['value']) / 2, 't', 1000)}
        if soy:
            v['sojaGrao'] = (pr['sojaGrao']['value'] + soy - CONAB['PR'][1], '60 kg', 60)
        for k, unit, kg in (('leite', 'litro', 1.03), ('boiGordo', 'arroba', 15)):
            if uf in CONAB_SALES[k]:
                v[k] = (pr[k]['value'] + CONAB_SALES[k][uf] - CONAB_SALES[k]['PR'], unit, kg)
        out[uf] = {k: dict(kg=round(x / kg, 2), value=round(x, 2), unit=u, level='estimativa', date=pr['fareloSoja']['date']) for k, (x, u, kg) in v.items()}
        for k, p in out[uf].items():
            assert LIMITS[k][0] <= p['kg'] <= LIMITS[k][1], (uf, k, p)
    return out


# Brazil's imports (Comex Stat, the customs' open data), mean CIF price of the last three months: NCM code, only from China (where the feed grades come from; the
# others ship pharmaceutical grades too), kg of the imported product per kg of the ingredient, and what goes on top of the CIF price for duty, port, freight and
# margin: 1.2 for minerals (zinc and magnesium sulfates offered in Brazil in December 2026: 1.1 to 1.2 × CIF), 1.4 for the fine chemicals (lysine: 1.4 to 1.5).
COMEX = {
    'niacina': ('29362951', True, 0.5 / 0.995, 1.4),
    'pantotenato': ('29362410', True, 0.3527 / 0.90, 1.4),  # by pantothenic acid: 35.27%, against 90% in the calcium salt at 98%
    'b6': ('29362520', True, 1, 1.4), 'b1': ('29362210', True, 1, 1.4),
    'b2': ('29362310', True, 0.96 / 0.80, 1.4),  # most of it is the feed grade, 80%
    'folico': ('29362911', True, 0.20 / 0.98, 1.4), 'vitC': ('29362720', True, 1, 1.4), 'bht': ('29071910', True, 1, 1.4),
    'borico': ('28100010', False, 1, 1.2), 'sulfK': ('31043010', False, 1, 1.2), 'enxofre': ('25030010', False, 1, 1.2),
    'sulfZn34': ('28332970', True, 0.34 / 0.35, 1.2),
    'iodato': ('28276012', False, 0.593 / 0.764, 1.2),  # from potassium iodide, by iodine: hardly any iodate is imported
}
# Quotations in China, yuan per kg, the middle of the range, for what customs data cannot tell apart (several strengths under one code). Typed by hand, to be renewed
# every month or two; the exchange rate follows by itself. 1.5: freight, duty, port and margin (CIF is about the price inside China: 0.9 to 1.2 ×).
# chinafeed.com.cn's weekly report of December 23 (deals): A 500 50-53, D3 500 64-75, E 50% 39-42, biotin 2% 26-28, choline 50% 4.7-5.2, copper sulfate 28-29, manganese
# sulfate 4.15; of October 21: iron sulfate 3.3-3.5. boyar.cn: B12 1% 90-95 (December 23), MSB 96% 68 (December 8). Mysteel, December 21: cobalt sulfate, 20.5% Co, 70-72.
# kekuang.cn, December 15: cobalt carbonate, 46% Co, 205.
CHINA = {  # key: yuan per kg, kg of it per kg of the ingredient, date
    'vitA650': (51.5, 650 / 500, '2026-12-23'), 'vitD1000': (69.5, 2, '2026-12-23'), 'vitE50': (40.5, 1, '2026-12-23'), 'biotina': (27, 1, '2026-12-23'), 'b12': (92.5, 10, '2026-12-23'),
    'k3': (68, 0.165 / 0.50, '2026-12-08'), 'colina50': (4.95, 1, '2026-12-23'), 'sulfCu': (28.5, 1, '2026-12-23'), 'sulfMn': (4.15, 1, '2026-12-23'), 'sulfFe': (3.4, 1, '2026-10-21'),
    'sulfCo': (71, 21 / 20.5, '2026-12-21'), 'carbCo': (205, 55 / 46, '2026-12-15'),
}
CHINA_FACTOR = 1.5


def exchange():
    """R$ per US$, yuan, euro..., the European Central Bank's reference rates."""
    fx = json.loads(get('https://api.frankfurter.dev/v1/latest?base=USD&symbols=BRL,CNY,EUR,JPY,PHP,THB'))
    brl = {'USD': fx['rates']['BRL'], **{c: fx['rates']['BRL'] / r for c, r in fx['rates'].items() if c != 'BRL'}}
    if not (3 < brl['USD'] < 10 and 0.4 < brl['CNY'] < 1.6 and 3 < brl['EUR'] < 12):
        raise ValueError(f'exchange rates: {fx}')
    return brl, fx['date']


def imported(today, brl, fx_date):
    """International references for the three supplements' pages. Estimates: the price abroad in R$, plus COMEX's or CHINA's factor."""
    dollar, yuan = brl['USD'], brl['CNY']
    month = lambda n: (lambda m: f'{m // 12}-{m % 12 + 1:02d}')(today.year * 12 + today.month - 1 - n)
    body = {'flow': 'import', 'monthDetail': True, 'period': {'from': month(5), 'to': month(0)}, 'details': ['ncm', 'country'], 'metrics': ['metricCIF', 'metricKG'],
            'filters': [{'filter': 'ncm', 'values': [x[0] for x in COMEX.values()]}]}
    rows = json.loads(get('https://api-comexstat.mdic.gov.br/general?language=pt', body))['data']['list']
    last = sorted({(int(x['year']), int(x['monthNumber'])) for x in rows})[-3:]  # the months already published
    if len(last) < 3:
        raise ValueError(f'Comex Stat: only {last}')
    year, m = last[-1]
    date = (dt.date(year + m // 12, m % 12 + 1, 1) - dt.timedelta(days=1)).isoformat()
    out = {}
    for key, (ncm, china, per, factor) in COMEX.items():
        some = [x for x in rows if x['coNcm'] == ncm and (int(x['year']), int(x['monthNumber'])) in last and (x['country'] == 'China' or not china)]
        kg, cif = (sum(float(x[f]) for x in some) for f in ('metricKG', 'metricCIF'))
        if kg < 5000:
            raise ValueError(f'Comex Stat: {key}, {kg} kg in three months')
        out[key] = dict(kg=cif / kg * per * factor * dollar, value=cif / kg, cur='US$', unit='kg', level='importacao', date=date)
    for key, (price, per, when) in CHINA.items():
        out[key] = dict(kg=price * per * CHINA_FACTOR * yuan, value=price, cur='¥', unit='kg', level='china', date=when)
    return {'dollar': round(dollar, 2), 'fx': fx_date}, out


# ---------- other countries: the price there, in the local currency, turned into R$ (no freight or duty to Brazil) ----------
BUSHEL = {'milho': 25.4012, 'sojaGrao': 27.2155}
TON, LB = 907.185, 0.453592  # the American ton and pound, in kg
month_end = lambda y, m: (dt.date(y + m // 12, m % 12 + 1, 1) - dt.timedelta(days=1)).isoformat()


def pdf(url):
    import pypdf
    return '\n'.join(p.extract_text(extraction_mode='layout') for p in pypdf.PdfReader(io.BytesIO(get(url))).pages)


def usa():
    """USDA, Agricultural Marketing Service: the weekly national reports of grain co-products (3618) and of feedstuffs (3511). Means of the regions they quote."""
    base = 'https://www.ams.usda.gov/mnreports/ams_'
    week = lambda t: dt.datetime.strptime(re.search(r'Report for [\d/]+ - (\d+/\d+/\d{4})', t)[1], '%m/%d/%Y').date().isoformat()
    mean = lambda v: sum(v) / len(v)
    t = pdf(base + '3618.pdf')
    out = {k: dict(value=(v := float(re.search(name + r'\S*\s+(\d+\.\d\d)', t)[1])), kg=v / BUSHEL[k], unit='bushel', level='nacional', date=week(t))
           for k, name in (('milho', r'Corn \(Ethanol Plant\)'), ('sojaGrao', r'Soybeans \(Mills and Processors\)'))}

    def rows(text, title, column):  # the lines under a title, up to the next title: one region each
        found = []
        for line in re.split(r'\n\s*' + title + r'\s*\n', text, maxsplit=1)[1].split('\n')[1:]:
            cells = re.split(r'\s{2,}', line.strip())
            if len(cells) > column and re.fullmatch(r'\d+\.\d\d', cells[column]):
                found.append(float(cells[column]))
            elif found and not line.strip() or len(cells) == 1 and cells[0] and cells[0] not in REGIONS:
                break
        if not found:
            raise ValueError(f'USDA: nothing under {title}')
        return found
    for k, title, unit, kg in (('fareloSoja', 'Soybean Meal', 'ton', TON), ('oleoSoja', 'Soybean Oil', 'lb', LB), ('cascaSoja', 'Soybean Hulls', 'ton', TON)):
        v = mean(rows(t, title, 1))
        out[k] = dict(value=v, kg=v / kg / (100 if unit == 'lb' else 1), unit=unit, level='regioes', date=week(t), **({'cur': 'US¢'} if unit == 'lb' else {}))
    t = pdf(base + '3511.pdf')
    for k, title in (('gluten', 'Corn Gluten Meal 60%'), ('caroco', r'Cottonseed \(Whole\) Fuzzy'), ('fareloAlgodao', 'Cottonseed Meal 41%')):
        v = mean(rows(t, title, 4))
        out[k] = dict(value=v, kg=v / TON, unit='ton', level='regioes', date=week(t))
    return {k: {'cur': 'US$', **p} for k, p in out.items()}


REGIONS = ('Illinois', 'Indiana-Ohio', 'Iowa', 'KC Region', 'Memphis, TN', 'Minnesota')  # in 3618, a region without a price is alone in its line


@functools.lru_cache
def china_text():
    """China's Ministry of Agriculture: weekly survey of 500 counties."""
    base = 'https://xmsyj.moa.gov.cn/jcyj/'
    link = re.search(r'href="([^"]+)"[^>]*title=[\'"][^\'"]*畜产品和饲料集贸市场价格情况', get(base).decode('utf-8'))[1]
    text = re.sub(r'<[^>]+>|\s+', '', get(urllib.parse.urljoin(base, link)).decode('utf-8'))
    y, m = map(int, re.search(r't(\d{4})(\d\d)\d\d_', link).groups())
    mo, d = map(int, re.search(r'采集日为(\d+)月(\d+)日', text).groups())
    return text, dt.date(y - (mo > m), mo, d).isoformat()


def china():
    """Yuan per kg."""
    text, date = china_text()
    return {k: dict(value=(v := float(re.search(name + r'平均价格([\d.]+)元/公斤', text)[1])), kg=v, cur='¥', unit='kg', level=level, date=date)
            for k, name, level in (('milho', '全国玉米', 'nacional'), ('fareloSoja', '全国豆粕', 'nacional'), ('leite', '主产省份生鲜乳', 'provincias'))}


def europe(today):
    """European Commission, agri-food data portal: each country's latest week of the last five, the mean of its markets. {ingredient: {country: euro per kg}}; and the milk."""
    api, day_ = 'https://www.ec.europa.eu/agrifood/api/', lambda d: d.strftime('%d/%m/%Y')
    when = f'beginDate={day_(today - dt.timedelta(days=35))}&endDate={day_(today)}'
    out = {}
    for path, name, names in ((f'cereal/prices?{when}&productCodes=MAI,BLTFOUR', 'productName', {'Feed maize': 'milho', 'Feed wheat': 'trigo'}),
                              (f'oilseeds/prices?{when}', 'product', {'Soya meal': 'fareloSoja', 'Soya beans': 'sojaGrao', 'Crude soya bean oil': 'oleoSoja'})):
        weeks = {}
        for x in json.loads(get(api + path)):
            if x[name] in names and len(x['memberStateCode']) == 2 and x['memberStateCode'] != 'EU' and str(x['price']).startswith('€'):
                weeks.setdefault(names[x[name]], {}).setdefault(x['memberStateCode'], {}).setdefault(day(x['endDate']), []).append(float(x['price'][1:].replace(',', '.')))
        for k, countries in weeks.items():
            out[k] = {{'EL': 'GR'}.get(c, c): dict(kg=sum(v := w[last]) / len(v) / 1000, cur='EUR', date=last) for c, w in countries.items() for last in [max(w)]}
    if {'milho', 'fareloSoja'} - out.keys():
        raise ValueError(f'European Commission: only {list(out)}')
    milk = [x for x in json.loads(get(f'{api}rawMilk/prices?years={today.year - 1},{today.year}&memberStateCodes=EU')) if x['product'] == 'Raw milk' and x['memberStateCode'] in ('EU', 'EU-UK')]
    x = max(milk, key=lambda x: day(x['endDate']))
    v = float(x['price'][1:].replace(',', '.'))
    return out, dict(value=v, kg=v / 100, cur='€', unit='100 kg', level='uniao', date=min(day(x['endDate']), today.isoformat()))


def japan():
    """ALIC, from Japan's customs: mean import price (CIF) of the month, yen per tonne."""
    import openpyxl
    sheet = [list(r) for r in openpyxl.load_workbook(io.BytesIO(get('https://lin.alic.go.jp/alic/statis/dome/data2/j_excel/7011b.xlsx')), data_only=True).worksheets[0].iter_rows(values_only=True)]
    head = next(r for r in sheet if 'トウモロコシ' in r)
    year, last = None, None
    for r in sheet:
        if isinstance(r[4], int) and 1 <= r[4] <= 12:
            year = r[1] if isinstance(r[1], int) else year
            if isinstance(r[head.index('トウモロコシ')], float):
                last = (year, r[4], r)
    y, m, r = last
    return {k: dict(kg=r[head.index(name)] / 1000, cur='JPY', date=month_end(y, m)) for k, name in (('milho', 'トウモロコシ'), ('fareloSoja', '大豆油かす'), ('trigo', '小麦'), ('sorgo', 'こうりゃん'))}


@functools.lru_cache
def philippines_text():
    """Bureau of Animal Industry: the latest weekly report."""
    base = 'https://www.bai.gov.ph/Reports/'
    x = max(json.loads(get(base + 'GetSpecific?id=19'))['data'], key=lambda x: int(x['ReportId']))
    date = dt.datetime.strptime(re.search(r'as of (\w+ \d+, \d{4})', x['Title'])[1], '%B %d, %Y').date().isoformat()
    return pdf(f"{base}DownloadFile?Id={x['ReportId']}"), date


def philippines():
    """Wholesale prices, pesos per kg. This week's price is in the line above the ingredient's name."""
    text, date = philippines_text()
    return {k: dict(kg=float(re.search(r'\n\s*(\d+\.\d\d)[^\n]*\n\s*' + name, text)[1]), cur='PHP', date=date) for k, name in (('milho', 'Yellow Corn'), ('fareloSoja', r'SBM \(US\)'), ('trigo', r'Feedwheat\s'))}


def thailand():
    """Department of Internal Trade, feed maize in Bangkok, wholesale, monthly, from FAO's FPMA (CC BY 4.0). Baht per tonne."""
    rows = json.loads(get('https://fpma.fao.org/giews/v4/price_module/api/v1/FpmaSeriePrice/101782d1-d55c-4fa6-bf13-88b0aee075f3/'))['datapoints']
    x = max((x for x in rows if x['periodicity'] == 'monthly' and x['price_value']), key=lambda x: x['date'])
    return {'milho': dict(kg=x['price_value'] / 1000, cur='THB', date=month_end(*map(int, x['date'].split('-')[:2])))}


# ---------- what the farm sells, in the same regions: read by the PPO site only (`sales`), apart from `prices` ----------
# kg: per kg of live broiler or pig, of cattle carcass, of egg and of milk. value, cur and unit: the quotation as published. of: 'carcass' when the price was turned
# from carcass into live animal, 'live' when it was the other way round.
CWT = 100 * LB
LIVE_US = 5 / 8.24  # live broiler over wholesale carcass in São Paulo, December 2026, the ratio PPO uses. With it the 1.186 per lb of December 2026 gives 0.72 live; USDA's 2025 average is 0.717 (44.6 billion dollars for 62.2 billion pounds)
LIVE_EU = 1.034 / 2.721  # no weekly quotation of live broilers: farm-level cost in the European Union in 2024 (Areté for AVEC, 2026, table 5.3) over the wholesale carcass price of that year in the same data portal
PORK_JP, BEEF_CN = 0.65, 0.54  # carcass yield: Japanese grading, without head and skin; Chinese cattle, the figure of the PPO example
CHINA_BROILER = (3.28 * 2, '2026-12-02')  # live white broiler, yuan per kg, mean of the country (Sublime China Information, in cvonet.com). Typed by hand, to be renewed with CHINA


def usa_sales():
    """USDA, Agricultural Marketing Service: the week's (3646, 2700, 3725), the day's (2511) and the month's (Class III milk) reports."""
    base, num = 'https://www.ams.usda.gov/mnreports/', r'\$?(\d+\.\d\d)'
    with ThreadPoolExecutor() as pool:
        chicken, cattle, eggs, hogs, milk = pool.map(lambda f: pdf(base + f), ('ams_3646.pdf', 'ams_2700.pdf', 'ams_3725.pdf', 'ams_2511.pdf', 'dymclassprices.pdf'))
    slash = lambda t: dt.datetime.strptime(t, '%m/%d/%Y').date().isoformat()
    words = lambda t: dt.datetime.strptime(re.sub(r',?\s+|,', ' ', t), '%B %d %Y').date().isoformat()
    out = {}
    v = float(re.search(r'National Composite Whole\s+[\d.]+ - [\d.]+\s+(\d+\.\d\d)', chicken)[1])
    out['frangoVivo'] = dict(value=v, kg=v / 100 / LB * LIVE_US, cur='US¢', unit='lb', level='nacional', of='carcass', date=min(dt.date.today().isoformat(), slash(re.search(r'to (\d+/\d+/\d{4})', chicken)[1])))
    v = float(re.search(r'Dressed.*?Total all Grades\s+[\d,]+\s+' + num, cattle, re.S)[1])
    out['boiGordo'] = dict(value=v, kg=v / CWT, unit='cwt', level='nacional', date=slash(re.search(r'week ending \w+, (\d+/\d+/\d{4})', cattle)[1]))
    v = float(re.search(r'price\s+to\s+producers\s+for\s+Large\s+cartoned.{0,90}?\$(\d+\.\d\d)\s+per\s+dozen', re.sub(r'\s+', ' ', eggs))[1])
    out['ovo'] = dict(value=v, kg=v / (24 * 0.0283495), unit='dz', level='produtor', date=words(re.search(r'Division\s+(\w+\s+\d+,\s*\d{4})', eggs)[1]))  # large: at least 24 ounces a dozen
    row = lambda name: float(re.search(name + r'.*?(\d+\.\d\d)\s*$', hogs, re.M)[1])  # the last column: all purchases
    v, live, carcass = row('Average Net Price'), row('Average Live Wt'), row('Average Carcass Wt')
    out['suino'] = dict(value=v, kg=v / CWT * carcass / live, unit='cwt', level='nacional', of='carcass', date=words(re.search(r'Slaughter Data for \w+, (\w+ \d+, \d{4})', hogs)[1]))
    m = re.search(r'Class III Price was \$(\d+\.\d\d) per\s+hundredweight for the\s+month of (\w+) (\d{4})', milk)
    out['leite'] = dict(value=float(m[1]), kg=float(m[1]) / CWT, unit='cwt', level='minimo', date=month_end(int(m[3]), dt.datetime.strptime(m[2], '%B').month))
    return {k: {'cur': 'US$', **p} for k, p in out.items()}


def china_sales():
    """The same weekly survey as china(); cattle in the ten main provinces, eggs too. Live broilers are not in it."""
    text, date = china_text()
    find = lambda name: float(re.search(name + r'([\d.]+)元/公斤', text)[1])
    say = lambda v, level, **more: dict(value=v, kg=v, cur='¥', unit='kg', level=level, date=date, **more)
    cattle, (broiler, when) = find('主产省份活牛价格'), CHINA_BROILER
    return {'suino': say(find('全国生猪平均价格'), 'nacional'), 'ovo': say(find('主产省份鸡蛋价格'), 'provincias'), 'boiGordo': {**say(cattle, 'provincias', of='live'), 'kg': cattle / BEEF_CN},
            'leite': say(find('主产省份生鲜乳平均价格'), 'provincias'), 'frangoVivo': {**say(broiler, 'nacional'), 'date': when}}


def europe_sales(today):
    """European Commission, the same portal: the Union's weekly means, euro per 100 kg. Pigs and cattle are quoted as carcass."""
    api, day_ = 'https://www.ec.europa.eu/agrifood/api/', lambda d: d.strftime('%d/%m/%Y')
    when = f'beginDate={day_(today - dt.timedelta(days=35))}&endDate={day_(today)}&memberStateCodes=EU'
    pigs = 0.77  # carcass yield, with the head
    out, items = {}, (('frangoVivo', 'poultry', lambda x: x['productName'].startswith('Whole broiler'), LIVE_EU, 'carcass'), ('suino', 'pigmeat', lambda x: x['pigClass'] == 'Average S + E', pigs, 'carcass'),
                       ('boiGordo', 'beef', lambda x: x['productCode'] == 'AR3', 1, None), ('ovo', 'poultry/egg', lambda x: x['farmingMethod'] == 'Barn', 1, None))
    with ThreadPoolExecutor() as pool:
        pages = list(pool.map(lambda i: get(f'{api}{i[1]}/prices?{when}'), items))
    for (k, _, test, factor, of), page in zip(items, pages):
        rows = [x for x in json.loads(page) if test(x) and x['memberStateCode'].startswith('EU')]
        x = max(rows, key=lambda x: day(x['endDate']))
        v = float(x['price'][1:].replace(',', ''))
        out[k] = dict(value=v, kg=v / 100 * factor, cur='€', unit='100 kg', level='uniao', date=min(day(x['endDate']), today.isoformat()), **({'of': of} if of else {}))
    return out


def japan_sales():
    """ALIC: Tokyo wholesale, yen per kg, the latest month. Pig carcass "excellent", dairy-breed steer B-2 (both without the 8% tax they include), medium eggs."""
    import openpyxl
    out = {}
    for k, file, column, factor, of in (('suino', '3050a', 2, PORK_JP / 1.08, 'carcass'), ('boiGordo', '2060a', 24, 1 / 1.08, None), ('ovo', '6031a', 2, 1, None)):
        sheet = [list(r) for r in openpyxl.load_workbook(io.BytesIO(get(f'https://lin.alic.go.jp/alic/statis/dome/data2/j_excel/{file}.xlsx')), data_only=True).worksheets[0].iter_rows(values_only=True)]
        year = last = None
        for r in sheet:
            m = re.fullmatch(r'(?:(\d{4})年)?(\d{1,2})', str(r[0] or '').strip())
            if m and re.match(r'[A-Z][a-z]{2}', str(r[1] or '')):  # a month, not a fiscal year
                year = int(m[1]) if m[1] else year + (int(m[2]) == 1) if year else None
                v = r[column]
                if v is None and k == 'boiGordo':
                    continue
                try:
                    last = (year, int(m[2]), float(v))
                except (TypeError, ValueError):
                    pass
        y, mo, v = last
        if y is None or not 1 <= mo <= 12:
            raise ValueError(f'ALIC {file}: no month')
        out[k] = dict(kg=v * factor, cur='JPY', date=month_end(y, mo), **({'of': of} if of else {}))
    return out


def philippines_sales():
    """The same weekly report as philippines(): live broiler and medium egg at the farm, pesos."""
    text, date = philippines_text()
    first = re.search(r'Weekly Price of Broiler.*?This Week([^\n]+)', text, re.S)[1]
    v = [float(x) for x in re.findall(r'(?<![\d.-])(\d+\.\d\d)(?![\d%])', first)]  # chick, live broiler, wholesale, dressed; then egg at the farm and egg in the shop
    if len(v) < 6:
        raise ValueError(f'BAI: {first}')
    return {'frangoVivo': dict(kg=v[1], cur='PHP', date=date), 'ovo': dict(kg=v[-2] / 0.0575, cur='PHP', date=date)}


REGION = {
    'US': [('USDA', 'https://mymarketnews.ams.usda.gov/viewReport/3618')],
    'CN': [('Ministério da Agricultura da China', 'https://xmsyj.moa.gov.cn/jcyj/')],
    'EU': [('Comissão Europeia', 'https://agridata.ec.europa.eu/extensions/DataPortal/home.html')],
    'AS': [('Ministério da Agricultura da China', 'https://xmsyj.moa.gov.cn/jcyj/'), ('ALIC (Japão)', 'https://www.alic.go.jp/joho-c/joho05_000073.html'),
           ('Bureau of Animal Industry (Filipinas)', 'https://www.bai.gov.ph/Report/Livestock_Poultry'), ('FAO (Tailândia)', 'https://fpma.fao.org/')],
}
KEEP = {'EU': 40, 'AS': 120}  # days: a country's older price leaves the mean


def regions(before, brl, today, problems):
    """The United States, China, and the means of Europe and Asia: every country counts the same, whatever the number of its markets."""
    out, done = {}, {}
    with ThreadPoolExecutor() as pool:  # some of these sites are slow
        jobs = {name: pool.submit(f, *a) for name, f, *a in (('US', usa), ('CN', china), ('EU', europe, today), ('JP', japan), ('PH', philippines), ('TH', thailand),
                                                                       ('US sales', usa_sales), ('EU sales', europe_sales, today), ('JP sales', japan_sales))}
        jobs |= {name: pool.submit(lambda before, f: (before.exception(), f())[1], jobs[name[:2]], f) for name, f in (('CN sales', china_sales), ('PH sales', philippines_sales))}  # after the feed prices: the same page
    for name, job in jobs.items():
        try:
            done[name] = job.result()
        except Exception as e:
            problems.append(f'{name}: {type(e).__name__}: {e}; kept the previous prices')
    sign = {'US$': 'USD', 'US¢': 'USD', '¥': 'CNY', '€': 'EUR'}

    def one(region, news, part='prices'):  # prices of one source: checked against the previous ones, which stay when a new one is refused
        prices = {k: p for k, p in before.get(region, {}).get(part, {}).items() if 'parts' not in p}
        for k, p in news.items():
            new = {**p, 'kg': p['kg'] * brl[sign[p['cur']]]}
            if why := check(k, new, prices.get(k), today):
                problems.append(f'{region} {k}: {why}; kept the previous one')
                continue
            prices[k] = {**new, 'kg': round(new['kg'], 2), 'value': round(new['value'], 2)}
        return prices

    def average(region, news, part='prices'):  # news: {ingredient: {country: price}}
        prices = {}
        old = {k: p['parts'] for k, p in before.get(region, {}).get(part, {}).items() if 'parts' in p}
        for k in {**old, **news}:
            parts = dict(old.get(k, {}))
            for c, p in news.get(k, {}).items():
                reais = lambda x: {**x, 'kg': x['kg'] * brl[x['cur']]}
                if why := check(k, reais(p), parts.get(c) and reais(parts[c]), today):
                    problems.append(f'{region} {c} {k}: {why}; kept the previous one')
                    continue
                parts[c] = {**p, 'kg': round(p['kg'], 4)}
            parts = {c: parts[c] for c in sorted(parts) if (today - dt.date.fromisoformat(parts[c]['date'])).days <= KEEP[region]}
            if len(parts) < 2:
                continue
            kg = sum(p['kg'] * brl[p['cur']] for p in parts.values()) / len(parts)
            cur, code = ('€', 'EUR') if region == 'EU' else ('US$', 'USD')
            prices[k] = dict(kg=round(kg, 2), value=round(kg / brl[code] * 1000, 2), cur=cur, unit='t', level='paises', start=min(p['date'] for p in parts.values()), date=max(p['date'] for p in parts.values()), parts=parts)
        return prices

    out['US'], out['CN'] = one('US', done.get('US', {})), one('CN', done.get('CN', {}))
    europe_, milk = done.get('EU', ({}, None))
    out['EU'] = {**average('EU', europe_), **one('EU', {'leite': milk} if milk else {})}
    asia = {}
    for c, news in (('CN', {k: dict(kg=p['kg'], cur='CNY', date=p['date']) for k, p in done.get('CN', {}).items() if k != 'leite'}), ('JP', done.get('JP', {})), ('PH', done.get('PH', {})), ('TH', done.get('TH', {}))):
        for k, p in news.items():
            asia.setdefault(k, {})[c] = p
    out['AS'] = average('AS', asia)
    asia = {}
    for c, news in (('CN', {k: {'kg': p['kg'], 'cur': 'CNY', 'date': p['date']} for k, p in done.get('CN sales', {}).items()}), ('JP', done.get('JP sales', {})), ('PH', done.get('PH sales', {}))):
        for k, p in news.items():
            asia.setdefault(k, {})[c] = {f: p[f] for f in ('kg', 'cur', 'date')}
    sales = {**{r: one(r, done.get(r + ' sales', {}), 'sales') for r in ('US', 'CN', 'EU')}, 'AS': average('AS', asia, 'sales')}
    return {r: {'sources': [dict(name=n, url=u) for n, u in REGION[r]], 'prices': p, 'sales': sales[r]} for r, p in out.items() if {'milho', 'fareloSoja'} <= p.keys()}


def check(key, new, old, today):
    lo, hi = LIMITS[key]
    if not lo <= new['kg'] <= hi:
        return f"{new['kg']:.3f} R$/kg is outside {lo} to {hi}"
    if new['date'] > (today + dt.timedelta(days=7)).isoformat():
        return f"date {new['date']} is in the future"
    if old and new['date'] < old['date']:
        return f"date {new['date']} is older than the one kept, {old['date']}"
    # after a long silence prices may really have moved: only a recent reading is compared
    if old and dt.date.fromisoformat(new['date']) - dt.date.fromisoformat(old['date']) <= dt.timedelta(days=45) and abs(new['kg'] / old['kg'] - 1) > JUMP:
        return f"changed from {old['kg']} to {new['kg']:.3f} R$/kg"
    return None


def main():
    today = dt.date.today()
    file = json.loads(OUT.read_text('utf-8')) if OUT.exists() else {}
    before, abroad, world = file.get('states', {}), file.get('imported', {}), file.get('world', {})
    real = lambda uf: {k: p for k, p in before.get(uf, {}).get('prices', {}).items() if p['level'] != 'estimativa'}
    states, problems = {}, []
    for uf, (read, source, url) in STATES.items():
        prices = real(uf)
        try:
            for key, new in read().items():
                if why := check(key, new, prices.get(key), today):
                    problems.append(f'{uf} {key}: {why}; kept the previous one')
                    continue
                prices[key] = {**new, 'kg': round(new['kg'], 2), 'value': round(new['value'], 2)}
        except Exception as e:  # one source out of the air does not stop the others
            problems.append(f'{uf}: {type(e).__name__}: {e}; kept the previous prices')
        if {'milho', 'fareloSoja'} <= prices.keys():
            states[uf] = {'source': source, 'url': url, 'prices': prices}
    try:
        for uf, prices in estimate(states['PR']['prices'], states['MT']['prices'], states['PR']['prices']['milhoProdutor']['value']).items():
            if uf in states:  # only what its source does not have
                states[uf]['prices'] = {**prices, **states[uf]['prices']}
            else:
                states[uf] = {'estimate': True, 'source': 'Deral/SEAB-PR, Imea, Conab', 'url': STATES['PR'][2], 'prices': prices}
    except Exception as e:
        problems.append(f'estimates: {type(e).__name__}: {e}; kept the previous ones')
        states = {**{uf: s for uf, s in before.items() if s.get('estimate')}, **states}
    try:
        brl, fx_date = exchange()
        world = {'dollar': round(brl['USD'], 2), 'fx': fx_date, 'regions': regions(world.get('regions', {}), brl, today, problems)}
    except Exception as e:
        brl = None
        problems.append(f'other countries: {type(e).__name__}: {e}; kept the previous prices')
    try:
        if not brl:
            raise ValueError('no exchange rates')
        rates, news = imported(today, brl, fx_date)
        prices = dict(abroad.get('prices', {}))
        for key, new in news.items():
            if key in LIMITS and (why := check(key, new, prices.get(key), today)):
                problems.append(f'imported {key}: {why}; kept the previous one')
                continue
            prices[key] = {**new, 'kg': round(new['kg'], 2 if new['kg'] < 10 else 1 if new['kg'] < 100 else 0), 'value': round(new['value'], 2)}
        abroad = {'source': 'Comex Stat/MDIC, chinafeed.com.cn, boyar.cn, Mysteel, kekuang.cn', 'url': 'https://comexstat.mdic.gov.br/', **rates, 'prices': prices}
    except Exception as e:
        problems.append(f'imported: {type(e).__name__}: {e}; kept the previous prices')
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps({'checked': today.isoformat(), 'states': states, 'imported': abroad, 'world': world}, ensure_ascii=False, indent=1) + '\n', 'utf-8')
    for uf, s in states.items():
        print(uf, '(estimate)' if s.get('estimate') else '', ', '.join(f"{k} {p['kg']} ({p['date']})" for k, p in s['prices'].items()))
    print('imported', ', '.join(f"{k} {p['kg']} ({p['date']})" for k, p in abroad.get('prices', {}).items()))
    for r, x in world.get('regions', {}).items():
        for part in ('prices', 'sales'):
            print(r, part, ', '.join(f"{k} {p['kg']} ({p['date']}{', ' + ' '.join(p['parts']) if 'parts' in p else ''})" for k, p in x.get(part, {}).items()))
    for p in problems:
        print(f'::error::{p}')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
