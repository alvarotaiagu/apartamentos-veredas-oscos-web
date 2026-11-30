# «Del monte al mar» · datos del 3D de Apartamentos Rurales Veredas (Santalla → Playa de las Catedrales).
# Antes: scripts/lugar-casa.py y scripts/lugar-ruta.py (data/lugar-casa.json, data/lugar-ruta.json, data/lugar-reserva.json).
# Salida: img/lugar/ (alturas en PNG, ortofotos en WebP, el mapa del plan B) y data/lugar-escena.json.
#
# Coordenadas locales en metros desde el centro de la casa: x al este, z al sur, y = cota del MDT sobre el nivel del mar,
# A ESCALA REAL (sin exagerar; sin curvatura de la Tierra: a 35 km serían ~95 m, que desde la cámara no se notan).
# Alturas en PNG RGB: (R*256 + G) / 10 − 100 = metros.
#
# Uso: python -I -X utf8 scripts/lugar-datos.py [carpeta-de-comprobaciones]
import json, math, runpy, sys, time, pathlib
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

C = runpy.run_path(str(pathlib.Path(__file__).with_name('lugar-comun.py')))
R, CACHE, DATA, bajar, altura_geo = C['R'], C['CACHE'], C['DATA'], C['bajar'], C['altura_geo']
OUT = R / 'img' / 'lugar'; OUT.mkdir(parents=True, exist_ok=True)
CASA_J = json.loads((DATA / 'lugar-casa.json').read_text(encoding='utf-8'))
RUTA_J = json.loads((DATA / 'lugar-ruta.json').read_text(encoding='utf-8'))
RES_J = json.loads((DATA / 'lugar-reserva.json').read_text(encoding='utf-8'))
CASA = (CASA_J['lat'], CASA_J['lon'])
KX = 111320 * math.cos(math.radians(CASA[0])); KZ = 110950
def loc(lat, lon): return ((np.asarray(lon, np.float64) - CASA[1]) * KX, (CASA[0] - np.asarray(lat, np.float64)) * KZ)
def geo(x, z): return (CASA[0] - np.asarray(z, np.float64) / KZ, CASA[1] + np.asarray(x, np.float64) / KX)
COMPRUEBA = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else None

# la caja del corredor (teselas de malla de 480 m: los pasos 30, 60, 120 y 240 m caben enteros)
TES = 480.0
X0, X1, Z0, Z1 = -14640.0, 4080.0, -36240.0, 3600.0          # 18,7 × 39,8 km: de Santalla al mar
LJ = C['LEJOS']
LX0, LZ1 = [float(v) for v in loc(LJ['S'] + 0.01, LJ['O'] + 0.01)]
LX1, LZ0 = [float(v) for v in loc(LJ['N'] - 0.01, LJ['E'] - 0.01)]
LP = 250.0                                                     # paso del anillo lejano
LX0 = math.ceil(LX0 / LP) * LP; LX1 = math.floor(LX1 / LP) * LP; LZ0 = math.ceil(LZ0 / LP) * LP; LZ1 = math.floor(LZ1 / LP) * LP
NBX, NBZ = 5, 10                                               # bloques de ortofoto del corredor: 3,74 × 3,98 km
CERCA_CASA = 420.0; ORTO_CASA = 300.0


def alt_xz(x, z):
    x = np.asarray(x, np.float64); z = np.asarray(z, np.float64)
    la, lo = geo(x, z)
    return np.maximum(altura_geo(la, lo).reshape(x.shape), 0.0)


def H(x, z): return float(alt_xz(np.array([x]), np.array([z]))[0])


def png_alturas(h, nombre, paso=0.5):
    h = np.round(h / paso) * paso
    v = np.clip(np.round((h + 100.0) * 10), 0, 65535).astype(np.uint16)
    rgb = np.stack([(v >> 8).astype(np.uint8), (v & 255).astype(np.uint8), np.zeros_like(v, np.uint8)], -1)
    Image.fromarray(rgb, 'RGB').save(OUT / nombre, optimize=True)


def rejilla(x0, x1, z0, z1, paso):
    xs = np.linspace(x0, x1, int(round((x1 - x0) / paso)) + 1); zs = np.linspace(z0, z1, int(round((z1 - z0) / paso)) + 1)
    return np.meshgrid(xs, zs)


# ------------------------------------------------------------------ la carretera, la casa y el destino en metros locales
RUTA = np.array(RUTA_J['ruta'])                                # lon, lat, cota, km
rx, rz = loc(RUTA[:, 1], RUTA[:, 0]); rkm = RUTA[:, 3]
S_TOT = float(rkm[-1])
DD = RUTA_J['destinoDetalle']; DEST = tuple(float(v) for v in loc(DD['lat'], DD['lon']))
assert X0 < rx.min() and rx.max() < X1 and Z0 < rz.min() and rz.max() < Z1, 'la carretera se sale de la caja'
print(f'destino en la escena: {DEST[0]:.0f}, {DEST[1]:.0f} · carretera {S_TOT:.2f} km · caja {X1 - X0:.0f} × {Z1 - Z0:.0f} m · lejos {LX1 - LX0:.0f} × {LZ1 - LZ0:.0f} m')

