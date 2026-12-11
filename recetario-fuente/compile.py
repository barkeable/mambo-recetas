"""Compile recipes/*.txt (compact format) into recipes.json and check every recipe.

Format
## Name
@ col type 4p 30m 160k F/C/P devs allergens|-  [~ note]
> 600 g calabacín | 1 cebolla | 2 dientes de ajo | sal
m 5s - v5: text            Mambo: time temp|- speed [accessory]
f 12m 180 [programa]: text Freidora
o 8m P100|P80|P50|P30|P10|G|C-1|C-2: text
g 6m 200|180|150 cerrada|abierta: text
t 5m: text                 You
w 30m: text                Rest
"""
import json, re, sys, glob, os, unicodedata

COLS = ['clasicos', 'espana', 'inter', 'chefs', 'street', 'francia']
TYPES = ['carne', 'pescado', 'verdura', 'arroz', 'legumbre', 'sopa', 'masa', 'postre', 'salsa', 'bebida']
ALG = ['gluten', 'lacteos', 'huevo', 'frutos_secos', 'cacahuete', 'soja', 'pescado', 'marisco', 'moluscos', 'apio', 'mostaza', 'sesamo', 'sulfitos', 'altramuz']
ACC = ['mariposa', 'mambomix', 'cestillo', 'vaporera']
OVEN = ['P100', 'P80', 'P50', 'P30', 'P10', 'G', 'C-1', 'C-2']
FRY_PROG = ['patatas', 'pollo', 'filete', 'pescado', 'postre', 'pizza', 'nuggets', 'verduras', 'gambas', 'bacon']

def norm(x):
    return unicodedata.normalize('NFD', x.lower()).encode('ascii', 'ignore').decode()

# allergen keyword hints (ingredient text, normalised) -> allergen that should be declared
HINTS = [
    (r'\bharina(?! de (garbanzo|arroz|maiz|almendra|coco|almortas|trigo sarraceno|castana|yuca|tapioca|quinoa|teff))|\bpan\b|pan rallado|\bpasta\b(?! de (curry|tamarindo|miso|sesamo|cacahuete|aceitunas|tomate|anchoas|chile|gochujang|guindilla|ajo|jengibre|pimiento|achiote|aji|habas|cardamomo|laksa|curri|rendang|cacao|judia|judia roja))|espagueti|macarron|tallarin|lasana|fideo(?!s? de (arroz|soja|cristal|judia|boniato|konjac|chocolate))|cuscus|bulgur|cebada|\bcenteno|espelta|galleta|bizcocho|hojaldre|masa (quebrada|brisa|de pizza|de empanadilla)|obleas|tortillas? de trigo|levadura de cerveza|cerveza|seitan|panko|brioche|pita|baguette|picatostes|croissant|\bnoodles? de trigo|udon|ramen|gyoza|wonton|\bsemola\b', 'gluten'),
    (r'\bleche\b(?! de (coco|almendra|avena|soja|arroz))|nata|mantequilla|\bqueso|quesito|yogur|parmesano|mozzarella|ricotta|mascarpone|requeson|bechamel|crema agria|creme fraiche|ghee|leche condensada|leche evaporada|burrata|feta|gruyere|emmental|cheddar|brie|camembert|roquefort|comte|paneer|kefir|helado|dulce de leche|suero', 'lacteos'),
    (r'\bhuevo|yema|clara|mayonesa|alioli', 'huevo'),
    (r'almendra|avellana|nuez(?! moscada)|nueces|pistacho|anacardo|\bpinon|macadamia|pecana|praline|nutella|turron|mazapan|frangipane|pesto', 'frutos_secos'),
    (r'cacahuete|mani\b|crema de cacahuete', 'cacahuete'),
    (r'\bsoja|salsa de soja|tofu|edamame|miso|\btamari\b|tempeh', 'soja'),
    (r'merluza|bacalao|salmon|atun|bonito|sardina|anchoa|boqueron|dorada|lubina|rape|rodaballo|caballa|trucha|lenguado|pescado|salsa de pescado|surimi|panga|\bmero\b|cazon|pez espada|emperador|arenque|abadejo|tilapia|bacaladilla|corvina|besugo', 'pescado'),
    (r'gamba|langostino|cigala|bogavante|langosta|cangrejo|necora|centolla|carabinero|quisquilla|camaron', 'marisco'),
    (r'mejillon|almeja|berberecho|calamar|sepia|pulpo|chipiron|vieira|ostra|navaja|caracol|choco\b|puntilla', 'moluscos'),
    (r'\bapio', 'apio'),
    (r'mostaza', 'mostaza'),
    (r'sesamo|tahini|tahin\b|ajonjoli', 'sesamo'),
    (r'\bvino|vinagre de vino|jerez|oporto|cava\b|vermut|sidra|brandy|cognac|conac|vinagre balsamico|vinagre de jerez|mostaza', 'sulfitos'),
    (r'altramuz', 'altramuz'),
]

