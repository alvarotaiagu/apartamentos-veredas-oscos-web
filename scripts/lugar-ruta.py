# «Del monte al mar» · de la casa a la Playa de las Catedrales por la carretera real, y el límite de la Reserva.
# Salida: data/lugar-ruta.json   (contrato del ENCARGO: destino, km, minutos, fuente, hitos, reserva_biosfera)
#         data/lugar-reserva.json (el límite de la Reserva de la Biosfera, simplificado, para el 3D y el plan B)
#
#   casa      data/lugar-casa.json (scripts/lugar-casa.py)
#   destino   el punto de información «Praia das Catedrais» de OpenStreetMap (node 702278473), en la bajada a la
#             playa, junto al aparcamiento gratuito
#   ruta      OSRM (perfil de coche, datos de OSM) adelgazada; cota del MDT (IGN) suavizada; km medido sobre la
#             geometría COMPLETA de OSRM
#   hitos     sitios con nombre de OSM elegidos a mano (abajo, HITOS) y colocados por proyección sobre la carretera;
#             el cruce del Eo, por corte de la carretera con el río de OSM
#   reserva   relación 9714945 de OSM «Reserva da Biosfera Río Eo, Oscos e Terras de Burón» (ODbL; su etiqueta
#             source: IET de la Xunta y MITECO). Comprobada contra los 14 concellos/concejos que la forman (también
#             de OSM): ver LUGAR.md. El WMS oficial del MITECO (wms.mapama.gob.es/sig/Biodiversidad/MAB) daba error.
#
# Uso: python -I -X utf8 scripts/lugar-ruta.py
import json, math, runpy, time, pathlib, xml.etree.ElementTree as ET
import urllib.request, urllib.parse
import numpy as np

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
CACHE, DATA, bajar, altura_geo, haversine = C['CACHE'], C['DATA'], C['bajar'], C['altura_geo'], C['haversine']

casa = json.loads((DATA / 'lugar-casa.json').read_text(encoding='utf-8'))
LA0, LO0 = casa['lat'], casa['lon']
DEST = dict(nombre='Playa de las Catedrales', lat=43.553162, lon=-7.157338, osm='node/702278473',
            detalle='Praia das Catedrais (Ribadeo): la bajada a la playa, junto al aparcamiento')

# ------------------------------------------------------------------ OSRM
url = (f"https://router.project-osrm.org/route/v1/driving/{LO0:.6f},{LA0:.6f};{DEST['lon']:.6f},{DEST['lat']:.6f}"
       '?overview=full&geometries=geojson&steps=true&annotations=distance,duration&alternatives=true')
osrm = json.loads(bajar(url, CACHE / 'osrm-catedrales.json', minimo=500))
assert osrm['code'] == 'Ok'
ruta = osrm['routes'][0]
G = np.array(ruta['geometry']['coordinates'])                     # lon, lat
KM = np.concatenate([[0], np.cumsum(haversine(G[:-1, 1], G[:-1, 0], G[1:, 1], G[1:, 0]))]) / 1000
print(f"OSRM: {ruta['distance'] / 1000:.3f} km · {ruta['duration'] / 60:.1f} min · {len(G)} puntos · suma {KM[-1]:.3f} km · "
      f"enganche casa {osrm['waypoints'][0]['distance']:.0f} m, destino {osrm['waypoints'][1]['distance']:.0f} m · "
      f"alternativa: {osrm['routes'][1]['distance'] / 1000:.1f} km, {osrm['routes'][1]['duration'] / 60:.0f} min" if len(osrm['routes']) > 1 else '')

# cotas (MDT05 en la casa y en Las Catedrales, MDT25 en el resto): el MDT es el suelo desnudo (en los puentes da el
# fondo del río): se suaviza ±50 m
dens = np.arange(0, KM[-1], 0.01)
dla = np.interp(dens, KM, G[:, 1]); dlo = np.interp(dens, KM, G[:, 0])
dh = np.maximum(altura_geo(dla, dlo), 0)
dhs = np.convolve(np.pad(dh, 5, mode='edge'), np.ones(11) / 11, mode='valid')
cota_en = lambda km: float(np.interp(km, dens, dhs))

