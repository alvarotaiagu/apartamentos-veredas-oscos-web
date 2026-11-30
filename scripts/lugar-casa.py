# La casa de Apartamentos Rurales Veredas, comprobada contra el Catastro y la ortofoto PNOA.
# Salida: data/lugar-casa.json  { lat, lon, cota, catastro, fuente, rumbo_fachada, … } (contrato del ENCARGO)
#         ref/raw/lugar-casa-orto.jpg  (ortofoto z20 con las partes del Catastro encima: la prueba a ojo)
#
# Cómo se ha encontrado (2026-11-30; detalle en LUGAR.md, «La casa»):
#   1. Las dos coordenadas de DATOS no coinciden: Turismo Asturias (43,259790 −7,022435) cae en la rotonda de la
#      escultura «Aos Ferreiros», a la entrada del pueblo; la del mapa de su web (43,259232 −7,027422) es solo el
#      centro del mapa incrustado, en un prado al oeste. Ninguna está sobre una casa como la de la foto.
#   2. OpenStreetMap tiene el lugar «A Rúa» (su dirección) en 43,259442 −7,025976: el barrio de la Casona de los
#      Pruida (Catastro A04300100, 1890, la casona grande), entre los dos puntos.
#   3. Pegada a la Casona por el sureste hay UNA casa larga con tejado de pizarra a cuatro aguas (los dos faldones
#      cortos se ven en la ortofoto), con un camino de hormigón a lo largo de su lado nordeste, que baja hacia la
#      Casona, y la terraza de baldosa roja en su punta sureste: es la casa de la foto 2021_06_P1070367 (tomada
#      desde el camino, en la punta sureste, mirando al noroeste). Su web: «integrada en las propiedades de la
#      Casona de los Pruida».
#   4. En el Catastro ese tejado son TRES parcelas seguidas (de noroeste a sureste): A04310200 (1940), A04300200
#      (1890) y A04310100 (1950), todas de uso residencial. Cada una tiene una parte de UNA planta del lado del
#      camino y otra de DOS plantas del lado del valle: la casa es de una planta por el camino (la foto) y de dos
#      por detrás, porque el terreno cae hacia el valle (de ahí el balcón de La Madriguera «a las montañas»).
#      El Catastro no dice cuál de las tres guarda los apartamentos: el cartel «ATe» está en la punta sureste.
#
# Uso: python -I -X utf8 scripts/lugar-casa.py
import json, math, re, runpy, pathlib
import numpy as np
from PIL import ImageDraw

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, haversine = C['R'], C['CACHE'], C['DATA'], C['haversine']

GPS_TA = (43.259790, -7.022435)              # Turismo Asturias
GPS_MAPA = (43.259232, -7.027422)            # centro del mapa incrustado de su web
A_RUA = (43.259442, -7.025976)               # OSM node 13167811265 «A Rúa»
RCS = ['A04310200PH69A', 'A04300200PH69A', 'A04310100PH69A']     # de noroeste a sureste
RC_CASONA = 'A04300100PH69A'

# ------------------------------------------------------------------ 1. las partes del Catastro
xml = C['wfs_bu']('BU:BuildingPart', 43.2589, -7.0262, 43.2598, -7.0242, 'bp-arua.xml')
todas = C['poligonos'](xml)
partes = [p for p in todas if p['id'][:14] in RCS]
assert {p['id'][:14] for p in partes} == set(RCS), 'faltan partes de la casa en el WFS'
A = sla = slo = 0.0
for p in partes:
    la, lo, a = C['centro_geo'](p['anillos'][0])
    A += a; sla += la * a; slo += lo * a
LAT, LON = sla / A, slo / A
k = 111320 * math.cos(math.radians(LAT))
loc = lambda la, lo: np.array([(lo - LON) * k, (LAT - la) * 110950])      # x al este, z al sur
geo = lambda x, z: (LAT - z / 110950, LON + x / k)

