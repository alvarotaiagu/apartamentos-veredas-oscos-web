# Utillaje común de los scripts lugar-* de Apartamentos Rurales Veredas (agente Lugar 3D).
# No se ejecuta solo: lo cargan lugar-casa.py, lugar-ruta.py y lugar-datos.py con runpy.
# Sale del de Mirador del Oso y Camín de Muniellos (mismas fuentes, otra caja).
#
# Fuentes (todas abiertas):
#   - MDT05 y MDT25 del IGN por WCS (servicios.idee.es/wcs-inspire/mdt)                 CC BY 4.0, © IGN
#   - Ortofoto PNOA por WMTS (www.ign.es/wmts/pnoa-ma)                                    CC BY 4.0, © IGN
#   - Edificios del Catastro INSPIRE (ovc.catastro.meh.es, WFS BU) y Consulta_DNPRC       © Dirección General del Catastro
#   - Cumbres, pueblos e iglesias de OpenStreetMap (Overpass o API 0.6)                   ODbL, © colaboradores de OSM
# Todo lo descargado se guarda en ref/raw/lugar-cache/ (no viaja a la web ni al repo).
import io, json, math, pathlib, re, time, urllib.request, urllib.parse
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from scipy import ndimage
import tifffile
from PIL import Image

R = pathlib.Path(__file__).resolve().parent.parent
CACHE = R / 'ref' / 'raw' / 'lugar-cache'; CACHE.mkdir(parents=True, exist_ok=True)
DATA = R / 'data'; DATA.mkdir(exist_ok=True)
UA = {'User-Agent': 'datos-mapa-script/1.0 (uso puntual)'}       # sin datos personales

# Caja de la escena (MDT25 del IGN): de Santalla (la casa) a la Playa de las Catedrales, con las sierras de los lados
# y un poco de mar. Dentro, dos cajas finas de MDT05: la casa y Las Catedrales. Si se cambian, borrar
# ref/raw/lugar-cache/mdt*.tif.
CAJA = dict(S=43.200, N=43.610, O=-7.250, E=-6.930)
LEJOS = dict(S=42.880, N=43.740, O=-7.540, E=-6.560)       # toda la Reserva (42,95-43,56 / −7,29 −6,82) con margen
FINAS = {'casa': dict(S=43.246, N=43.273, O=-7.044, E=-7.006), 'catedrales': dict(S=43.540, N=43.566, O=-7.180, E=-7.135)}


