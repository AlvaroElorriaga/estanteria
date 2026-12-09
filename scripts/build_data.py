"""Genera public/data/*.json a partir de Natural Earth, world-countries, GeoNames (all-the-cities) y la lista UNESCO.
Uso: python3 build_data.py <ne50.geojson> <countries.json> <cities_all.json> <unesco.json> <salida>"""
import json, sys, math
ne_p, wc_p, ci_p, un_p, out = sys.argv[1:6]
ne = json.load(open(ne_p)); wc = json.load(open(wc_p)); cities = json.load(open(ci_p)); unesco = json.load(open(un_p))

codes = {c['cca3']: c for c in wc}
MANUAL = {'SOL': 'SOM', 'CYN': 'CYP', 'KOS': 'UNK', 'KAS': 'IND'}
COUNTED = {c['cca3'] for c in wc if c['unMember']} | {'PSE'}
assert len(COUNTED) == 195, len(COUNTED)

def continent(c):
    r, s = c['region'], c.get('subregion', '')
    if r == 'Americas': return 'América del Sur' if s == 'South America' else 'América del Norte'
    return {'Europe': 'Europa', 'Asia': 'Asia', 'Africa': 'África', 'Oceania': 'Oceanía', 'Antarctic': 'Antártida'}.get(r, r)

# ---------- geometría ----------
def dp(pts, eps):
    if len(pts) < 4: return pts
    keep = [False] * len(pts); keep[0] = keep[-1] = True; stack = [(0, len(pts) - 1)]
    while stack:
        a, b = stack.pop(); ax, ay = pts[a]; bx, by = pts[b]; dx, dy = bx - ax, by - ay; L = math.hypot(dx, dy) or 1e-12
        best, bi = 0, -1
        for i in range(a + 1, b):
            px, py = pts[i]; d = abs(dy * px - dx * py + bx * ay - by * ax) / L
            if d > best: best, bi = d, i
        if best > eps: keep[bi] = True; stack += [(a, bi), (bi, b)]
    return [p for p, k in zip(pts, keep) if k]

# Regiones de ultramar que Natural Earth pega al país (la Guayana Francesa salía como Francia):
# se separan como territorios propios, que no suman al %.
OVERSEAS = {'FRA': ['GUF', 'GLP', 'MTQ', 'REU', 'MYT'], 'NLD': ['BES'], 'NOR': ['SJM']}
def overseas(code, ring):
    if code not in OVERSEAS: return code
    x = sum(p[0] for p in ring) / len(ring); y = sum(p[1] for p in ring) / len(ring)
    la, lo = codes[code]['latlng']
    if math.hypot(x - lo, y - la) < 15: return code
    best = min(OVERSEAS[code], key=lambda t: math.hypot(x - codes[t]['latlng'][1], y - codes[t]['latlng'][0]))
    t = codes[best]['latlng']
    return best if math.hypot(x - t[1], y - t[0]) < 6 else code

shapes = {}
for f in ne['features']:
    p = f['properties']
    code = MANUAL.get(p['ADM0_A3']) or next((i for i in (p.get('ISO_A3'), p.get('ISO_A3_EH'), p.get('ADM0_A3')) if i in codes), None)
    if not code or code == 'ATA': continue
    g = f['geometry']; polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    for poly in polys:
        r0 = poly[0]; m = len(r0) // 2
        ring = dp(r0[:m + 1], 0.05)[:-1] + dp(r0[m:], 0.05)
        if len(ring) < 4: continue
        shapes.setdefault(overseas(code, ring), []).append([[round(x, 2), round(y, 2)] for x, y in ring])

def inside(ring, x, y):
    ins = False; j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i]; xj, yj = ring[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi: ins = not ins
        j = i
    return ins
bbox = {}
for code, rings in shapes.items():
    bbox[code] = [(min(p[0] for p in r), max(p[0] for p in r), min(p[1] for p in r), max(p[1] for p in r), r) for r in rings]
def country_at(x, y):
    for code, rs in bbox.items():
        for x0, x1, y0, y1, r in rs:
            if x0 <= x <= x1 and y0 <= y <= y1 and inside(r, x, y): return code
    return None

# ---------- puntos del mapa (rejilla de 1°) ----------
STEP = 1.0; dots = []; with_dots = set()
lat = 83.5
while lat > -56:
    lon = -179.5
    while lon < 180:
        c = country_at(lon, lat)
        if c: dots.append([round(lon, 1), round(lat, 1), c]); with_dots.add(c)
        lon += STEP
    lat -= STEP

# ---------- países y territorios ----------
countries = []
for code, c in codes.items():
    if code not in shapes and code != 'ATA' and code not in COUNTED: continue
    la, lo = c['latlng']
    countries.append({'code': code, 'cc2': c['cca2'], 'name': c['translations']['spa']['common'],
                      'cont': continent(c), 'counted': code in COUNTED, 'lat': la, 'lon': lo,
                      'area': c.get('area', 0), 'borders': c.get('borders', [])})
    if code not in with_dots: dots.append([round(lo, 1), round(la, 1), code])
countries.sort(key=lambda x: x['name'])
cc2to3 = {c['cc2']: c['code'] for c in countries}

# ---------- ciudades ----------
ES = json.load(open(__file__.replace('build_data.py', 'exonimos.json')))
out_c = []
for c in cities:
    if not (c.get('pop', 0) >= 5000 or c.get('fc') == 'PPLC'): continue
    code = cc2to3.get(c.get('country'))
    if not code: continue
    name = c['name']; es = ES.get(f"{name}|{c['country']}") or ES.get(name)
    row = [es or name, code, round(c['lat'], 3), round(c['lon'], 3), c.get('pop', 0)]
    if es and es != name: row.append(name)
    out_c.append(row)
out_c.sort(key=lambda r: -r[4])
# Islas, regiones y lugares (Menorca, Toscana, Machu Picchu…): van delante, con población -1 y su tipo
REG = json.load(open(__file__.replace('build_data.py', 'regiones.json')))
out_c = [[n, cc2to3[cc], la, lo, -1, '', kind] for n, cc, la, lo, kind in REG] + out_c

# ---------- UNESCO ----------
ES_U = json.load(open(__file__.replace('build_data.py', 'unesco_es.json')))
UN_FIX = {'1220': 'ISR', '1223': 'MYS', '1339': 'MHL'}  # puntos en la costa que caían en el vecino
sites = []
for f in unesco['features']:
    p = f['properties']; lo, la = f['geometry']['coordinates']
    code = UN_FIX.get(p['id']) or country_at(lo, la)
    if not code:  # punto en el mar o en la costa: el país con la costa más cercana
        code = min(((k, (q[0] - lo) ** 2 + (q[1] - la) ** 2) for k, rs in shapes.items() for r in rs for q in r), key=lambda t: t[1])[0]
    sites.append({'id': 'u' + p['id'], 'name': ES_U.get(p['id'], p['name']), 'en': p['name'], 'code': code,
                  'lat': round(la, 4), 'lon': round(lo, 4), 'cat': p['category']})

def dump(name, obj):
    s = json.dumps(obj, ensure_ascii=False, separators=(',', ':'))
    open(f'{out}/{name}', 'w').write(s); print(name, len(s) // 1024, 'KB')
dump('countries.json', countries)
dump('shapes.json', shapes)
dump('dots.json', dots)
dump('cities.json', out_c)
dump('unesco.json', sites)
print(len(countries), 'países/territorios,', sum(c['counted'] for c in countries), 'cuentan;', len(dots), 'puntos;', len(out_c), 'ciudades;', len(sites), 'UNESCO')