kx = 111320 * math.cos(math.radians(LA0))
XY = np.stack([(G[:, 0] - LO0) * kx, (LA0 - G[:, 1]) * 110950], 1)


def dp(P, eps):
    keep = np.zeros(len(P), bool); keep[0] = keep[-1] = True; pila = [(0, len(P) - 1)]
    while pila:
        a, b = pila.pop()
        if b <= a + 1: continue
        ab = P[b] - P[a]; L = np.hypot(*ab)
        d = np.abs(ab[0] * (P[a + 1:b, 1] - P[a, 1]) - ab[1] * (P[a + 1:b, 0] - P[a, 0])) / L if L > 0 else np.hypot(*(P[a + 1:b] - P[a]).T)
        i = int(d.argmax())
        if d[i] > eps:
            keep[a + 1 + i] = True; pila += [(a, a + 1 + i), (a + 1 + i, b)]
    return keep


keep = dp(XY, 3.0)
kms = [float(KM[i]) for i in np.flatnonzero(keep)]
todos = [kms[0]]
for k0, k1 in zip(kms[:-1], kms[1:]):                              # ningún tramo de más de 200 m
    n = int(math.ceil((k1 - k0) / 0.2)); todos += [k0 + (k1 - k0) * (i + 1) / n for i in range(n)]
lat_en = lambda km: float(np.interp(km, KM, G[:, 1])); lon_en = lambda km: float(np.interp(km, KM, G[:, 0]))
RUTA = [[round(lon_en(k), 6), round(lat_en(k), 6), round(cota_en(k), 1), round(k, 3)] for k in todos]
suma = sum(float(haversine(a[1], a[0], b[1], b[0])) for a, b in zip(RUTA[:-1], RUTA[1:])) / 1000
print(f'ruta adelgazada: {len(RUTA)} puntos (Douglas-Peucker 3 m: {int(keep.sum())}) · su suma {suma:.3f} km ({(suma / KM[-1] - 1) * 100:+.2f} %)')


def proyecta(lat, lon):
    x, z = (lon - LO0) * kx, (LA0 - lat) * 110950
    a, ab = XY[:-1], XY[1:] - XY[:-1]
    t = np.clip(((x - a[:, 0]) * ab[:, 0] + (z - a[:, 1]) * ab[:, 1]) / np.maximum((ab ** 2).sum(1), 1e-9), 0, 1)
    d = np.hypot(a[:, 0] + ab[:, 0] * t - x, a[:, 1] + ab[:, 1] * t - z); i = int(d.argmin())
    return float(d[i]), float(KM[i] + (KM[i + 1] - KM[i]) * t[i])


# ------------------------------------------------------------------ OSM: sitios y ríos del corredor (Overpass)
def overpass(q, nombre):
    f = CACHE / nombre
    if f.exists() and f.stat().st_size > 50:
        return json.loads(f.read_text(encoding='utf-8'))
    for url in C['OVERPASS'][::-1]:
        try:
            b = urllib.request.urlopen(urllib.request.Request(url, headers=C['UA'], data=urllib.parse.urlencode({'data': q}).encode()), timeout=120).read()
            j = json.loads(b); f.write_text(json.dumps(j, ensure_ascii=False), encoding='utf-8'); return j
        except Exception as e:
            print('overpass falla', url.split('/')[2], str(e)[:60])
    raise SystemExit('Overpass no responde: ' + nombre)


BB = '(43.25,-7.17,43.56,-7.00)'
sitios = overpass(f'[out:json][timeout:50];(node["place"~"village|town|hamlet|city"]{BB};way["waterway"="river"]["name"]{BB};);out tags center;', 'osm-corredor-sitios.json')
rios = overpass(f'[out:json][timeout:90];way["waterway"="river"]["name"]{BB};out tags geom;', 'osm-corredor-rios.json')
NODOS = {e['tags'].get('name'): e for e in sitios['elements'] if e['type'] == 'node'}