def bajar(url, destino, intentos=5, minimo=2000, espera=3, datos=None, cabeceras=None):
    if destino.exists() and destino.stat().st_size > minimo:
        return destino.read_bytes()
    for k in range(intentos):
        try:
            rq = urllib.request.Request(url, headers=cabeceras or UA, data=datos)
            b = urllib.request.urlopen(rq, timeout=240).read()
            if len(b) < minimo and b'<' in b[:200]:
                raise IOError(b[:120])
            destino.write_bytes(b); print('bajado', destino.name, len(b) // 1024, 'KB'); return b
        except Exception as e:
            print('falla', destino.name, str(e)[:90]); time.sleep(espera + 4 * k)
    raise SystemExit('No se pudo bajar ' + destino.name)


class Raster:
    def __init__(self, f):
        t = tifffile.TiffFile(f); p = t.pages[0]
        self.a = p.asarray().astype(np.float32)
        sx, sy = p.tags['ModelPixelScaleTag'].value[:2]
        tp = p.tags['ModelTiepointTag'].value
        self.O, self.N = tp[3], tp[4]; self.sx, self.sy = sx, sy
        self.E = self.O + sx * self.a.shape[1]; self.S = self.N - sy * self.a.shape[0]
        self.a[self.a < -100] = np.nan
        t.close()

    def dentro(self, lat, lon, margen=2):
        return ((lat > self.S + margen * self.sy) & (lat < self.N - margen * self.sy) &
                (lon > self.O + margen * self.sx) & (lon < self.E - margen * self.sx))

    def muestrea(self, lat, lon, orden=1):
        fil = (self.N - lat) / self.sy - 0.5; col = (lon - self.O) / self.sx - 0.5
        return ndimage.map_coordinates(self.a, [fil, col], order=orden, mode='nearest', prefilter=False)


def wcs(cov, S, N, O, E, nombre):
    url = ('https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage'
           f'&COVERAGEID={cov}&FORMAT=image/tiff&SUBSET=Lat({S},{N})&SUBSET=Long({O},{E})')
    bajar(url, CACHE / nombre)
    return Raster(CACHE / nombre)


def teselas(cov, S, N, O, E, nx, ny, base):
    out = []
    for i in range(nx):
        for j in range(ny):
            o, e = O + (E - O) * i / nx, O + (E - O) * (i + 1) / nx
            s, n = S + (N - S) * j / ny, S + (N - S) * (j + 1) / ny
            # solape de 0,004° para que el muestreo bilineal no caiga en el borde
            out.append(wcs(cov, round(s - 0.004, 5), round(n + 0.004, 5), round(o - 0.004, 5), round(e + 0.004, 5), f'{base}-{i}{j}.tif'))
    return out


_CAPAS = None


def capas():
    global _CAPAS
    if _CAPAS is None:
        finas = [wcs('Elevacion4258_5', b['S'], b['N'], b['O'], b['E'], f'mdt5-{n}.tif') for n, b in FINAS.items()]
        c = CAJA
        m25 = teselas('Elevacion4258_25', c['S'], c['N'], c['O'], c['E'], 2, 2, 'mdt25')
        l = LEJOS
        m25l = teselas('Elevacion4258_25', l['S'], l['N'], l['O'], l['E'], 3, 3, 'mdt25l')
        _CAPAS = [finas, m25, m25l]
    return _CAPAS


def altura_geo(lat, lon, solo25=False):
    """Altura (m) del MDT más fino que cubra cada punto (MDT05 y, fuera de su caja, MDT25)."""
    lat = np.asarray(lat, np.float64).ravel(); lon = np.asarray(lon, np.float64).ravel()
    h = np.full(lat.shape, np.nan)
    for capa in (capas()[1:] if solo25 else capas()):
        for r in capa:
            pend = np.isnan(h)
            if not pend.any():
                return h
            m = pend & r.dentro(lat, lon)
            if m.any():
                h[m] = r.muestrea(lat[m], lon[m])
    return h


def haversine(lat1, lon1, lat2, lon2):
    p1, p2 = np.radians(lat1), np.radians(lat2)
    a = np.sin((p2 - p1) / 2) ** 2 + np.cos(p1) * np.cos(p2) * np.sin(np.radians(lon2 - lon1) / 2) ** 2
    return 2 * 6371008.8 * np.arcsin(np.sqrt(a))


def rumbo(lat1, lon1, lat2, lon2):
    """Acimut inicial (grados desde el norte, en el sentido de las agujas) de 1 a 2."""
    p1, p2 = np.radians(lat1), np.radians(lat2); dl = np.radians(np.asarray(lon2) - lon1)
    y = np.sin(dl) * np.cos(p2); x = np.cos(p1) * np.sin(p2) - np.sin(p1) * np.cos(p2) * np.cos(dl)
    return (np.degrees(np.arctan2(y, x)) + 360) % 360


def destino(lat, lon, rumbo_g, d):
    """Punto a d metros de (lat, lon) con rumbo rumbo_g (gran círculo). Vectorizado en rumbo_g y d."""
    R0 = 6371008.8; p1 = math.radians(lat); l1 = math.radians(lon)
    th = np.radians(rumbo_g); dd = np.asarray(d, np.float64) / R0
    p2 = np.arcsin(np.sin(p1) * np.cos(dd) + np.cos(p1) * np.sin(dd) * np.cos(th))
    l2 = l1 + np.arctan2(np.sin(th) * np.sin(dd) * np.cos(p1), np.cos(dd) - np.sin(p1) * np.sin(p2))
    return np.degrees(p2), np.degrees(l2)


# Curvatura de la Tierra con refracción normal (k = 0,13): la caída a d m es d² (1 − k) / (2 R)
K_REFR = 0.13
def caida(d):
    return np.asarray(d, np.float64) ** 2 * (1 - K_REFR) / (2 * 6371008.8)


# ------------------------------------------------------------------ Catastro
def wfs_bu(tipo, S, O, N, E, nombre):
    url = (f'https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&version=2.0.0&request=GetFeature'
           f'&typenames={tipo}&srsname=EPSG::4258&bbox={S},{O},{N},{E}')
    return bajar(url, CACHE / nombre, minimo=600).decode('latin-1')


def dnprc(rc):
    url = 'https://ovc.catastro.meh.es/ovcservweb/OVCSWLocalizacionRC/OVCCallejero.asmx/Consulta_DNPRC?Provincia=&Municipio=&RC=' + rc
    return bajar(url, CACHE / f'dnprc-{rc}.xml', minimo=300, espera=2).decode('utf-8', 'replace')


def poligonos(xml):
    """[{id, pisos, bajo, anillos: [[(lat, lon), …]]}] de un GML de edificios del Catastro."""
    out = []
    for m in re.finditer(r'<(?:gml:featureMember|wfs:member|member)>(.*?)</(?:gml:featureMember|wfs:member|member)>', xml, re.S):
        f = m.group(1)
        lid = re.search(r'localId>([^<]+)', f)
        pis = re.search(r'numberOfFloorsAboveGround>(\d+)', f); baj = re.search(r'numberOfFloorsBelowGround>(\d+)', f)
        anillos = []
        for pl in re.findall(r'<gml:posList[^>]*>([^<]+)</gml:posList>', f):
            v = list(map(float, pl.split()))
            anillos.append([(v[i], v[i + 1]) for i in range(0, len(v), 2)])
        out.append({'id': lid.group(1) if lid else '?', 'pisos': int(pis.group(1)) if pis else None,
                    'bajo': int(baj.group(1)) if baj else 0, 'anillos': anillos})
    return out


def centroide(pts):
    a = cx = cy = 0.0
    for i in range(len(pts)):
        x0, y0 = pts[i - 1]; x1, y1 = pts[i]; c = x0 * y1 - x1 * y0
        a += c; cx += (x0 + x1) * c; cy += (y0 + y1) * c
    return (cx / (3 * a), cy / (3 * a), abs(a) / 2) if abs(a) > 1e-9 else (pts[0][0], pts[0][1], 0.0)


def centro_geo(anillo):
    """(lat, lon, m²) del centroide de un anillo [(lat, lon), …]."""
    # en metros desde el primer vértice: con grados × 111 km los productos cruzados pierden precisión (10 m de error)
    la0, lo0 = anillo[0]; k = math.cos(math.radians(la0))
    cy, cx, a = centroide([((q[0] - la0) * 110950, (q[1] - lo0) * 111320 * k) for q in anillo[:-1]])
    return la0 + cy / 110950, lo0 + cx / (111320 * k), a


# ------------------------------------------------------------------ OSM
OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.kumi.systems/api/interpreter',
            'https://overpass.private.coffee/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter']


