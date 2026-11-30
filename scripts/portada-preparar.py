# Portada «Detrás del monte» · paso 1: PREPARAR la foto de la casa de día y separar el cielo (reproducible).
#   python -I -X utf8 scripts/portada-preparar.py [--ver]
# Entrada: ref/origen/2021_06_P1070367-scaled.jpg (2560×1920, de día desde arriba, junto a la barandilla). Nitidez justa
# (0,50): se sirve como mucho a su tamaño, nunca ampliada.
# Qué hace:
#   1. GRADACIÓN suave y creíble (ni HDR ni verdes saturados): niveles al 0,3 / 99,7 % solo con lo que no es cielo, una
#      curva en S muy floja, la dominante amarilla de la tarde un 25 % hacia el neutro y la saturación al 93 % (el verde
#      del monte y el ocre del otoño se quedan como están, algo más quietos).
#   2. LA MATRÍCULA del coche gris de la derecha, PIXELADA (bloques de 9 px y un desenfoque encima): sí o sí. El coche se
#      queda: quitarlo entero deja la calle y el muro de piedra rehechos a mano a 2560 px, y no queda limpio. En las
#      composiciones de móvil queda fuera del encuadre; en las apaisadas, pequeño en la esquina derecha.
#   3. EL CIELO: la foto lo trae QUEMADO (255, 255, 255 casi entero; algo de cian arriba a la derecha). Se separa por luz
#      y saturación, unido al borde de arriba, y el borde (las puntas de los pinos, los cables) se afina con un filtro
#      guiado: alfa suave, sin escalón. El color del borde se «descontamina» (se le quita el blanco del cielo que lo
#      ilumina por detrás) para que no quede halo claro al ponerlo sobre otro cielo. El cielo nuevo lo pinta la página
#      (css: --cielo-*), así que no hay foto de cielo: se alarga hacia arriba lo que haga falta sin ampliar nada.
# Salidas (ref/raw/portada/, al .gitignore):
#   monte.png    RGBA 2560×1920: el monte y la casa, con el cielo transparente (la capa de delante)
#   gradada.png  RGB: la foto gradada entera (para comparar)
#   cresta.json  el perfil de la cresta (y del primer píxel de monte por columna, de 8 en 8 px) para el titular
import sys, os, json
from pathlib import Path
import numpy as np
import cv2
from PIL import Image

RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = RAIZ / 'ref/origen/2021_06_P1070367-scaled.jpg'
DEST = RAIZ / 'ref/raw/portada'
DEST.mkdir(parents=True, exist_ok=True)
MATRICULA = (2244, 1374, 2346, 1406)        # x0, y0, x1, y1 (medida a mano: el rectángulo blanco bajo la parrilla)

src = np.asarray(Image.open(ORIGEN).convert('RGB')).astype(np.float32) / 255.0
H, W, _ = src.shape

# ---------- 3a. la máscara del cielo (antes de gradar: con la luz de la foto tal cual)
lum = src.mean(2)
sat = src.max(2) - src.min(2)
# blanco quemado, o el cian claro de arriba a la derecha (203, 248, 254)
cian = (src[..., 1] > 0.9) & (src[..., 2] > 0.9) & (src[..., 0] > 0.72)
cielo_duro = (((lum > 0.86) & (sat < 0.16)) | cian).astype(np.uint8)
# solo lo que toca el borde de arriba (el blanco de las paredes y el coche no es cielo)
n, lab = cv2.connectedComponents(cielo_duro, connectivity=4)
arriba = set(np.unique(lab[0, :])) - {0}
cielo = np.isin(lab, list(arriba)).astype(np.float32)
# los huecos pequeños dentro del cielo (motas) se cierran; los cables se quedan
cielo = cv2.morphologyEx(cielo, cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8))
# por debajo de la cresta no hay cielo (las nubecillas de luz entre los árboles bajos no lo son)
prof = np.argmax(cielo < 0.5, axis=0)       # primera fila sin cielo por columna
# alfa suave en el borde: «cuánto cielo» por luz y saturación, solo en una banda de 14 px junto al borde duro
blando = np.clip((lum - 0.70) / 0.22, 0, 1) * np.maximum(np.clip((0.22 - sat) / 0.12, 0, 1), cian.astype(np.float32))
banda = cv2.dilate(cielo, np.ones((29, 29), np.uint8)) - cv2.erode(cielo, np.ones((5, 5), np.uint8))
a_cielo = np.where(banda > 0, np.maximum(cielo * 0.0, blando) * (cv2.dilate(cielo, np.ones((29, 29), np.uint8))), cielo)
a_cielo = np.clip(np.maximum(a_cielo, cv2.erode(cielo, np.ones((5, 5), np.uint8))), 0, 1)


def guiado(I, p, r, eps):
    caja = lambda z: cv2.boxFilter(z, -1, (2 * r + 1, 2 * r + 1), borderType=cv2.BORDER_REFLECT)
    mI, mp = caja(I), caja(p)
    cov = caja(I * p) - mI * mp
    var = caja(I * I) - mI * mI
    a = cov / (var + eps); b = mp - a * mI
    return caja(a) * I + caja(b)