P = np.array([loc(*q) for p in partes for q in p['anillos'][0][:-1]])
mejor = None
for g in np.radians(np.arange(0, 180, 0.25)):                     # rectángulo mínimo orientado
    u = np.array([math.cos(g), math.sin(g)]); n = np.array([-u[1], u[0]])
    pu, pn = P @ u, P @ n
    ar = np.ptp(pu) * np.ptp(pn)
    if mejor is None or ar < mejor[0]:
        mejor = (ar, u, n, np.ptp(pu), np.ptp(pn))
_, u, n, largo, fondo = mejor
if largo < fondo:
    u, n, largo, fondo = n, -u, fondo, largo
# la fachada de las puertas: el lado de las partes de UNA planta (el del camino)
c1 = np.mean([loc(*C['centro_geo'](p['anillos'][0])[:2]) for p in partes if p['pisos'] == 1], 0)
c2 = np.mean([loc(*C['centro_geo'](p['anillos'][0])[:2]) for p in partes if p['pisos'] == 2], 0)
if (c1 - c2) @ n < 0:
    n = -n
rumbo = lambda v: (math.degrees(math.atan2(v[0], -v[1])) + 360) % 360        # x este, z sur → acimut
R_FACHADA = rumbo(n); R_VALLE = rumbo(-n); R_EJE = rumbo(u)
print(f'casa: {LAT:.6f}, {LON:.6f} · {largo:.1f} × {fondo:.1f} m · fachada del camino al {R_FACHADA:.0f}° · valle al {R_VALLE:.0f}°')

# ------------------------------------------------------------------ 2. las fichas
fichas = []
for rc in RCS:
    x = C['dnprc'](rc)
    fichas.append({'rc': rc, 'direccion': re.search(r'<ldt>([^<]+)', x).group(1).strip(),
                   'uso': re.search(r'<luso>([^<]+)', x).group(1), 'm2Construidos': int(re.search(r'<sfc>([^<]+)', x).group(1)),
                   'ano': int(re.search(r'<ant>([^<]+)', x).group(1))})
print('fichas:', fichas)

# ------------------------------------------------------------------ 3. cota (MDT05 del IGN)
alt = lambda la, lo: float(C['altura_geo']([la], [lo])[0])         # MDT05 (caja fina «casa» de lugar-comun.py)
COTA = alt(LAT, LON)
camino = geo(*(n * (fondo / 2 + 2.5)))                       # el camino, 2,5 m delante de la fachada
COTA_CAMINO = alt(*camino)
valle = geo(*(-n * (fondo / 2 + 6)))
COTA_VALLE = alt(*valle)
d = lambda p: round(float(haversine(p[0], p[1], LAT, LON)))
print(f'cota MDT05: centro {COTA:.1f} · camino {COTA_CAMINO:.1f} · 6 m detrás {COTA_VALLE:.1f} · TA a {d(GPS_TA)} m · mapa a {d(GPS_MAPA)} m · A Rúa (OSM) a {d(A_RUA)} m')

