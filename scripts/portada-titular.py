# Portada «Detrás del monte» · paso 2: el TITULAR «Veredas» trazado en SVG, en las coordenadas de la foto.
#   python -I -X utf8 scripts/portada-titular.py [--ver]
# «Veredas» va en el cielo, DETRÁS del monte: la capa del monte (scripts/portada-preparar.py, monte.png) le tapa el pie.
# Se sirve como trazado (no como texto con letra web): no espera a ninguna letra, cae exactamente donde se ha medido y es
# el «rótulo del hero servido como trazado SVG» del PLIEGO §5 bis. Letra: Funnel Display 800.
# La cresta no es recta: es una loma (el pico a la izquierda del centro y las dos laderas bajando). Con la base de las
# letras recta, las del medio se hundirían la mitad y las de los lados flotarían sobre el cielo. Por eso CADA LETRA va de
# pie y asoma lo mismo por detrás de los árboles que tiene delante: su base sigue la cresta SUAVIZADA (los pinos de la
# cresta, que suben y bajan unos pocos píxeles, son los que dan el borde irregular). El nombre queda en un arco suave,
# como la loma. Lo comprueba midiendo, letra a letra, qué parte tapa el monte (objetivo: entre un 15 y un 32 %).
# Sistema de coordenadas: el de la foto (2560×1920) con el cielo alargado EXT px hacia arriba: viewBox 0 -EXT 2560 1920+EXT.
# Dos composiciones: «ancho» (pantallas apaisadas: el nombre a lo ancho de la loma) y «alto» (móvil en vertical: más
# pequeño, sobre el pico, dentro de la ventana que enseña el móvil; ver css: --alto-x0 y --alto-ancho).
# Escribe partes/portada-titular.html (el <svg>) y data/portada.json (cajas, tapado por letra, contraste).
import sys, os, json, re
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.varLib.instancer import instantiateVariableFont

RAIZ = Path(__file__).resolve().parent.parent
P = RAIZ / 'ref/raw/portada'
W, H, EXT = 2560, 1920, 760
PESO = 800
TTF = RAIZ / 'ref/raw/fuentes/FunnelDisplay.ttf'
COLOR = os.environ.get('COLOR_TITULAR', '#1F4A2C')   # el verde del rótulo del logo (#175427), una pizca más claro sobre el cielo
TEXTO = 'Veredas'
fuente = instantiateVariableFont(TTFont(TTF), {'wght': PESO})
upm = fuente['head'].unitsPerEm
cmap = fuente.getBestCmap()
gs = fuente.getGlyphSet()
hmtx = fuente['hmtx']
CAP = fuente['OS/2'].sCapHeight / upm
XH = fuente['OS/2'].sxHeight / upm
TRACK = -0.012                                       # interletrado (em)
kern = {}
try:
    for lk in fuente['GPOS'].table.LookupList.Lookup:
        for st in lk.SubTable:
            st = getattr(st, 'ExtSubTable', st)
            if getattr(st, 'Format', 0) == 1 and hasattr(st, 'PairSet'):
                for g1, ps in zip(st.Coverage.glyphs, st.PairSet):
                    for pv in ps.PairValueRecord:
                        if pv.Value1 and getattr(pv.Value1, 'XAdvance', 0):
                            kern[(g1, pv.SecondGlyph)] = pv.Value1.XAdvance
except Exception as e:
    print('sin kerning', e)

cresta = json.loads((P / 'cresta.json').read_text(encoding='utf-8'))
cx_ = np.arange(0, W, cresta['paso']); cy_ = np.array(cresta['y'], float)
alfa = np.asarray(Image.open(P / 'monte.png'))[..., 3].astype(np.float32) / 255


def suave(sigma):
    m = int(3 * sigma / cresta['paso'])
    k = np.exp(-0.5 * (np.arange(-m, m + 1) * cresta['paso'] / sigma) ** 2); k /= k.sum()
    pad = len(k) // 2
    return np.convolve(np.pad(cy_, pad, mode='edge'), k, mode='valid')


def avances(tam):
    nombres = [cmap[ord(c)] for c in TEXTO]
    k = tam / upm
    xs, cx = [], 0.0
    for i, n in enumerate(nombres):
        xs.append(cx)
        cx += (hmtx[n][0] + (kern.get((n, nombres[i + 1]), 0) if i + 1 < len(nombres) else 0)) * k + TRACK * tam
    return nombres, xs, cx - TRACK * tam