# Hitos elegidos (todos con nombre de OSM; name:es si lo hay). Criterio: los pueblos por los que pasa la carretera y
# que dan idea del camino, sin amontonar (uno cada 3-6 km), más los cruces que cambian el paisaje. Barcia (km 4,5)
# se deja fuera a propósito: es el pueblo de Casa Freixe, la web vecina, y no hace falta para entender el camino.
HITOS = [
    ('Millarado', 'pueblo', 'Se sale de Santalla hacia el norte por la AS-27'),
    ('Salgueiras', 'pueblo', None),
    ('A Garganta', 'cruce', 'Alto de A Garganta: se deja la AS-27 y se toma la AS-11, hacia Vegadeo'),
    ('A Espía', 'pueblo', None),
    ('A Veiga del Vilar', 'pueblo', None),
    ('A Veiga / Vegadeo', 'pueblo', 'Vegadeo, donde el río Eo empieza a ser ría'),
    ('Os Guildeiros', 'pueblo', 'Por la orilla gallega de la ría del Eo; enfrente, Castropol'),
    ('Os Malatos', 'cruce', 'Ribadeo: se toma la N-634 hacia el oeste'),
    ('A Rochela', 'pueblo', 'A Devesa (Ribadeo), ya junto al mar'),
]
hitos = [dict(nombre='La casa', lat=LA0, lon=LO0, km_desde_casa=0.0, cota=casa['cota'], tipo='casa', lugar='A Rúa, Santalla')]
for nombre, tipo, detalle in HITOS:
    e = NODOS[nombre]; t = e['tags']
    d, km = proyecta(e['lat'], e['lon'])
    assert d < 250, (nombre, d)
    # el nombre oficial; name:es solo si es doble («A Veiga / Vegadeo»)
    h = dict(nombre=t.get('name:es') if '/' in t['name'] else t['name'], lat=round(lat_en(km), 6), lon=round(lon_en(km), 6), km_desde_casa=round(km, 1),
             cota=round(cota_en(km)), tipo=tipo, osm=f"node/{e['id']}", nombreOsm=t['name'], aMetros=round(d))
    if detalle: h['detalle'] = detalle
    hitos.append(h)


# --- el cruce del Eo (corte de la carretera con el río de OSM)
def corta(p, p2, q, q2):
    r = p2 - p; s = q2 - q; den = r[0] * s[1] - r[1] * s[0]
    if abs(den) < 1e-12: return None
    t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / den; u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / den
    return t if 0 <= t <= 1 and 0 <= u <= 1 else None


cruces = []
for w in rios['elements']:
    if w['tags'].get('name') not in ('Río Eo', 'Ría de Ribadeo'): continue      # en Porto, OSM ya lo llama ría
    W = np.array([((g['lon'] - LO0) * kx, (LA0 - g['lat']) * 110950) for g in w['geometry']])
    for i in range(len(XY) - 1):
        for j in range(len(W) - 1):
            tt = corta(XY[i], XY[i + 1], W[j], W[j + 1])
            if tt is not None:
                cruces.append((float(KM[i] + (KM[i + 1] - KM[i]) * tt), w['id']))
assert len(cruces) >= 1, 'la carretera no cruza el Eo en OSM'
km_eo, wid = sorted(cruces)[0]
hitos.append(dict(nombre='Puente sobre el Eo', lat=round(lat_en(km_eo), 6), lon=round(lon_en(km_eo), 6), km_desde_casa=round(km_eo, 1),
                  cota=round(cota_en(km_eo)), tipo='rio', osm=f'way/{wid}', nombreOsm='Ría de Ribadeo (Ponte de Porto)',
                  detalle='Ponte de Porto: se cruza el Eo, que aquí ya es ría, y se entra en Galicia'))
hitos.append(dict(nombre=DEST['nombre'], lat=DEST['lat'], lon=DEST['lon'], km_desde_casa=round(float(KM[-1]), 1),
                  cota=round(cota_en(KM[-1])), tipo='destino', osm=DEST['osm'], nombreOsm='Praia das Catedrais', detalle=DEST['detalle']))
hitos.sort(key=lambda h: h['km_desde_casa'])