# ------------------------------------------------------------------ alturas
rasters = {}
def raster(nombre, x0, x1, z0, z1, paso, prec, suav=0):
    Xg, Zg = rejilla(x0, x1, z0, z1, paso)
    h = alt_xz(Xg, Zg)
    if suav: h = ndimage.gaussian_filter(h, suav)
    assert not np.isnan(h).any(), 'huecos en el MDT de ' + nombre
    archivo = f'alturas-{nombre}.png'
    png_alturas(h, archivo, prec)
    rasters[nombre] = {'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1, 'w': Xg.shape[1], 'h': Xg.shape[0], 'archivo': archivo}
    print('alturas', nombre, Xg.shape[1], 'x', Xg.shape[0], f'{h.min():.0f}-{h.max():.0f} m', (OUT / archivo).stat().st_size // 1024, 'KB')
    return h

HC = raster('corredor', X0, X1, Z0, Z1, 30.0, 0.5)
raster('corredor60', X0, X1, Z0, Z1, 60.0, 0.5, suav=0.5)
raster('casa', -CERCA_CASA, CERCA_CASA, -CERCA_CASA, CERCA_CASA, 4.0, 0.1)
# Las Catedrales: los acantilados con el MDT05 (caja fina de lugar-comun.py). Alineada a 120 m con la caja del corredor.
CAT = dict(x0=X0 + math.floor((DEST[0] - 900 - X0) / 120) * 120, z0=Z0 + math.floor((DEST[1] - 780 - Z0) / 120) * 120)
CAT['x1'] = CAT['x0'] + 1800; CAT['z1'] = CAT['z0'] + 1200
raster('catedrales', CAT['x0'], CAT['x1'], CAT['z0'], CAT['z1'], 6.0, 0.1)
hl = raster('lejos', LX0, LX1, LZ0, LZ1, LP, 0.5, suav=0.5)
a = int(math.floor((X0 - LX0) / LP)) + 1; b = int(math.ceil((X1 - LX0) / LP)) - 1
c = int(math.floor((Z0 - LZ0) / LP)) + 1; d = int(math.ceil((Z1 - LZ0) / LP)) - 1
rasters['lejos']['hueco'] = [a, c, b, d]                       # celdas tapadas por la caja del corredor (con una de solape)


# ------------------------------------------------------------------ ortofotos (WMTS del PNOA)
def wmts_caja(x0, x1, z0, z1, zoom, W, Hh, nombre):
    f = CACHE / (nombre + '.png')
    if f.exists():
        return Image.open(f).convert('RGB')
    (N, O), (S, E) = geo(x0, z0), geo(x1, z1)
    im = C['orto_geo'](float(S), float(N), float(O), float(E), zoom, W, Hh).convert('RGB')
    im.save(f); print('ortofoto', nombre, im.size, 'z' + str(zoom)); return im


def wms_caja(x0, x1, z0, z1, W, Hh, nombre):
    (N, O), (S, E) = geo(x0, z0), geo(x1, z1)
    return C['orto_wms'](float(S), float(N), float(O), float(E), W, Hh, nombre)


def mar(im, x0, x1, z0, z1, sigma=None):
    """1) El PNOA es un mosaico de vuelos de distintos días: se suavizan los saltos de tono entre ellos (la luminancia de
    tierra, a gran escala, se lleva hacia la media; fuerza 0,8). 2) Donde no tiene imagen (el mar lejos de la costa sale
    en blanco), el color mediano de su propio mar, solo en cotas 0 del MDT."""
    a = np.asarray(im, np.float32).copy(); Hh, W = a.shape[:2]
    Xg, Zg = np.meshgrid(x0 + (np.arange(W) + 0.5) / W * (x1 - x0), z0 + (np.arange(Hh) + 0.5) / Hh * (z1 - z0))
    h = alt_xz(Xg, Zg)
    blanco = ((a.min(-1) > 205) | (a.max(-1) < 30)) & (h <= 0.5)       # sin imagen: blanco o negro
    tierra = (h > 2) & ~blanco
    sg = sigma or max(W, Hh) / 28
    Lm = a.mean(-1); w = tierra.astype(np.float32)
    B = ndimage.gaussian_filter(Lm * w, sg) / np.maximum(ndimage.gaussian_filter(w, sg), 1e-3)
    f = np.clip((Lm[tierra].mean() / np.maximum(B, 1)) ** 0.8, 0.65, 1.5)
    a[tierra] *= f[tierra][:, None]
    mar_ok = (h <= 0.5) & ~blanco & (a.max(-1) < 140) & (a.max(-1) >= 30)
    col = np.median(a[mar_ok], 0) if mar_ok.sum() > 200 else np.array([38, 62, 80], np.float32)
    blanco = ndimage.binary_dilation(blanco, iterations=2) & (h <= 0.5)
    r = np.random.default_rng(5).normal(0, 2.5, a.shape[:2])[..., None]
    a[blanco] = col + r[blanco]
    print('  tonos igualados; mar pintado en', round(float(blanco.mean()) * 100, 1), '% de la imagen con', col.round().tolist())
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def webp(im, nombre, q):
    im.save(OUT / nombre, quality=q, method=6)


orto = {}
base = mar(wms_caja(X0, X1, Z0, Z1, 1024, 2176, 'pnoa-base-wms'), X0, X1, Z0, Z1)
webp(base, 'orto-base.webp', 64); webp(base.resize((512, 1088), Image.LANCZOS), 'orto-base-512.webp', 66)
orto['base'] = {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1, 'archivos': {'alta': 'orto-base.webp', 'baja': 'orto-base-512.webp'}}
bw, bh = (X1 - X0) / NBX, (Z1 - Z0) / NBZ
dens = np.arange(0, S_TOT, 0.02); dx_ = np.interp(dens, rkm, rx); dz_ = np.interp(dens, rkm, rz)
bloques = []
tareas = []
for j in range(NBZ):
    for i in range(NBX):
        bx0, bz0 = X0 + i * bw, Z0 + j * bh
        dd = np.hypot(np.clip(dx_, bx0, bx0 + bw) - dx_, np.clip(dz_, bz0, bz0 + bh) - dz_)
        k = int(dd.argmin())
        bl = {'i': i, 'j': j, 'x0': round(bx0, 1), 'z0': round(bz0, 1), 'x1': round(bx0 + bw, 1), 'z1': round(bz0 + bh, 1), 'dist': round(float(dd[k])), 'km': round(float(dens[k]), 2)}
        if dd[k] < 1500 or (DEST[0] > bx0 - 1500 and DEST[0] < bx0 + bw + 1500 and DEST[1] > bz0 - 1500 and DEST[1] < bz0 + bh + 1500):
            tareas.append((bl, bx0, bz0))
        bloques.append(bl)
for bl, bx0, bz0 in tareas:
    i, j = bl['i'], bl['j']
    im = wmts_caja(bx0, bx0 + bw, bz0, bz0 + bh, 16, 1024, 1024, f'pnoa-b{i}{j}')
    webp(im, f'orto-b{i}{j}-1024.webp', 66); webp(im.resize((512, 512), Image.LANCZOS), f'orto-b{i}{j}-512.webp', 68)
    bl['archivos'] = {'alta': f'orto-b{i}{j}-1024.webp', 'baja': f'orto-b{i}{j}-512.webp'}
print('bloques con ortofoto propia:', len(tareas), 'de', len(bloques))
orto['bloques'] = bloques; orto['nbx'] = NBX; orto['nbz'] = NBZ
# lejos: toda la Reserva y alrededores (~50 m/px; el PNOA pedido a 10 m/px y reducido), graduado al color de la base y algo desaturado (bruma)
lej = mar(wms_caja(LX0, LX1, LZ0, LZ1, 1536, 1792, 'pnoa-lejos-wms'), LX0, LX1, LZ0, LZ1)
la_ = np.asarray(lej, np.float32); ba_ = np.asarray(base, np.float32)
la_ = (la_ - la_.reshape(-1, 3).mean(0)) / (la_.reshape(-1, 3).std(0) + 1e-3) * ba_.reshape(-1, 3).std(0) + ba_.reshape(-1, 3).mean(0)
g_ = la_.mean(-1, keepdims=True); la_ = g_ + (la_ - g_) * 0.85
lej2 = Image.fromarray(np.clip(la_, 0, 255).astype(np.uint8))
webp(lej2, 'orto-lejos.webp', 62); webp(lej2.resize((768, 896), Image.LANCZOS), 'orto-lejos-768.webp', 64)
orto['lejos'] = {'x0': LX0, 'z0': LZ0, 'x1': LX1, 'z1': LZ1, 'archivos': {'alta': 'orto-lejos.webp', 'baja': 'orto-lejos-768.webp'}}
# Las Catedrales: z18 (~0,6 m/px)
oc_cat = wmts_caja(CAT['x0'], CAT['x1'], CAT['z0'], CAT['z1'], 18, 2048, 1366, 'pnoa-catedrales-z18')
webp(oc_cat, 'orto-catedrales-2048.webp', 70); webp(oc_cat.resize((1024, 683), Image.LANCZOS), 'orto-catedrales-1024.webp', 72)
orto['catedrales'] = dict(CAT, archivos={'alta': 'orto-catedrales-2048.webp', 'baja': 'orto-catedrales-1024.webp'})

# ------------------------------------------------------------------ Catastro: la casa y A Rúa
orto_casa = wmts_caja(-ORTO_CASA, ORTO_CASA, -ORTO_CASA, ORTO_CASA, 19, 2048, 2048, 'pnoa-casa-z19')
(S_, O_), (N_, E_) = geo(-330, 330), geo(330, -330)
bp = C['poligonos'](C['wfs_bu']('BU:BuildingPart', float(S_), float(O_), float(N_), float(E_), 'bp-pueblo.xml'))
RCS = CASA_J['catastro'].split(' · ')
print('Catastro: partes de edificio alrededor de la casa:', len(bp))
oc = np.asarray(orto_casa, np.float32); CW = orto_casa.width
def a_px(x, z): return ((np.asarray(x) + ORTO_CASA) / (2 * ORTO_CASA) * CW, (np.asarray(z) + ORTO_CASA) / (2 * ORTO_CASA) * CW)
def area(pts): return 0.5 * abs(sum(pts[i][0] * pts[i - 1][1] - pts[i - 1][0] * pts[i][1] for i in range(len(pts))))


def rect_orientado(pts):
    P = np.array(pts); mejor = None
    for g in np.radians(np.arange(0, 180, 0.25)):
        cg, sg = math.cos(g), math.sin(g)
        u = P[:, 0] * cg + P[:, 1] * sg; v = -P[:, 0] * sg + P[:, 1] * cg
        ar = np.ptp(u) * np.ptp(v)
        if (mejor is None or ar < mejor[0] - 1e-6) and np.ptp(u) >= np.ptp(v):
            mejor = (ar, g, (u.max() + u.min()) / 2, (v.max() + v.min()) / 2, np.ptp(u), np.ptp(v))
    ar, g, uc, vc, lu, lv = mejor; cg, sg = math.cos(g), math.sin(g)
    return {'cx': round(uc * cg - vc * sg, 2), 'cz': round(uc * sg + vc * cg, 2), 'lu': round(float(lu), 2), 'lv': round(float(lv), 2), 'ang': round(g, 4)}


mascara = Image.new('L', (CW, CW), 0); dm = ImageDraw.Draw(mascara)
edificios = []; partes_casa = []
for b in bp:
    if not b['anillos']: continue
    pts = [tuple(float(t) for t in loc(la, lo)) for la, lo in b['anillos'][0]]
    if pts[0] == pts[-1]: pts = pts[:-1]
    es_casa = b['id'][:14] in RCS
    if es_casa: partes_casa.append({'id': b['id'], 'pisos': b['pisos'], 'anillo': [[round(x, 2), round(z, 2)] for x, z in pts]})
    if area(pts) < 6 and not es_casa: continue
    cx, cz = np.mean(pts, 0)
    if abs(cx) > 290 or abs(cz) > 290: continue
    for dz in (0.0, -0.8, -1.6):                   # se borra el tejado de la foto (el edificio va en 3D)
        dm.polygon([tuple(map(float, a_px(x, z + dz))) for x, z in pts], fill=255)
    if es_casa: continue
    mk = Image.new('L', (CW, CW), 0)
    ImageDraw.Draw(mk).polygon([tuple(map(float, a_px(x, z - 0.8))) for x, z in pts], fill=255)
    mkA = ndimage.binary_erosion(np.asarray(mk) > 0, iterations=4)
    col = np.median(oc[mkA], 0) if mkA.sum() > 30 else np.array([96, 100, 108], np.float32)
    suelo = alt_xz(np.array([p[0] for p in pts]), np.array([p[1] for p in pts]))
    edificios.append({'id': b['id'], 'pisos': b['pisos'] or 1, 'anillo': [[round(x, 2), round(z, 2)] for x, z in pts], 'rect': rect_orientado(pts),
                      'suelo': round(float(suelo.min()), 2), 'sueloMax': round(float(suelo.max()), 2),
                      'tejado': '#%02x%02x%02x' % tuple(int(v) for v in np.clip(col, 0, 255)), 'area': round(area(pts), 1)})
print('edificios de A Rúa en 3D:', len(edificios), '· partes de la casa:', len(partes_casa))

# la casa en su marco: u a lo largo (hacia el noroeste, hacia la Casona), v hacia el camino (nordeste)
todo = [q for p in partes_casa for q in p['anillo']]
rc = rect_orientado(todo)
ang = rc['ang']; ca, sa = math.cos(ang), math.sin(ang)
ux, uz = ca, sa                                  # eje largo en la escena
if ux > 0: ang += math.pi; ca, sa = math.cos(ang), math.sin(ang); ux, uz = ca, sa      # que u apunte al oeste (noroeste)
vx, vz = -uz, ux                                 # perpendicular
c1 = np.mean([np.mean(p['anillo'], 0) for p in partes_casa if p['pisos'] == 1], 0)
c2 = np.mean([np.mean(p['anillo'], 0) for p in partes_casa if p['pisos'] == 2], 0)
if (c1 - c2) @ np.array([vx, vz]) < 0: vx, vz = -vx, -vz    # v hacia el lado de una planta (el camino)
OX, OZ = rc['cx'], rc['cz']
def marco(x, z): return ((x - OX) * ux + (z - OZ) * uz, (x - OX) * vx + (z - OZ) * vz)
def mundo(u, v): return (OX + u * ux + v * vx, OZ + u * uz + v * vz)
LARGO, FONDO = rc['lu'], rc['lv']
camino_y = float(np.median([H(*mundo(u, FONDO / 2 + 2.2)) for u in np.linspace(-LARGO / 2, LARGO / 2, 9)]))
valle_y = float(np.median([H(*mundo(u, -FONDO / 2 - 2.5)) for u in np.linspace(-LARGO / 2, LARGO / 2, 9)]))
punta_se = float(H(*mundo(-LARGO / 2 - 3.0, 0)))
punta_no = float(H(*mundo(LARGO / 2 + 2.0, 0)))
rumbo_u = (math.degrees(math.atan2(ux, -uz)) + 360) % 360; rumbo_v = (math.degrees(math.atan2(vx, -vz)) + 360) % 360
casa = {
    'x': round(OX, 2), 'z': round(OZ, 2), 'u': [round(ux, 5), round(uz, 5)], 'v': [round(vx, 5), round(vz, 5)],
    'rumboEje': round(rumbo_u, 1), 'rumboCamino': round(rumbo_v, 1), 'largo': LARGO, 'fondo': FONDO,
    'sueloCamino': round(camino_y, 2), 'sueloValle': round(valle_y, 2), 'sueloSE': round(punta_se, 2), 'sueloNO': round(punta_no, 2),
    'partes': [{'pisos': p['pisos'], 'anillo': [[round(v, 2) for v in marco(*q)] for q in p['anillo']]} for p in partes_casa],
    'cota': CASA_J['cota'], 'catastro': CASA_J['catastro'],
    'nota': 'marco de la casa: u a lo largo hacia el noroeste (la Casona), v hacia el camino (nordeste); alturas y huecos a ojo de las fotos',
}
print(f"la casa: {LARGO:.1f} × {FONDO:.1f} m · eje al {rumbo_u:.0f}° · camino al {rumbo_v:.0f}° · suelo camino {camino_y:.1f} · valle {valle_y:.1f} · SE {punta_se:.1f} · NO {punta_no:.1f}")

# la ortofoto de la casa sin tejados (relleno por convolución normalizada)
m_ = ndimage.binary_dilation(np.asarray(mascara) > 0, iterations=4)
a_ = oc.copy(); peso = (~m_).astype(np.float32)
for sigma in (4, 8, 16, 32):
    num = np.stack([ndimage.gaussian_filter(a_[..., k] * peso, sigma) for k in range(3)], -1)
    den = ndimage.gaussian_filter(peso, sigma)[..., None]
    hueco = m_ & (den[..., 0] > 0.15)
    a_[hueco] = (num / np.maximum(den, 1e-4))[hueco]; peso = np.maximum(peso, hueco.astype(np.float32)); m_ = m_ & ~hueco
orto_c2 = Image.fromarray(np.clip(a_, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.4))
webp(orto_c2, 'orto-casa-2048.webp', 72); webp(orto_c2.resize((1024, 1024), Image.LANCZOS), 'orto-casa-1024.webp', 74)
orto['casa'] = {'x0': -ORTO_CASA, 'z0': -ORTO_CASA, 'x1': ORTO_CASA, 'z1': ORTO_CASA, 'archivos': {'alta': 'orto-casa-2048.webp', 'baja': 'orto-casa-1024.webp'}}

# ------------------------------------------------------------------ la carretera, los hitos y la Reserva en la escena
PASO = 15.0
sk = np.arange(0, S_TOT * 1000 + PASO, PASO) / 1000; sk[-1] = S_TOT
cx_ = np.interp(sk, rkm, rx); cz_ = np.interp(sk, rkm, rz)
cinta = [[round(float(x), 1), round(float(z), 1), round(float(k), 3)] for x, z, k in zip(cx_, cz_, sk)]
hitos = []
for h in RUTA_J['hitos']:
    x, z = loc(h['lat'], h['lon'])
    hitos.append({'nombre': h['nombre'], 'km': h['km_desde_casa'], 'tipo': h['tipo'], 'cota': h['cota'], 'x': round(float(x), 1), 'z': round(float(z), 1),
                  'y': round(H(float(x), float(z)), 1), 'detalle': h.get('detalle', '')})
reserva = []
for an in RES_J['anillos']:
    P = np.array([loc(la, lo) for lo, la in an])
    if len(P) < 4: continue
    pts = [P[0]]
    for a2, b2 in zip(P[:-1], P[1:]):
        n = max(1, int(math.ceil(np.hypot(*(b2 - a2)) / 120)))
        pts += [a2 + (b2 - a2) * (k + 1) / n for k in range(n)]
    pts = np.array(pts); k0r = int(np.hypot(pts[:, 0], pts[:, 1]).argmin())
    pts = np.concatenate([pts[k0r:], pts[1:k0r + 1]])              # se dibuja desde lo más cerca de la casa
    reserva.append([[round(float(p[0]), 1), round(float(p[1]), 1)] for p in pts])
reserva.sort(key=lambda r: -len(r))
print('Reserva en la escena:', [len(r) for r in reserva], 'puntos')
# lo cerca que pasa el límite de la playa (hacia el oeste: Ribadeo / Barreiros)
todo_r = np.array([p for r in reserva for p in r])
d_lim = np.hypot(todo_r[:, 0] - DEST[0], todo_r[:, 1] - DEST[1]); k_lim = int(d_lim.argmin())
lim_playa = {'x': float(todo_r[k_lim, 0]), 'z': float(todo_r[k_lim, 1]), 'metros': round(float(d_lim[k_lim]))}
print(f"el límite de la Reserva pasa a {lim_playa['metros']} m de la playa, en {lim_playa['x']:.0f}, {lim_playa['z']:.0f}")
# un punto del límite que se vea bien desde lo alto, para su rótulo (en el borde oeste, a la altura de la ría)
cand = [(p, abs(p[1] - (-25000)) + abs(p[0] - (-15000)) * 0.3) for p in todo_r if p[0] < -8000]
rot_lim = min(cand, key=lambda q: q[1])[0] if cand else todo_r[0]

# ------------------------------------------------------------------ el vuelo de la cámara
# p 0 → P_CASA: la casa (de cerca, como su foto) y se eleva · P_CASA → P_ALTO: sube sobre Los Oscos hasta ver la Reserva ·
# P_ALTO → P_LIMITE: el límite se dibuja · → P_SIGUE: baja a la carretera · P_SIGUE → P_LLEGA: sigue la ruta (km 0 → 51) ·
# P_LLEGA → 1: Las Catedrales
P_CASA, P_ALTO, P_LIMITE, P_SIGUE, P_LLEGA = 0.07, 0.17, 0.27, 0.34, 0.93
ds = 10.0
s = np.arange(-3000, S_TOT * 1000 + 3000 + ds, ds)
sx = np.interp(s, rkm * 1000, rx); sz = np.interp(s, rkm * 1000, rz)
def rumbo_medio(a, b):
    v = np.array([np.interp(b, rkm * 1000, rx) - np.interp(a, rkm * 1000, rx), np.interp(b, rkm * 1000, rz) - np.interp(a, rkm * 1000, rz)]); return v / np.hypot(*v)
d_ini = rumbo_medio(0, 1500); d_fin = rumbo_medio(S_TOT * 1000 - 1200, S_TOT * 1000)
antes = s < 0; desp = s > S_TOT * 1000
sx[antes] = rx[0] + d_ini[0] * s[antes]; sz[antes] = rz[0] + d_ini[1] * s[antes]
sx[desp] = rx[-1] + d_fin[0] * (s[desp] - S_TOT * 1000); sz[desp] = rz[-1] + d_fin[1] * (s[desp] - S_TOT * 1000)
gs = lambda v, sig: ndimage.gaussian_filter1d(v, sig / ds, mode='nearest')
ax_, az_ = gs(sx, 550), gs(sz, 550)
i_de = lambda m: np.clip(((np.asarray(m) - s[0]) / ds).astype(int), 0, len(s) - 1)
ii = np.arange(len(s))
dxv = ax_[np.clip(ii + 110, 0, len(s) - 1)] - ax_[np.clip(ii - 40, 0, len(s) - 1)]; dzv = az_[np.clip(ii + 110, 0, len(s) - 1)] - az_[np.clip(ii - 40, 0, len(s) - 1)]
nn = np.hypot(dxv, dzv); dxv /= nn; dzv /= nn
ATRAS, ALTO = 760.0, 360.0
camx = gs(ax_ - ATRAS * dxv, 350); camz = gs(az_ - ATRAS * dzv, 350)
mirx = ax_[np.clip(ii + 60, 0, len(s) - 1)]; mirz = az_[np.clip(ii + 60, 0, len(s) - 1)]
miry = alt_xz(mirx, mirz)
suelo_ruta = alt_xz(sx, sz)
tope = np.full(len(s), -1e9)
for ddx, ddz in [(0, 0)] + [(300 * math.cos(t), 300 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 8, endpoint=False)] + [(140 * math.cos(t), 140 * math.sin(t)) for t in np.linspace(0, 2 * math.pi, 6, endpoint=False)]:
    tope = np.maximum(tope, alt_xz(camx + ddx, camz + ddz))
camy = np.maximum(gs(suelo_ruta, 350) + ALTO, tope + 140)
for vuelta in range(16):                         # la marca del km actual tiene que verse: si el relieve la tapa, la cámara sube
    malo = np.zeros(len(s), bool)
    for t in np.linspace(0.08, 0.95, 24):
        lx = camx + (sx - camx) * t; lz = camz + (sz - camz) * t; ly = camy + (suelo_ruta + 4 - camy) * t
        malo |= alt_xz(lx, lz) > ly - 6
    if not malo.any(): break
    camy = camy + 25 * ndimage.maximum_filter1d(malo.astype(float), 41)
print('  vuelo: puntos con la carretera tapada tras subir la cámara:', int(malo.sum()), '(vueltas:', vuelta + 1, ')')
camy = gs(ndimage.maximum_filter1d(camy, 41), 350)

# planos de la casa (marco u, v; y sobre el suelo del camino)
YC = casa['sueloCamino']
def Pc(u, v, alto): x, z = mundo(u, v); return [round(x, 1), round(YC + alto, 1), round(z, 1)]
LG2 = LARGO / 2
claves = [
    # p, cámara, mira, km
    (0.000, Pc(-LG2 - 10.0, FONDO / 2 + 4.0, 7.0), Pc(LG2 * 0.15, 0.5, 0.0), 0.0),        # como su foto: desde el camino, punta sureste, mirando al noroeste
    (0.030, Pc(-LG2 - 26.0, FONDO / 2 + 22.0, 26.0), Pc(0, 0, 0.0), 0.0),
    (P_CASA, Pc(-LG2 - 140.0, 160.0, 220.0), Pc(40, -60, -30.0), 0.0),                     # se retira y sube: A Rúa y Santalla
]
# lo alto: sobre Los Oscos, al sur de la casa, mirando al norte hasta el mar (la ría y la costa entran en el encuadre)
ALTO_POS = [-3500.0, 17500.0, 21000.0]; ALTO_MIRA = [-5500.0, 0.0, -17500.0]
claves.append((P_ALTO, ALTO_POS, ALTO_MIRA, 0.0))
claves.append((P_LIMITE, [ALTO_POS[0] - 1800, ALTO_POS[1] - 2500, ALTO_POS[2] - 6000], [ALTO_MIRA[0] - 800, 0.0, ALTO_MIRA[2] + 1500], 0.0))
k0 = int(i_de(0.0)); k1 = int(i_de(S_TOT * 1000))
ks = list(range(k0, k1, 25)) + [k1]
for n_, k in enumerate(ks):
    f = (s[k] / 1000) / S_TOT
    claves.append((round(P_SIGUE + (P_LLEGA - P_SIGUE) * f, 5), [round(float(camx[k]), 1), round(float(camy[k]), 1), round(float(camz[k]), 1)],
                   [round(float(mirx[k]), 1), round(float(miry[k]) + 20, 1), round(float(mirz[k]), 1)], round(float(s[k] / 1000), 3)))
# Las Catedrales: baja hacia el mar por el oeste de la playa y mira los acantilados (al este, a lo largo de la costa)
def en_ruta(km): return float(np.interp(km, rkm, rx)), float(np.interp(km, rkm, rz))
FIN1 = [DEST[0] - 700.0, 210.0, DEST[1] - 520.0]; FIN2 = [DEST[0] - 420.0, 95.0, DEST[1] - 470.0]
claves.append((0.965, FIN1, [DEST[0] + 150, 10.0, DEST[1] - 60], S_TOT))
claves.append((1.0, FIN2, [DEST[0] + 520, 4.0, DEST[1] - 80], S_TOT))
vuelo = [{'p': c_[0], 'pos': [float(v) for v in c_[1]], 'mira': [float(v) for v in c_[2]], 'km': c_[3]} for c_ in claves]


def monotona(ps, vs):
    k = len(ps); dd_ = [(vs[i + 1] - vs[i]) / (ps[i + 1] - ps[i]) for i in range(k - 1)]; mm = [0.0] * k
    for i in range(1, k - 1):
        if dd_[i - 1] * dd_[i] <= 0: continue
        h0, h1 = ps[i] - ps[i - 1], ps[i + 1] - ps[i]
        mm[i] = 3 * (h0 + h1) / ((2 * h1 + h0) / dd_[i - 1] + (h1 + 2 * h0) / dd_[i])
    ps = np.array(ps); vs = np.array(vs); mm = np.array(mm)
    def f(p):
        j = np.clip(np.searchsorted(ps, p, side='right') - 1, 0, k - 2)
        hh = ps[j + 1] - ps[j]; t = np.clip((p - ps[j]) / hh, 0, 1)
        return (2 * t**3 - 3 * t**2 + 1) * vs[j] + (t**3 - 2 * t**2 + t) * hh * mm[j] + (-2 * t**3 + 3 * t**2) * vs[j + 1] + (t**3 - t**2) * hh * mm[j + 1]
    return f


def holgura(vu, n=8000):
    ps = [v['p'] for v in vu]
    fx_, fy_, fz_ = (monotona(ps, [v['pos'][i] for v in vu]) for i in range(3))
    Pp = np.linspace(0, 1, n)
    return fy_(Pp) - alt_xz(fx_(Pp), fz_(Pp)), Pp


minimo = lambda Pp: np.where(Pp < 0.035, 4.0, np.where(Pp < P_CASA, 20.0, np.where(Pp > 0.985, 60.0, np.where(Pp > P_LLEGA, 90.0, 110.0))))
for vuelta in range(60):
    hol, Pp = holgura(vuelo)
    falta = hol - minimo(Pp)
    if falta.min() >= 0: break
    k = int(falta.argmin()); j = min(range(len(vuelo)), key=lambda i: abs(vuelo[i]['p'] - Pp[k]))
    vuelo[j]['pos'][1] = round(vuelo[j]['pos'][1] + max(15.0, -float(falta[k]) + 8), 1)
hol, Pp = holgura(vuelo)
print(f'vuelo: {len(vuelo)} claves · holgura mínima: casa {hol[Pp < P_CASA].min():.1f} m · subida/alto {hol[(Pp >= P_CASA) & (Pp < P_SIGUE)].min():.0f} m · '
      f'carretera {hol[(Pp >= P_SIGUE) & (Pp <= P_LLEGA)].min():.0f} m · Catedrales {hol[Pp > P_LLEGA].min():.0f} m')
print('  altura de la cámara sobre la carretera, cada 5 km:', [round(float(camy[int(i_de(km_ * 1000.0))] - suelo_ruta[int(i_de(km_ * 1000.0))])) for km_ in range(0, 55, 5)])
# la cámara de la casa no puede caer dentro de un edificio
def dentro_pol(x, z, an):
    c_ = False
    for i in range(len(an)):
        (x1, z1), (x2, z2) = an[i], an[i - 1]
        if (z1 > z) != (z2 > z) and x < (x2 - x1) * (z - z1) / (z2 - z1) + x1: c_ = not c_
    return c_
for v in vuelo[:2]:
    assert not any(dentro_pol(v['pos'][0], v['pos'][2], e['anillo']) for e in edificios), 'la cámara cae dentro de un edificio'
    print('  clave p =', v['p'], '· cámara a', round(v['pos'][1] - H(v['pos'][0], v['pos'][2]), 1), 'm del suelo')

escena = {
    'caja': {'x0': X0, 'z0': Z0, 'x1': X1, 'z1': Z1, 'tes': TES}, 'kx': round(KX, 2), 'kz': KZ, 'lat': CASA[0], 'lon': CASA[1],
    'casa': casa, 'destino': {'x': round(DEST[0], 1), 'z': round(DEST[1], 1), 'y': round(H(*DEST), 1), 'rumbo': [round(float(d_fin[0]), 4), round(float(d_fin[1]), 4)]},
    'kmTotal': RUTA_J['km'], 'kmFinal': S_TOT, 'minutos': RUTA_J['minutos'],
    'rasters': rasters, 'orto': orto, 'edificios': edificios,
    'cinta': cinta, 'hitos': hitos, 'vuelo': vuelo,
    'tramos': {'casa': P_CASA, 'alto': P_ALTO, 'limite': P_LIMITE, 'sigue': P_SIGUE, 'llega': P_LLEGA},
    'reserva': {'anillos': reserva, 'rotulo': [round(float(rot_lim[0]), 1), round(float(rot_lim[1]), 1)], 'playa': lim_playa,
                'nombre': 'Reserva de la Biosfera Río Eo, Oscos y Terras de Burón', 'areaKm2': RES_J['areaKm2']},
    'fuente': 'scripts/lugar-datos.py (agente Lugar 3D)', 'fecha': time.strftime('%Y-%m-%d'),
}

# ------------------------------------------------------------------ el mapa del plan B: ortofoto + relieve sombreado, norte arriba
MX0, MX1, MZ0, MZ1 = -14200.0, 3600.0, -35400.0, 2400.0         # 17,8 × 37,8 km
mapa = mar(wms_caja(MX0, MX1, MZ0, MZ1, 1000, 2124, 'pnoa-mapa-wms'), MX0, MX1, MZ0, MZ1)
Xg, Zg = rejilla(MX0, MX1, MZ0, MZ1, (MX1 - MX0) / 999)
hm = alt_xz(Xg, Zg)[:2124, :1000]
gy, gx = np.gradient(hm, (MX1 - MX0) / 999)
az_l, alt_l = math.radians(315), math.radians(42)
sombra = (math.sin(alt_l) + math.cos(alt_l) * (-gx * math.sin(az_l) + gy * math.cos(az_l))) / np.sqrt(1 + gx ** 2 + gy ** 2)
sombra = np.clip(sombra / math.sin(alt_l), 0.35, 1.35)
mp = np.asarray(mapa, np.float32)[:hm.shape[0], :hm.shape[1]]
g_ = mp.mean(-1, keepdims=True); mp = g_ + (mp - g_) * 0.8
mp = np.clip(mp * (0.55 + 0.45 * sombra[..., None]) * 1.05, 0, 255)
mar = (hm <= 0.5)
mp[mar] = mp[mar] * 0.55 + np.array([38, 62, 84], np.float32) * 0.45
im_m = Image.fromarray(mp.astype(np.uint8))
webp(im_m, 'mapa.webp', 70); webp(im_m.resize((600, int(600 * im_m.height / im_m.width)), Image.LANCZOS), 'mapa-600.webp', 72)
escena['mapa'] = {'x0': MX0, 'x1': MX1, 'z0': MZ0, 'z1': MZ1, 'w': im_m.width, 'h': im_m.height, 'archivos': {'alta': 'mapa.webp', 'baja': 'mapa-600.webp'}}

# ------------------------------------------------------------------ data/lugar-mapa.json: lo que necesita el plan B (ligero)
SITIOS = {e['tags'].get('name'): e for e in json.loads((CACHE / 'osm-corredor-sitios.json').read_text(encoding='utf-8'))['elements'] if e['type'] == 'node'}
lugares = []
for nombre_osm, nombre, tipo in [('Santalla', 'Santalla', 'pueblo'), ('Taramundi', 'Taramundi', 'pueblo'), ('A Veiga / Vegadeo', 'Vegadeo', 'villa'),
                                 ('Castropol', 'Castropol', 'villa'), ('Ribadeo', 'Ribadeo', 'villa')]:
    e = SITIOS[nombre_osm]; lugares.append({'nombre': nombre, 'tipo': tipo, 'lat': round(e['lat'], 5), 'lon': round(e['lon'], 5), 'osm': 'node/' + str(e['id'])})
lugares.append({'nombre': 'Ría del Eo', 'tipo': 'agua', 'lat': 43.49378, 'lon': -7.04660, 'osm': 'way/259612236'})
lugares.append({'nombre': 'Mar Cantábrico', 'tipo': 'mar', 'lat': 43.600, 'lon': -7.080, 'osm': 'relation/4674330'})
HI = RUTA_J['hitos']; kmh = {h['nombre']: h['km_desde_casa'] for h in HI}
RT = np.array(RUTA_J['ruta'])
def cotas(a, b):
    m_ = (RT[:, 3] >= a) & (RT[:, 3] <= b); return int(round(RT[m_, 2].max())), int(round(RT[m_, 2].min()))
tramos = []
for nombre, a, b, texto in [
        ('El monte', 0.0, kmh['A Garganta'], 'Sale de Santalla hacia el norte por la AS-27, entre prados y bosque, y sube por Los Oscos hasta el alto de A Garganta.'),
        ('Bajando al Eo', kmh['A Garganta'], kmh['Vegadeo'], 'Por la AS-11, de valle en valle, baja hasta Vegadeo, donde el río Eo se hace ría.'),
        ('La ría', kmh['Vegadeo'], kmh['Os Malatos'], 'Cruza el Eo en Ponte de Porto, entra en Galicia y sigue la orilla de la ría, con Castropol enfrente, hasta Ribadeo.'),
        ('La costa', kmh['Os Malatos'], RUTA_J['km'], 'Por la costa de Ribadeo, entre prados que se asoman al Cantábrico, hasta la bajada a la Playa de las Catedrales.')]:
    cmax, cmin = cotas(a, b)
    tramos.append({'nombre': nombre, 'desde': a, 'hasta': b, 'cotaMax': cmax, 'cotaMin': cmin, 'texto': texto})
pesos = lambda fs: round(sum((OUT / f).stat().st_size for f in fs) / 1048576 + 0.64 + 0.18, 1)   # + Three.js (655 KB) y la escena (~180 KB)
lig = [rasters['corredor60']['archivo'], rasters['casa']['archivo'], rasters['catedrales']['archivo'], rasters['lejos']['archivo'],
       orto['base']['archivos']['baja'], orto['lejos']['archivos']['baja'], orto['casa']['archivos']['baja'], orto['catedrales']['archivos']['baja']] +       [b['archivos']['baja'] for b in orto['bloques'] if 'archivos' in b]
mapa_j = {'lat': CASA[0], 'lon': CASA[1], 'kx': round(KX, 3), 'kz': KZ, 'mapa': escena['mapa'], 'lugares': lugares, 'tramos': tramos,
          'rotuloReserva': [round(float(geo(*rot_lim)[1]), 5), round(float(geo(*rot_lim)[0]), 5)], 'fases': escena['tramos'],
          'pesoLigeraMB': pesos(lig), 'fuente': 'scripts/lugar-datos.py', 'fecha': time.strftime('%Y-%m-%d')}
(DATA / 'lugar-mapa.json').write_text(json.dumps(mapa_j, ensure_ascii=False, indent=1), encoding='utf-8')
print('escrito data/lugar-mapa.json · tramos', [(t['nombre'], t['desde'], t['hasta'], t['cotaMax']) for t in tramos], '· 3D ligero', mapa_j['pesoLigeraMB'], 'MB')
(DATA / 'lugar-escena.json').write_text(json.dumps(escena, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
print('escrito data/lugar-escena.json', (DATA / 'lugar-escena.json').stat().st_size // 1024, 'KB')
tot = sum(f.stat().st_size for f in OUT.iterdir())
print('img/lugar/:', len(list(OUT.iterdir())), 'ficheros ·', tot // 1024, 'KB')

# ------------------------------------------------------------------ comprobaciones a ojo (no van a la web)
if COMPRUEBA:
    COMPRUEBA.mkdir(parents=True, exist_ok=True)
    L = 40.0; k0_ = int((ORTO_CASA - L) / (2 * ORTO_CASA) * CW); k1_ = CW - k0_
    im = orto_casa.crop((k0_, k0_, k1_, k1_)).resize((1000, 1000), Image.LANCZOS); dr = ImageDraw.Draw(im)
    px = lambda x, z: ((x + L) / (2 * L) * 1000, (z + L) / (2 * L) * 1000)
    for p in partes_casa: dr.line([px(*q) for q in p['anillo'] + p['anillo'][:1]], fill=(255, 60, 60), width=2)
    for v in vuelo[:2]: x, y = px(v['pos'][0], v['pos'][2]); dr.ellipse((x - 6, y - 6, x + 6, y + 6), outline=(255, 255, 255), width=2)
    xa, ya = px(*mundo(LG2, 0)); xb, yb = px(*mundo(-LG2, 0)); dr.line([xa, ya, xb, yb], fill=(0, 255, 255), width=2)
    xa, ya = px(*mundo(0, 0)); xb, yb = px(*mundo(0, 8)); dr.line([xa, ya, xb, yb], fill=(255, 255, 0), width=3)
    im.save(COMPRUEBA / 'lugar-casa-modelo.jpg', quality=88)
    # el mapa con la ruta, la Reserva y el recorrido de la cámara
    mm2 = im_m.copy(); dr = ImageDraw.Draw(mm2)
    pm = lambda x, z: ((x - MX0) / (MX1 - MX0) * mm2.width, (z - MZ0) / (MZ1 - MZ0) * mm2.height)
    for r in reserva: dr.line([pm(*q) for q in r], fill=(120, 255, 120), width=2)
    dr.line([pm(c_[0], c_[1]) for c_ in cinta], fill=(255, 150, 40), width=3)
    for v in vuelo: x, y = pm(v['pos'][0], v['pos'][2]); dr.ellipse((x - 2, y - 2, x + 2, y + 2), fill=(255, 255, 255))
    for h in hitos: x, y = pm(h['x'], h['z']); dr.text((x + 5, y - 6), h['nombre'], fill=(255, 255, 255))
    mm2.save(COMPRUEBA / 'lugar-mapa-ruta.jpg', quality=85)
    print('comprobaciones en', COMPRUEBA)