def componer(x0, ancho, hundir, sigma):
    """las letras de TEXTO a lo ancho [x0, x0+ancho]; cada una con su base en la cresta suavizada + hundir·altura de x"""
    nombres, _, total = avances(1000)
    tam = 1000 * ancho / total
    nombres, xs, _ = avances(tam)
    k = tam / upm
    perfil = suave(sigma)
    letras = []
    for n, x in zip(nombres, xs):
        adv = hmtx[n][0] * k
        centro = x0 + x + adv / 2
        yc = float(np.interp(centro, cx_, perfil))
        base = yc + hundir * XH * tam
        letras.append({'g': n, 'x': x0 + x, 'base': base, 'adv': adv})
    return tam, letras


def trazado(tam, letras):
    k = tam / upm
    d = []
    for L in letras:
        pen = SVGPathPen(gs)
        gs[L['g']].draw(TransformPen(pen, (k, 0, 0, -k, L['x'], L['base'])))
        d.append(re.sub(r'-?\d+\.\d+', lambda m: str(round(float(m.group()))), pen.getCommands()))
    return ' '.join(x for x in d if x)


letra_pil = ImageFont.truetype(str(TTF), 100)
letra_pil.set_variation_by_axes([PESO])


def mascara_letras(tam, letras, esc=1.0):
    """la máscara de cada letra (y la de todas) a la escala esc"""
    w, h = round(W * esc), round((H + EXT) * esc)
    f = ImageFont.truetype(str(TTF), max(8, round(tam * esc))); f.set_variation_by_axes([PESO])
    todo = np.zeros((h, w), bool)
    por = []
    for L, c in zip(letras, TEXTO):
        sola = Image.new('L', (w, h), 0)
        ImageDraw.Draw(sola).text((L['x'] * esc, (L['base'] + EXT) * esc), c, font=f, fill=255, anchor='ls')
        m = np.asarray(sola) > 127
        todo |= m
        por.append(m)
    return todo, por