def parse_time(t):
    t = t.strip()
    m = re.fullmatch(r'(\d+)d', t)
    if m:
        return int(m.group(1)) * 86400
    m = re.fullmatch(r'(\d+)h(\d+)?', t)
    if m:
        return int(m.group(1)) * 3600 + int(m.group(2) or 0) * 60
    m = re.fullmatch(r'(\d+)m(\d+)?s?', t)
    if m:
        return int(m.group(1)) * 60 + int(m.group(2) or 0)
    m = re.fullmatch(r'(\d+)s', t)
    if m:
        return int(m.group(1))
    raise ValueError('time ' + t)

UNITS = ['g', 'kg', 'ml', 'l', 'cda', 'cdas', 'cdta', 'cdtas', 'ud', 'uds', 'diente', 'dientes', 'pizca', 'pizcas', 'lata', 'latas', 'sobre', 'sobres', 'rama', 'ramas', 'hoja', 'hojas', 'loncha', 'lonchas', 'rebanada', 'rebanadas', 'vaso', 'vasos', 'manojo', 'bote', 'botes', 'chorro', 'puñado', 'trozo', 'trozos', 'cabeza', 'tallo', 'tallos', 'filete', 'filetes', 'muslo', 'muslos', 'pechuga', 'pechugas', 'placa', 'placas', 'bola', 'bolas', 'cubito', 'cubitos', 'tableta', 'lámina', 'láminas', 'gotas']

def parse_ing(x):
    x = x.strip()
    m = re.fullmatch(r'(\d+(?:[.,]\d+)?|\d+/\d+)\s+(\S+)\s+(.*)', x)
    if m and m.group(2) in UNITS:
        q = m.group(1)
        q = eval(q) if '/' in q else float(q.replace(',', '.'))
        return [m.group(3), q, m.group(2)]
    m = re.fullmatch(r'(\d+(?:[.,]\d+)?|\d+/\d+)\s+(.*)', x)
    if m:
        q = m.group(1)
        q = eval(q) if '/' in q else float(q.replace(',', '.'))
        return [m.group(2), q, 'ud']
    return [x, None, '']

def grams(ing):
    n, q, u = ing
    if q is None:
        return 0
    return {'g': q, 'kg': q * 1000, 'ml': q, 'l': q * 1000, 'cda': q * 12, 'cdas': q * 12, 'cdta': q * 4, 'cdtas': q * 4, 'vaso': q * 200, 'vasos': q * 200, 'lata': q * 400, 'latas': q * 400, 'bote': q * 400, 'botes': q * 400}.get(u, 0)

def parse_file(path):
    out, cur = [], None
    for ln, raw in enumerate(open(path, encoding='utf-8'), 1):
        line = raw.rstrip('\n')
        if not line.strip() or line.startswith('#!'):
            continue
        try:
            if line.startswith('## '):
                cur = {'n': line[3:].strip(), 'steps': [], 'ings': [], 'src': f'{os.path.basename(path)}:{ln}'}
                out.append(cur)
            elif line.startswith('@ '):
                body, _, note = line[2:].partition('~')
                p = body.split()
                cur.update(col=p[0], type=p[1], serv=int(p[2].rstrip('p')), min=round(parse_time(p[3]) / 60), kcal=int(p[4].rstrip('k')),
                           mac=[float(v) for v in p[5].split('/')], dev='' if p[6] == '-' else p[6], alg=[] if p[7] == '-' else p[7].split(','), note=note.strip())
            elif line.startswith('> '):
                cur['ings'] += [parse_ing(x) for x in line[2:].split('|') if x.strip()]
            elif line[:2] in ('m ', 'f ', 'o ', 'g ', 't ', 'w '):
                head, _, text = line.partition(':')
                p = head.split()
                st = {'d': p[0], 's': parse_time(p[1]), 'x': text.strip()}
                if p[0] == 'm':
                    st['temp'] = None if p[2] == '-' else int(p[2]); st['v'] = p[3]; st['acc'] = p[4] if len(p) > 4 else ''
                elif p[0] == 'f':
                    st['temp'] = int(p[2]); st['prog'] = p[3] if len(p) > 3 else ''
                elif p[0] == 'o':
                    st['mode'] = p[2]
                elif p[0] == 'g':
                    st['temp'] = p[2]; st['pos'] = p[3]
                cur['steps'].append(st)
            elif line.startswith('* '):
                cur['tip'] = line[2:].strip()
            else:
                raise ValueError('unknown line')
        except Exception as e:
            raise SystemExit(f'{path}:{ln}: {e}: {line}')
    return out