# ------------------------------------------------------------------ la Reserva de la Biosfera (OSM, relación 9714945)
osm_r = CACHE / 'osm-biosfera-9714945.osm'
bajar('https://api.openstreetmap.org/api/0.6/relation/9714945/full', osm_r)
root = ET.parse(osm_r).getroot()
NOD = {n.get('id'): (float(n.get('lat')), float(n.get('lon'))) for n in root.iter('node')}
WAYS = {w.get('id'): [nd.get('ref') for nd in w.findall('nd')] for w in root.iter('way')}
rel = [r for r in root.iter('relation') if r.get('id') == '9714945'][0]
rtags = {t.get('k'): t.get('v') for t in rel.findall('tag')}


def anillos(ids):
    """Une las vías de una relación en anillos cerrados (por nodos de los extremos)."""
    pend = [list(WAYS[i]) for i in ids]; out = []
    while pend:
        a = pend.pop(0)
        while a[0] != a[-1]:
            for k, b in enumerate(pend):
                if b[0] == a[-1]: a += b[1:]; break
                if b[-1] == a[-1]: a += b[::-1][1:]; break
            else:
                raise SystemExit('anillo abierto en la relación')
            pend.pop(k)
        out.append([NOD[n] for n in a])
    return out


ANILLOS = anillos([m.get('ref') for m in rel.findall('member') if m.get('type') == 'way' and m.get('role') == 'outer'])


def dentro(lat, lon):
    return any(C['dentro_poligono']([[lon, lat]], [[q[1], q[0]] for q in a])[0] for a in ANILLOS)


def area_km2(a):
    k = 111.32 * math.cos(math.radians(43.3)); P = [(q[1] * k, q[0] * 110.95) for q in a]
    return abs(sum(P[i][0] * P[i - 1][1] - P[i - 1][0] * P[i][1] for i in range(len(P)))) / 2


AREA = sum(area_km2(a) for a in ANILLOS)
pruebas = {'la casa': (LA0, LO0), 'Vegadeo': (43.4669, -7.0503), 'Ribadeo': (43.5363, -7.0405), 'Las Catedrales': (DEST['lat'], DEST['lon']),
           'Taramundi': (43.3600, -7.1080), 'A Fonsagrada': (43.1250, -7.0680)}
fuera = {'Tapia de Casariego': (43.5700, -6.9440), 'Navia': (43.5390, -6.7230), 'Lugo': (43.0120, -7.5560), 'Foz': (43.5690, -7.2560)}
res = {n: dentro(*p) for n, p in {**pruebas, **fuera}.items()}
print(f'Reserva: {len(ANILLOS)} anillos, {AREA:.0f} km² · versión {rel.get("version")} ({rel.get("timestamp")}) · dentro:', res)
assert all(res[n] for n in pruebas) and not any(res[n] for n in fuera), res
# la ruta y la Reserva: por dónde entra y sale
dentro_ruta = np.array([dentro(la, lo) for lo, la, _, _ in RUTA])
cambios = [RUTA[i][3] for i in range(1, len(RUTA)) if dentro_ruta[i] != dentro_ruta[i - 1]]
print('la ruta dentro de la Reserva:', f'{dentro_ruta.mean() * 100:.1f} % de los puntos · cambios en km', [round(c, 1) for c in cambios])

# simplificado para la web (Douglas-Peucker 25 m) en metros desde la casa → lat/lon con 5 decimales
reserva_geo = []
for a in ANILLOS:
    P = np.array([((q[1] - LO0) * kx, (LA0 - q[0]) * 110950) for q in a])
    kp = dp(P, 25.0)
    reserva_geo.append([[round(a[i][1], 5), round(a[i][0], 5)] for i in np.flatnonzero(kp)])