ALFA_MITAD = np.asarray(Image.fromarray((np.vstack([np.zeros((EXT, W), np.float32), alfa]) * 255).astype(np.uint8)).resize((W // 2, (H + EXT) // 2), Image.BILINEAR)).astype(np.float32) / 255


def medir(tam, letras, esc=0.5):
    todo, por = mascara_letras(tam, letras, esc)
    a = ALFA_MITAD if esc == 0.5 else np.vstack([np.zeros((EXT, W), np.float32), alfa])
    return todo, [float((a[m] > 0.5).mean()) for m in por]


def elegir(nombre, x0s, anchos, hundires, sigmas, cabe=None):
    """búsqueda: el nombre más grande cuyo tapado por letra quede entre 15 y 32 % (y lo más parejo posible)"""
    mejor = None
    for ancho in anchos:
        for x0 in x0s:
            if cabe and not cabe(x0, ancho):
                continue
            for hu in hundires:
                for sg in sigmas:
                    tam, letras = componer(x0, ancho, hu, sg)
                    _, tap = medir(tam, letras)
                    lo, hi = min(tap), max(tap)
                    if lo < 0.15 or hi > 0.32:
                        continue
                    nota = ancho - 1500 * (hi - lo) - 400 * abs(np.mean(tap) - 0.23)
                    if not mejor or nota > mejor[0]:
                        mejor = (nota, x0, ancho, hu, sg, tam, letras, tap)
        if mejor:
            break                                   # el ancho más grande que cumple
    if not mejor:
        raise SystemExit('ninguna composición «%s» cumple' % nombre)
    _, x0, ancho, hu, sg, tam, letras, tap = mejor
    _, tap = medir(tam, letras, 1.0)               # a tamaño completo, para el informe
    print('%-5s x0 %d ancho %d hundir %.2f sigma %d · cuerpo %d · tapado por letra %s' % (nombre, x0, ancho, hu, sg, tam, ' '.join('%.0f' % (100 * t) for t in tap)))
    return {'x0': x0, 'ancho': ancho, 'hundir': hu, 'sigma': sg, 'tam': tam, 'letras': letras, 'tapado': tap}


# «ancho»: el nombre a lo ancho de la loma (de x≈200 a x≈2350), en pantallas de 9:10 o más apaisadas
ANCHO = elegir('ancho', range(160, 461, 50), range(2100, 1499, -50), [0.18, 0.22, 0.26], [80, 140, 200])
# «alto»: la ventana del móvil vertical enseña de x=ALTO_X0 a ALTO_X0+ALTO_W (css --alto-x0, --alto-ancho)
ALTO_X0, ALTO_W = 120, 1840
ALTO = elegir('alto', range(ALTO_X0 + 70, ALTO_X0 + 200, 20), range(ALTO_W - 140, 799, -30), [0.18, 0.22, 0.26], [80, 140, 200],
              cabe=lambda x0, a: x0 + a <= ALTO_X0 + ALTO_W - 60)

svg = ['<svg class="portada__titular" viewBox="0 %d %d %d" preserveAspectRatio="none" aria-hidden="true" focusable="false">' % (-EXT, W, H + EXT)]
datos = {'foto': [W, H], 'ext': EXT, 'color': COLOR, 'alto_ventana': [ALTO_X0, ALTO_W], 'composiciones': {}}
for nombre, C in (('ancho', ANCHO), ('alto', ALTO)):
    svg.append('  <path class="portada__tit-%s" fill="%s" d="%s"/>' % (nombre, COLOR, trazado(C['tam'], C['letras'])))
    xs = [L['x'] for L in C['letras']]
    arriba = min(L['base'] for L in C['letras']) - CAP * C['tam']
    abajo = max(L['base'] for L in C['letras'])
    datos['composiciones'][nombre] = {
        'cuerpo': round(C['tam']), 'x0': round(min(xs)), 'x1': round(C['letras'][-1]['x'] + C['letras'][-1]['adv']),
        'arriba': round(arriba), 'abajo': round(abajo), 'tapado': [round(t, 3) for t in C['tapado']],
        'bases': [round(L['base']) for L in C['letras']]}
svg.append('</svg>')
(RAIZ / 'partes').mkdir(exist_ok=True)
(RAIZ / 'partes/portada-titular.html').write_text(
    '<!-- «Veredas» trazado (scripts/portada-titular.py): Funnel Display %d, en las coordenadas de la foto de portada '
    '(2560×1920, cielo alargado %d px). No editar a mano. -->\n' % (PESO, EXT) + '\n'.join(svg) + '\n', encoding='utf-8')
(RAIZ / 'data').mkdir(exist_ok=True)


# contraste del color del titular con el cielo de día (css --cielo-arriba / --cielo-abajo) en lo que se ve de cada letra
def lum(hexa):
    c = np.array([int(hexa[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    c = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    return float(0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2])


# el cielo de día que pinta el CSS (y portada-exportar.mjs en el JPG): paradas en coordenadas de la foto (y de -EXT a 1920)
CIELO = [[-EXT, '#9FC3D8'], [-250, '#BBD6E3'], [250, '#DCEAEF'], [650, '#EEF3F1'], [1920, '#F1F4F0']]
datos['cielo'] = CIELO
datos['contraste_cielo'] = {c: round((max(lum(c), lum(COLOR)) + 0.05) / (min(lum(c), lum(COLOR)) + 0.05), 2) for _, c in CIELO}
(RAIZ / 'data/portada.json').write_text(json.dumps(datos, ensure_ascii=False, indent=1), encoding='utf-8')
print('contraste con el cielo', datos['contraste_cielo'])
print('→ partes/portada-titular.html, data/portada.json')

if '--ver' in sys.argv:
    S = Path(os.environ.get('VER', P))
    monte = Image.open(P / 'monte.png')
    for nombre, C in (('ancho', ANCHO), ('alto', ALTO)):
        lienzo = Image.new('RGBA', (W, H + EXT))
        cie = np.linspace(0, 1, H + EXT)[:, None, None] ** 0.8
        ys = np.arange(-EXT, H)
        cielo = np.stack([np.interp(ys, [p for p, _ in CIELO], [int(c[1 + 2 * k:3 + 2 * k], 16) for _, c in CIELO]) for k in range(3)], -1)
        cielo = cielo[:, None, :].repeat(W, 1).astype(np.uint8)
        lienzo = Image.fromarray(np.dstack([cielo, np.full((H + EXT, W), 255, np.uint8)]), 'RGBA')
        m, _ = mascara_letras(C['tam'], C['letras'])
        col = Image.new('RGBA', (W, H + EXT), COLOR); col.putalpha(Image.fromarray((m * 255).astype(np.uint8)))
        lienzo.alpha_composite(col)
        lienzo.alpha_composite(monte, (0, EXT))
        if nombre == 'ancho':
            lienzo.crop((0, EXT - 260, W, EXT - 260 + 1440)).convert('RGB').resize((1280, 720), Image.LANCZOS).save(S / 'tit-ancho.jpg', quality=88)
        else:
            x0 = ALTO_X0
            lienzo.crop((x0, EXT - 560, x0 + ALTO_W, EXT - 560 + round(ALTO_W * 844 / 390 * 0.72))).convert('RGB').resize((390, round(390 * 844 / 390 * 0.72)), Image.LANCZOS).save(S / 'tit-alto.jpg', quality=88)