def check(r):
    w = []
    if r['col'] not in COLS: w.append('col ' + r['col'])
    if r['type'] not in TYPES: w.append('type ' + r['type'])
    for a in r['alg']:
        if a not in ALG: w.append('alg ' + a)
    F, C, P = r['mac']; k = 9 * F + 4 * C + 4 * P
    if abs(k - r['kcal']) > max(25, 0.12 * r['kcal']): w.append(f'kcal {r["kcal"]} vs macros {round(k)}')
    used = ''.join(sorted(set(s['d'] for s in r['steps'] if s['d'] in 'mfog')))
    if set(used) != set(r['dev']): w.append(f'devs {r["dev"]} vs steps {used}')
    if not r['steps']: w.append('no steps')
    if len(r['ings']) < 1: w.append('few ings')
    for s in r['steps']:
        if s['d'] == 'm':
            if s['temp'] is not None and not (37 <= s['temp'] <= 120): w.append('mambo temp ' + str(s['temp']))
            v = s['v']
            if not re.fullmatch(r'v(10|[0-9])|turbo|v\d-\d+', v): w.append('speed ' + v)
            vn = 11 if v == 'turbo' else int(re.findall(r'\d+', v)[-1])
            if s['acc'] and s['acc'] not in ACC: w.append('acc ' + s['acc'])
            if s['acc'] == 'mariposa' and vn > 4: w.append('mariposa > v4')
            if s['acc'] == 'mambomix' and vn > 3: w.append('mambomix > v3')
            if s['acc'] == 'vaporera' and s['temp'] != 120: w.append('vaporera needs 120')
            if v == 'turbo' and s['temp'] is not None and s['temp'] > 60: w.append('turbo hot')
            if vn >= 7 and s['temp'] is not None and s['temp'] > 90: w.append('high speed hot')
            if s['s'] > 12 * 3600: w.append('mambo > 12h')
        elif s['d'] == 'f':
            if not (70 <= s['temp'] <= 200): w.append('fry temp ' + str(s['temp']))
            if s['prog'] and s['prog'] not in FRY_PROG: w.append('fry prog ' + s['prog'])
            if s['s'] > 60 * 60: w.append('fry > 60 min')
        elif s['d'] == 'o':
            if s['mode'] not in OVEN: w.append('oven mode ' + s['mode'])
            if s['s'] > 95 * 60: w.append('oven > 95 min')
        elif s['d'] == 'g':
            if s['temp'] not in ('150', '180', '200', 'max', 'medio', 'bajo'): w.append('grill temp ' + s['temp'])
            if s['pos'] not in ('cerrada', 'abierta'): w.append('grill pos ' + s['pos'])
    ings = [norm(i[0]) for i in r['ings']]
    for rx, a in HINTS:
        hit = any(re.search(rx, x) and not (a == 'gluten' and 'sin gluten' in x) and not (a == 'lacteos' and 'sin lactosa' in x and False) for x in ings)
        if hit and a not in r['alg']:
            w.append('allergen? ' + a)
    tot = sum(grams(i) for i in r['ings'] if not norm(i[0]).startswith('agua'))
    if r['dev'] == 'm' and tot > 2700: w.append(f'mambo load {round(tot)} g')
    act = sum(s['s'] for s in r['steps'] if s['d'] != 'w') / 60
    if act > r['min'] * 1.6 + 10: w.append(f'steps {round(act)} min > total {r["min"]}')
    return w

def slug(n):
    return re.sub(r'[^a-z0-9]+', '-', norm(n)).strip('-')

def main():
    base = os.path.dirname(os.path.abspath(__file__))
    files = sorted(glob.glob(os.path.join(base, 'recipes', '*.txt')))
    allr, seen, bad = [], {}, 0
    for f in files:
        for r in parse_file(f):
            k = norm(r['n'])
            if k in seen:
                print(f'DUP {r["n"]} ({r["src"]} and {seen[k]})'); bad += 1
            seen[k] = r['src']
            w = check(r)
            if w:
                bad += 1; print(f'{r["src"]} {r["n"]}: ' + '; '.join(w))
            r['id'] = slug(r['n'])
            allr.append(r)
    by = {}
    for r in allr:
        by[r['col']] = by.get(r['col'], 0) + 1
    json.dump(allr, open(os.path.join(base, 'recipes.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    print('recipes', len(allr), by, 'issues', bad)

if __name__ == '__main__':
    main()