a_cielo = np.clip(guiado(lum.astype(np.float32), a_cielo.astype(np.float32), 3, 1e-3), 0, 1)
a_cielo[a_cielo < 0.04] = 0
a_cielo[a_cielo > 0.97] = 1
alfa = 1 - a_cielo                          # alfa del monte

# ---------- 1. gradación (sobre lo que no es cielo)
g = src.copy()
tierra = alfa > 0.9
lo = np.percentile(g[tierra], 0.3, axis=0)
hi = np.percentile(g[tierra], 99.7, axis=0)
lo, hi = lo.min(), hi.max()                 # niveles comunes: no cambian el color
g = np.clip((g - lo) / (hi - lo), 0, 1)
medias = g[tierra].mean(0)
gan = 1 + 0.25 * (medias.mean() / medias - 1)  # la dominante amarilla de la tarde, un 25 % hacia el neutro
g = np.clip(g * gan, 0, 1)
s = lambda x: x + 0.09 * (x - 0.5) * (1 - np.abs(2 * x - 1))   # sombras un pelo abajo, luces un pelo arriba
g = np.clip(s(g), 0, 1)                     # S muy floja
y = (g * np.array([0.299, 0.587, 0.114])).sum(2, keepdims=True)
g = np.clip(y + (g - y) * 0.93, 0, 1)
print('niveles', round(float(lo), 3), round(float(hi), 3), 'ganancias', gan.round(3))

# ---------- 2. la matrícula, pixelada
x0, y0, x1, y1 = MATRICULA
trozo = g[y0:y1, x0:x1]
peq = cv2.resize(trozo, ((x1 - x0) // 9 + 1, (y1 - y0) // 9 + 1), interpolation=cv2.INTER_AREA)
pix = cv2.resize(peq, (x1 - x0, y1 - y0), interpolation=cv2.INTER_NEAREST)
g[y0:y1, x0:x1] = cv2.GaussianBlur(pix, (0, 0), 2.2)

# ---------- 3b. descontaminar el borde: F = (I - (1-α)·B) / α, con B el blanco del cielo de la foto
B = np.array([0.985, 1.0, 1.0], np.float32)
Bg = np.clip(s(np.clip((B - lo) / (hi - lo), 0, 1) * gan), 0, 1)
borde = (alfa > 0.02) & (alfa < 0.98)
A = np.maximum(alfa[..., None], 0.12)
F = np.clip((g - (1 - A) * Bg) / A, 0, 1)
g2 = np.where(borde[..., None], F, g)
# el borde, un poco más oscuro que la media de lo de dentro: casi nunca queda «brillo» de cielo
rgba = np.dstack([g2, alfa]).astype(np.float32)
out = (rgba * 255 + 0.5).astype(np.uint8)
Image.fromarray(out, 'RGBA').save(DEST / 'monte.png', compress_level=3)
Image.fromarray((g * 255 + 0.5).astype(np.uint8)).save(DEST / 'gradada.png', compress_level=3)

# ---------- el perfil de la cresta (para el titular)
paso = 8
cresta = []
for x in range(0, W, paso):
    col = alfa[:, x] > 0.5
    # primera fila con 10 seguidas de monte (los cables cruzan el cielo y no cuentan)
    yv = next((y for y in range(H - 10) if col[y:y + 10].all()), H)
    cresta.append(int(yv))
(DEST / 'cresta.json').write_text(json.dumps({'ancho': W, 'alto': H, 'paso': paso, 'y': cresta}), encoding='utf-8')
print('→ monte.png, gradada.png, cresta.json · cielo %.1f %% de la foto' % (100 * (alfa < 0.5).mean()))
for n_, (a, b, c, d) in {'tejado': (1100, 1150, 1400, 1300), 'piedra': (1300, 1550, 1450, 1650), 'bosque': (900, 700, 1200, 900)}.items():
    print('  %-8s' % n_, (g[b:d, a:c].reshape(-1, 3).mean(0) * 255).round().astype(int))

if '--ver' in sys.argv:
    S = Path(os.environ.get('VER', DEST))
    o = (src * 255).astype(np.uint8); gg = (g2 * 255).astype(np.uint8)
    # el borde sobre un cielo de prueba azul, a tamaño completo (para ver si hay halo)
    cie = np.zeros_like(g2); cie[:] = np.array([0.70, 0.82, 0.90])
    comp = (alfa[..., None] * g2 + (1 - alfa[..., None]) * cie)
    comp = (comp * 255).astype(np.uint8)
    for nm, (x, yy) in {'cresta': (500, 200), 'cresta-der': (1700, 330), 'cables': (0, 450), 'matricula': (2150, 1250)}.items():
        Image.fromarray(np.concatenate([o[yy:yy + 400, x:x + 600], comp[yy:yy + 400, x:x + 600]], 1)).save(S / f'ver-{nm}.png')
    Image.fromarray(comp).resize((1280, 960), Image.LANCZOS).save(S / 'ver-entera.jpg', quality=88)
