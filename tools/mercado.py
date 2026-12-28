#!/usr/bin/env python3
"""Market prices by state for the "Preços de mercado" window: reads the public sources and writes dados/mercado.json.

The PPO site (ppo-otimizacao.github.io) reads the same file: suino, boiGordo and ovo are there for it. Keep the names and the units.
Run every week by .github/workflows/mercado.yml; by hand: python3 tools/mercado.py (needs xlrd, see tools/mercado-requirements.txt; on a Mac, SSL_CERT_FILE=/etc/ssl/cert.pem).
The states with both corn and soybean meal from an open source are read; the others are estimated from them (see estimate). A source that fails, or a price that looks wrong,
keeps what the file already had (with its own date) and the program ends with an error, so that the run is reported as failed.
"""
import datetime as dt, html, json, pathlib, re, sys, urllib.request

OUT = pathlib.Path(__file__).resolve().parent.parent / 'dados' / 'mercado.json'
LIMITS = {  # R$/kg: anything outside is a reading error, not a price
    'milho': (0.3, 3), 'milhoProdutor': (0.3, 3), 'fareloSoja': (0.8, 6), 'oleoSoja': (2, 18), 'sojaGrao': (0.8, 6), 'trigo': (0.4, 4), 'cascaSoja': (0.3, 4),
    'frangoVivo': (2, 15), 'leite': (0.8, 8), 'suino': (2, 15), 'boiGordo': (10, 50), 'ovo': (2, 20),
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


def imported(today):
    """International references for the three supplements' pages. Estimates: the price abroad in R$, plus COMEX's or CHINA's factor."""
    fx = json.loads(get('https://api.frankfurter.dev/v1/latest?base=USD&symbols=BRL,CNY'))  # the European Central Bank's reference rates
    dollar, yuan = fx['rates']['BRL'], fx['rates']['BRL'] / fx['rates']['CNY']
    if not (3 < dollar < 10 and 0.4 < yuan < 1.6):
        raise ValueError(f'exchange rates: {fx}')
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
    return {'dollar': round(dollar, 2), 'fx': fx['date']}, out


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
    before, abroad = file.get('states', {}), file.get('imported', {})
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
        rates, news = imported(today)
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
    OUT.write_text(json.dumps({'checked': today.isoformat(), 'states': states, 'imported': abroad}, ensure_ascii=False, indent=1) + '\n', 'utf-8')
    for uf, s in states.items():
        print(uf, '(estimate)' if s.get('estimate') else '', ', '.join(f"{k} {p['kg']} ({p['date']})" for k, p in s['prices'].items()))
    print('imported', ', '.join(f"{k} {p['kg']} ({p['date']})" for k, p in abroad.get('prices', {}).items()))
    for p in problems:
        print(f'::error::{p}')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