def overpass(q, nombre):
    f = CACHE / nombre
    if f.exists() and f.stat().st_size > 50:
        return json.loads(f.read_text(encoding='utf-8'))
    datos = urllib.parse.urlencode({'data': q}).encode()
    for k in range(3):
        for url in OVERPASS:
            try:
                rq = urllib.request.Request(url, headers=UA, data=datos)
                b = urllib.request.urlopen(rq, timeout=200).read()
                j = json.loads(b)
                f.write_text(json.dumps(j, ensure_ascii=False), encoding='utf-8'); print('overpass', nombre, len(j.get('elements', [])), 'elementos', url.split('/')[2])
                return j
            except Exception as e:
                print('overpass falla', url.split('/')[2], str(e)[:80])
        time.sleep(5 + 5 * k)
    raise SystemExit('Overpass no responde: ' + nombre)


# ------------------------------------------------------------------ ortofotos (WMTS del PNOA, teselas en caché)
def tesela(zoom, c, r):
    f = CACHE / f'wmts{zoom}' / f'{c}-{r}.jpg'
    if f.exists() and f.stat().st_size > 300:
        return f
    f.parent.mkdir(exist_ok=True)
    url = ('https://www.ign.es/wmts/pnoa-ma?layer=OI.OrthoimageCoverage&style=default&tilematrixset=GoogleMapsCompatible'
           f'&Service=WMTS&Request=GetTile&Version=1.0.0&Format=image/jpeg&TileMatrix={zoom}&TileCol={c}&TileRow={r}')
    try:
        bajar(url, f, minimo=300, espera=1, intentos=3)
    except SystemExit:
        # alguna tesela da 502 siempre: se rehace con sus cuatro hijas del nivel de abajo (por debajo de z14 el WMTS
        # sirve otro mosaico, de satélite y con nubes: no se rellena con el de arriba)
        if zoom >= 20: raise
        print('  tesela', zoom, c, r, 'sin servir: se rehace con las de z' + str(zoom + 1))
        im = Image.new('RGB', (512, 512))
        for dc in (0, 1):
            for dr in (0, 1):
                im.paste(Image.open(tesela(zoom + 1, 2 * c + dc, 2 * r + dr)).convert('RGB'), (dc * 256, dr * 256))
        im.resize((256, 256), Image.LANCZOS).save(f, quality=90)
    return f


