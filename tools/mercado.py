#!/usr/bin/env python3
"""Market prices by state for the "Preços de mercado" window: reads the public sources and writes dados/mercado.json.

Run every week by .github/workflows/mercado.yml; by hand: python3 tools/mercado.py (needs xlrd, see tools/mercado-requirements.txt; on a Mac, SSL_CERT_FILE=/etc/ssl/cert.pem).
Only states with both corn and soybean meal from an open source are here. A source that fails, or a price that looks wrong,
keeps what the file already had (with its own date) and the program ends with an error, so that the run is reported as failed.
"""
import datetime as dt, html, json, pathlib, re, sys, urllib.request

OUT = pathlib.Path(__file__).resolve().parent.parent / 'dados' / 'mercado.json'
LIMITS = {  # R$/kg: anything outside is a reading error, not a price
    'milho': (0.3, 3), 'fareloSoja': (0.8, 6), 'oleoSoja': (2, 18), 'sojaGrao': (0.8, 6), 'trigo': (0.4, 4), 'cascaSoja': (0.3, 4),
    'frangoVivo': (2, 15), 'leite': (0.8, 8),
}
JUMP = 0.35  # a change larger than this since the last reading (a week or so) needs a person to look at it


def get(url):
    req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 (compatible; market price reader)'})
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
                                 'Frango vivo': ('frangoVivo', 'kg', 1), 'Leite *': ('leite', 'litro', 1.03)}),  # 1.03 kg per litre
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
    """Imea: the state's mean, as in the indicators on its site."""
    out = {}
    for chain, ids in {4: {'705907228083486720': ('fareloSoja', 'R$/t', 't', 1000, 'industria'), '705907578567917568': ('oleoSoja', 'R$/t', 't', 1000, 'industria'),
                           '708192508838936580': ('sojaGrao', 'R$/sc', '60 kg', 60, 'disponivel')},
                       3: {'708192508838936581': ('milho', 'R$/sc', '60 kg', 60, 'disponivel')}}.items():
        rows = json.loads(get(f'https://api1.imea.com.br/api/v2/mobile/cadeias/{chain}/cotacoes'))
        for i, (key, sigla, unit, kg, level) in ids.items():
            hits = [x for x in rows if x['IndicadorFinalId'] == i and x['Localidade'].strip() == 'Mato Grosso' and x['Valor'] and x['UnidadeSigla'] == sigla]
            x = max(hits, key=lambda y: y['DataPublicacao'])
            out[key] = dict(kg=x['Valor'] / kg, value=x['Valor'], unit=unit, level=level, date=x['DataPublicacao'][:10])
    return out


def rio_grande_do_sul():
    """ACSURS, the state's pig farmers' association: weekly survey."""
    page = get('https://acsurs.com.br/mercado/').decode('utf-8')
    box = re.search(r'<div class="cotacao-semanal">(.*?)Ver anteriores', page, re.S)[1]
    text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', box)))
    date = day(re.search(r'semana (\d\d/\d\d/\d{4})', text)[1])
    out = {}
    for key, pattern, unit, kg in (('milho', r'Milho Saca', '60 kg', 60), ('fareloSoja', r'Farelo de soja à vista tonelada', 't', 1000), ('cascaSoja', r'Casquinha de soja à vista tonelada', 't', 1000)):
        v = float(re.search(pattern + r' R\$ ([\d.]+,\d\d)', text)[1].replace('.', '').replace(',', '.'))
        out[key] = dict(kg=v / kg, value=v, unit=unit, level='pesquisa', date=date)
    return out


STATES = {
    'PR': (parana, 'Deral/SEAB-PR', 'https://www.agricultura.pr.gov.br/deral/precos'),
    'MT': (mato_grosso, 'Imea', 'https://www.imea.com.br/imea-site/indicador-soja'),
    'RS': (rio_grande_do_sul, 'ACSURS', 'https://acsurs.com.br/mercado/'),
}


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
    before = json.loads(OUT.read_text('utf-8'))['states'] if OUT.exists() else {}
    states, problems = {}, []
    for uf, (read, source, url) in STATES.items():
        prices = dict(before.get(uf, {}).get('prices', {}))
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
    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(json.dumps({'checked': today.isoformat(), 'states': states}, ensure_ascii=False, indent=1) + '\n', 'utf-8')
    for uf, s in states.items():
        print(uf, ', '.join(f"{k} {p['kg']} ({p['date']})" for k, p in s['prices'].items()))
    for p in problems:
        print(f'::error::{p}')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