print('reserva simplificada:', [len(a) for a in reserva_geo], 'puntos (de', [len(a) for a in ANILLOS], ')')
reserva = {
    'nombre': 'Reserva de la Biosfera Río Eo, Oscos y Terras de Burón',
    'nombreOsm': rtags.get('name'), 'desde': rtags.get('start_date'), 'areaKm2': round(AREA),
    'fuente': 'OpenStreetMap, relación 9714945 (su etiqueta source: Instituto de Estudos do Territorio de la Xunta de Galicia y MITECO)',
    'licencia': 'ODbL, © colaboradores de OpenStreetMap',
    'osm': 'relation/9714945', 'version': int(rel.get('version')), 'fecha': rel.get('timestamp')[:10],
    'simplificado': 'Douglas-Peucker 25 m', 'anillos': reserva_geo,
    'coordenadas': '[lon, lat]',
}
(DATA / 'lugar-reserva.json').write_text(json.dumps(reserva, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')

# ------------------------------------------------------------------ el fichero
km = round(ruta['distance'] / 1000, 1); minutos = int(round(ruta['duration'] / 60))
out = {
    'destino': DEST['nombre'],
    'km': km, 'minutos': minutos, 'fuente': 'OSRM',
    'hitos': hitos,
    'reserva_biosfera': {'fuente': reserva['fuente'], 'licencia': reserva['licencia'], 'osm': reserva['osm'], 'fichero': 'data/lugar-reserva.json',
                         'areaKm2': reserva['areaKm2'], 'rutaDentro': bool(dentro_ruta.all()),
                         'nota': 'La casa y Las Catedrales están dentro: toda la ruta va por la Reserva (de Los Oscos a la ría del Eo y '
                                 'la costa de Ribadeo). Su superficie en OSM (' + f"{AREA:.0f}" + ' km²) cuadra con la oficial del MITECO '
                                 '(159.379 ha, un 0,5 % más): https://www.miteco.gob.es/es/parques-nacionales-oapn/reservas-biosfera-mab/'
                                 'programa-mab-espana/nuestras-reservas-de-la-biosfera/rioeooscosterrasburon.html'},
    'destinoDetalle': {'lat': DEST['lat'], 'lon': DEST['lon'], 'osm': DEST['osm'], 'detalle': DEST['detalle'],
                       'reservaVisitas': 'https://ascatedrais.xunta.gal/monatr/inicio?lang=es'},
    'casa': {'lat': LA0, 'lon': LO0, 'cota': casa['cota']},
    'carreteras': ['AS-27', 'AS-11', 'N-640', 'N-642', 'N-634', 'LU-P-0610'],
    'cotaMax': round(float(dhs.max())), 'kmCotaMax': round(float(dens[int(dhs.argmax())]), 1),
    'ruta': RUTA,
    'rutaFormato': '[lon, lat, cota (m, MDT del IGN suavizado), km desde la casa]',
    'fuenteDetalle': {
        'ruta': 'OSRM (router.project-osrm.org, perfil de coche) sobre OpenStreetMap', 'metrosOsrm': round(ruta['distance'], 1),
        'segundosOsrm': round(ruta['duration'], 1),
        'nota': f'{minutos} min es el cálculo de OSRM, sin tráfico; por carretera de montaña conviene decir «unos {minutos} min» o «menos de una hora».',
        'cotas': 'MDT05 (casa y Las Catedrales) y MDT25 del IGN (CC BY 4.0), suavizado ±50 m',
        'nombres': '© colaboradores de OpenStreetMap (ODbL)', 'casa': 'Dirección General del Catastro y PNOA (ver lugar-casa.json)',
        'script': 'scripts/lugar-ruta.py', 'fecha': time.strftime('%Y-%m-%d'),
    },
}
(DATA / 'lugar-ruta.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print(f"escrito data/lugar-ruta.json ({(DATA / 'lugar-ruta.json').stat().st_size // 1024} KB) y data/lugar-reserva.json "
      f"({(DATA / 'lugar-reserva.json').stat().st_size // 1024} KB) · {km} km · {minutos} min · cota máx {out['cotaMax']} m en el km {out['kmCotaMax']}")
for h in hitos:
    print(f"  km {h['km_desde_casa']:5.1f} · {h['cota']:4d} m · {h['tipo']:7s} · {h['nombre']}" + (f"  (OSM {h['nombreOsm']}, a {h.get('aMetros', 0)} m)" if h.get('nombreOsm') and h['nombreOsm'] != h['nombre'] else ''))