RUMBOS = ['norte', 'nordeste', 'este', 'sureste', 'sur', 'suroeste', 'oeste', 'noroeste']
hacia = lambda r: RUMBOS[round(r / 45) % 8]
casa = {
    'lat': round(LAT, 6), 'lon': round(LON, 6), 'cota': round(COTA),
    'catastro': ' · '.join(RCS),
    'fuente': 'Dirección General del Catastro (INSPIRE wfsBU BuildingPart y Consulta_DNPRC, 2026-11-30) y ortofoto PNOA '
              '(© IGN, CC BY 4.0); cota del MDT05 del IGN (CC BY 4.0). Comprobación en LUGAR.md, «La casa».',
    'rumbo_fachada': round(R_FACHADA),
    'nombre': 'Apartamentos Rurales Veredas',
    'lugar': 'A Rúa, Santalla (Santa Eulalia de Oscos)',
    'catastroParcelas': fichas,
    'catastroNota': 'El tejado de la foto son tres parcelas seguidas del Catastro (de noroeste a sureste); el Catastro no '
                    'dice cuál guarda los apartamentos. Las tres, de uso residencial. Pegada al noroeste, la Casona '
                    '(' + RC_CASONA + ', 1890).',
    'fachada': {'rumbo': round(R_FACHADA), 'hacia': hacia(R_FACHADA),
                'nota': 'La fachada de las puertas, a lo largo del camino de hormigón (una planta). La de detrás mira al '
                        f'valle ({round(R_VALLE)}°, {hacia(R_VALLE)}) y tiene dos plantas: el terreno cae.'},
    'rumbo_valle': round(R_VALLE),
    'rumbo_eje': round(R_EJE % 180),
    'cotaCamino': round(COTA_CAMINO, 1),
    'cuerpo': {'largo': round(float(largo), 1), 'fondo': round(float(fondo), 1), 'tejado': 'pizarra a cuatro aguas'},
    'foto': {'archivo': '2021_06_P1070367-scaled.jpg', 'desde': 'el camino, en la punta sureste, mirando al noroeste',
             'rumbo': round(R_EJE if 180 <= R_EJE < 360 else (R_EJE + 180) % 360)},      # el eje, hacia el noroeste
    'gps': {'turismoAsturias': {'lat': GPS_TA[0], 'lon': GPS_TA[1], 'aMetros': d(GPS_TA),
                                'nota': 'cae en la rotonda de la entrada del pueblo (escultura «Aos Ferreiros»)'},
            'mapaDeSuWeb': {'lat': GPS_MAPA[0], 'lon': GPS_MAPA[1], 'aMetros': d(GPS_MAPA),
                            'nota': 'es el centro del mapa incrustado, no el alfiler: cae en un prado al oeste'},
            'aRuaOsm': {'lat': A_RUA[0], 'lon': A_RUA[1], 'aMetros': d(A_RUA), 'osm': 'node/13167811265'}},
    'planta': [{'id': p['id'], 'pisos': p['pisos'], 'anillo': [[round(float(v), 2) for v in loc(*q)] for q in p['anillos'][0][:-1]]} for p in partes],
    'coordenadas': 'planta en metros desde el centro de la casa (lat, lon): x al este, z al sur',
}
(DATA / 'lugar-casa.json').write_text(json.dumps(casa, ensure_ascii=False, indent=1), encoding='utf-8')
print('escrito data/lugar-casa.json')

# ------------------------------------------------------------------ la prueba a ojo
M = 75
S, N, O, E = LAT - M / 110950, LAT + M / 110950, LON - M / k, LON + M / k
W = 1000
im = C['orto_geo'](S, N, O, E, 20, W, W).convert('RGB')
dr = ImageDraw.Draw(im)
px = lambda la, lo: ((lo - O) / (E - O) * W, (N - la) / (N - S) * W)
for p in todas:
    col = (255, 40, 40) if p['id'][:14] in RCS else ((255, 160, 0) if p['id'].startswith(RC_CASONA) else (255, 255, 0))
    dr.line([px(*q) for q in p['anillos'][0]], fill=col, width=2 if col[1] == 40 else 1)
cx, cy = px(LAT, LON); ex, ey = px(*geo(*(n * 25)))
dr.line([cx, cy, ex, ey], fill=(255, 255, 255), width=3)
for p, c in ((GPS_TA, (255, 0, 255)), (GPS_MAPA, (0, 255, 0)), (A_RUA, (0, 200, 255))):
    x, y = px(*p); dr.ellipse([x - 7, y - 7, x + 7, y + 7], outline=c, width=3)
dr.text((8, 8), 'Rojo: la casa (3 parcelas) · naranja: la Casona · blanco: fachada del camino · cian: A Rúa (OSM) · '
               'magenta/verde: GPS de TA / mapa de su web (si caen dentro) · PNOA © IGN', fill=(255, 255, 255))
im.save(R / 'ref' / 'raw' / 'lugar-casa-orto.jpg', quality=88)
print('escrito ref/raw/lugar-casa-orto.jpg')