def orto_geo(S, N, O, E, zoom, W, H):
    """Ortofoto PNOA de la caja geográfica, reproyectada a una rejilla regular en grados (W × H)."""
    n = 2 ** zoom
    tx = lambda lon: (np.asarray(lon, np.float64) + 180) / 360 * n
    ty = lambda lat: (1 - np.arcsinh(np.tan(np.radians(np.asarray(lat, np.float64)))) / np.pi) / 2 * n
    tx0, tx1, ty0, ty1 = float(tx(O)), float(tx(E)), float(ty(N)), float(ty(S))
    cols = range(int(tx0), int(tx1) + 1); filas = range(int(ty0), int(ty1) + 1)
    pares = [(cc, rr) for cc in cols for rr in filas]
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(lambda p: tesela(zoom, *p), pares))
    lienzo = Image.new('RGB', (len(cols) * 256, len(filas) * 256))
    for i, cc in enumerate(cols):
        for j, rr in enumerate(filas):
            lienzo.paste(Image.open(tesela(zoom, cc, rr)).convert('RGB'), (i * 256, j * 256))
    A = np.asarray(lienzo, np.float32)
    W2, H2 = W * 2, H * 2
    lat = N - (np.arange(H2) + 0.5) / H2 * (N - S); lon = O + (np.arange(W2) + 0.5) / W2 * (E - O)
    py = (ty(lat) - int(ty0)) * 256 - 0.5; px = (tx(lon) - int(tx0)) * 256 - 0.5
    PY, PX = np.meshgrid(py, px, indexing='ij')
    out = np.stack([ndimage.map_coordinates(A[..., k], [PY, PX], order=1, mode='nearest') for k in range(3)], -1)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8)).resize((W, H), Image.LANCZOS)


def dentro_poligono(P, poli):
    """Máscara de los puntos P (n × 2) dentro del anillo poli (m × 2), por paridad de cruces."""
    P = np.asarray(P, np.float64); V = np.asarray(poli, np.float64)
    x, y = P[:, 0][:, None], P[:, 1][:, None]
    x0, y0 = V[:-1, 0][None], V[:-1, 1][None]; x1, y1 = V[1:, 0][None], V[1:, 1][None]
    cruza = ((y0 > y) != (y1 > y)) & (x < (x1 - x0) * (y - y0) / np.where(y1 == y0, 1e-12, y1 - y0) + x0)
    return (cruza.sum(1) % 2) == 1


# ------------------------------------------------------------------ ortofoto grande por WMS (sin nubes)
# El WMTS del PNOA, por debajo de z14 (~14 m/px), sirve un mosaico de satélite con nubes sobre la costa; el WMS hace
# lo mismo por encima de ~15 m/px. Para cajas grandes se pide el WMS por trozos a <= 10 m/px (es el PNOA de verdad)
# y se reduce después. EPSG:4326 en WMS 1.3.0: BBOX = lat_min, lon_min, lat_max, lon_max.
def orto_wms(S, N, O, E, W, H, nombre, res=10.0, trozo=2000):
    f = CACHE / (nombre + '.png')
    if f.exists():
        return Image.open(f).convert('RGB')
    from PIL import ImageFile
    kx = 111320 * math.cos(math.radians((S + N) / 2))
    WT = int(math.ceil((E - O) * kx / res)); HT = int(math.ceil((N - S) * 110950 / res))
    nx = int(math.ceil(WT / trozo)); ny = int(math.ceil(HT / trozo))
    lienzo = Image.new('RGB', (WT, HT))
    d = CACHE / 'wms'; d.mkdir(exist_ok=True)
    def trozo_wms(o, e, s_, n, w, h, dest, nivel=0):
        """Un trozo del WMS; si el servidor lo rechaza (502 seguido), se pide en cuatro trozos más pequeños."""
        url = ('https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES='
               f'&CRS=EPSG:4326&BBOX={s_:.6f},{o:.6f},{n:.6f},{e:.6f}&WIDTH={w}&HEIGHT={h}&FORMAT=image/jpeg')
        for k in range(4):
            try:
                bajar(url, dest, minimo=1500, intentos=3)
            except SystemExit:
                break
            try:
                im = Image.open(dest); im.load(); return im.convert('RGB')    # una descarga cortada no se acepta
            except Exception:
                print('  trozo cortado, otra vez:', dest.name); dest.unlink(); time.sleep(3 + 3 * k)
        if nivel >= 3: raise SystemExit('WMS: no hay forma de bajar ' + dest.name)
        print('  se parte en cuatro:', dest.name)
        out = Image.new('RGB', (w, h)); w2, h2 = w // 2, h // 2; om, nm = o + (e - o) * w2 / w, n - (n - s_) * h2 / h
        for (a0, a1, px, pw), (b0, b1, py, ph) in [(c1, c2) for c1 in ((o, om, 0, w2), (om, e, w2, w - w2)) for c2 in ((n, nm, 0, h2), (nm, s_, h2, h - h2))]:
            sub = trozo_wms(a0, a1, b1, b0, pw, ph, dest.with_name(dest.stem + f'-{px}-{py}.jpg'), nivel + 1)
            out.paste(sub, (px, py))
        return out

    for i in range(nx):
        for j in range(ny):
            x0, x1 = round(i * WT / nx), round((i + 1) * WT / nx); y0, y1 = round(j * HT / ny), round((j + 1) * HT / ny)
            o, e = O + (E - O) * x0 / WT, O + (E - O) * x1 / WT; n, s_ = N - (N - S) * y0 / HT, N - (N - S) * y1 / HT
            im = trozo_wms(o, e, s_, n, x1 - x0, y1 - y0, d / f'{nombre}-{i}-{j}.jpg')
            lienzo.paste(im.resize((x1 - x0, y1 - y0)), (x0, y0))
    out = lienzo.resize((W, H), Image.LANCZOS)
    out.save(f); print('ortofoto WMS', nombre, out.size, f'{nx}x{ny} trozos a {res:g} m/px')
    return out
