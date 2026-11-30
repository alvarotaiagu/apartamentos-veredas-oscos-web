# El pie «de noche»: la casa al anochecer, el objeto de la portada terminado (PLIEGO §5 bis).
#   python -I -X utf8 scripts/pie-noche.py [--ver]
# Su foto del anochecer (ref/origen/2025_10_contacto_veredas_santalla1.jpeg, 2040×1536, casi desde el mismo sitio que la de
# portada: cielo rosa y violeta, el monte ya negro, la farola encendida). Es blanda (nitidez 0,33): se sirve a 1020 px como
# mucho y en la página nunca a pantalla completa.
# Lo mismo que la portada, de noche: «Veredas» detrás del monte, con la base de cada letra en la cresta suavizada. De día
# las letras son verdes sobre el cielo claro; de noche, claras (el rosa pálido del cielo) sobre el cielo encendido, y el
# monte negro les tapa el pie. Gradación: ninguna (los colores son los suyos y de ellos sale la paleta del anochecer);
# solo un pelo de reducción de ruido en lo muy oscuro.
# Escribe img/noche/noche-<ancho>.{webp,jpg} y data/noche.json (colores medidos del cielo).
import sys, os, json
from pathlib import Path
import numpy as np
import cv2
from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
ORIGEN = RAIZ / 'ref/origen/2025_10_contacto_veredas_santalla1.jpeg'
DEST = RAIZ / 'img/noche'; DEST.mkdir(parents=True, exist_ok=True)
TTF = RAIZ / 'ref/raw/fuentes/FunnelDisplay.ttf'
COLOR = '#F6E4EF'
src = np.asarray(Image.open(ORIGEN).convert('RGB')).astype(np.float32) / 255
H, W, _ = src.shape
lum = src.mean(2)
# el monte: lo muy oscuro unido al borde de abajo; el cielo, lo de arriba
oscuro = (lum < 0.11).astype(np.uint8)
oscuro = cv2.morphologyEx(oscuro, cv2.MORPH_CLOSE, np.ones((7, 7), np.uint8))
cresta = []
for x in range(W):
    col = oscuro[:, x]
    y = next((y for y in range(int(H * 0.05), H - 12) if col[y:y + 12].all()), H)
    cresta.append(y)
cresta = np.array(cresta, float)
# alfa del monte (suave): 1 en lo oscuro bajo la cresta
alfa = np.clip((0.16 - lum) / 0.07, 0, 1)
debajo = np.arange(H)[:, None] >= (cresta[None, :] - 6)
alfa = np.where(debajo, alfa, 0).astype(np.float32)
alfa[np.arange(H)[:, None] > cresta[None, :] + 25] = 1
alfa = cv2.GaussianBlur(alfa, (0, 0), 1.0)

# las letras: lo más ancho que quepa sobre la loma, de x=6 % a x=94 %
sig = 60
k = np.exp(-0.5 * (np.arange(-3 * sig, 3 * sig + 1) / sig) ** 2); k /= k.sum()
suave = np.convolve(np.pad(cresta, 3 * sig, mode='edge'), k, mode='valid')
TEXTO = 'Veredas'


def poner(x0, x1):
    """las letras de x0 a x1, cada una con la base en la cresta suavizada; devuelve la capa y el punto más alto"""
    f0 = ImageFont.truetype(str(TTF), 1000); f0.set_variation_by_axes([800])
    tam = round(1000 * (x1 - x0) / f0.getlength(TEXTO))
    f = ImageFont.truetype(str(TTF), tam); f.set_variation_by_axes([800])
    capa = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(capa)
    for i, c in enumerate(TEXTO):
        x = x0 + f.getlength(TEXTO[:i])
        cx = x + f.getlength(c) / 2
        base = float(np.interp(cx, np.arange(W), suave)) + 0.24 * 0.5 * tam
        d.text((x, base), c, font=f, fill=255, anchor='ls')
    m = np.asarray(capa) > 127
    return capa, int(np.argmax(m.any(1))), tam


# lo más ancho que quepa sin que ninguna letra pase del 5 % de arriba, centrado en la loma
for media in np.arange(0.40, 0.20, -0.01):
    capa, arriba, tam = poner((0.52 - media) * W, (0.52 + media) * W)
    if arriba >= 0.05 * H:
        break
print('ancho %.0f %% · cuerpo %d · arriba %d' % (200 * media, tam, arriba))
letras = np.asarray(capa).astype(np.float32) / 255 * (1 - alfa)
col = np.array([int(COLOR[i:i + 2], 16) / 255 for i in (1, 3, 5)])
out = src * (1 - letras[..., None] * 0.94) + col * letras[..., None] * 0.94
# ruido de lo muy oscuro
suav = cv2.bilateralFilter(out.astype(np.float32), 7, 0.06, 5)
w8 = np.clip((0.10 - lum) / 0.08, 0, 1)[..., None]
out = out * (1 - 0.7 * w8) + suav * 0.7 * w8
img = Image.fromarray((np.clip(out, 0, 1) * 255 + 0.5).astype(np.uint8))
anchos = [640, 1020]
for a in anchos:
    r = img.resize((a, round(H * a / W)), Image.LANCZOS)
    r.save(DEST / f'noche-{a}.jpg', quality=82, optimize=True, progressive=True)
    r.save(DEST / f'noche-{a}.webp', quality=80, method=6)
cielo = src[: int(H * 0.22)].reshape(-1, 3)
datos = {'ancho': 1020, 'alto': round(H * 1020 / W), 'anchos': anchos, 'color_letras': COLOR,
         'cielo_mediana': '#%02X%02X%02X' % tuple(int(v * 255) for v in np.median(cielo, 0)),
         'tapado_medio': round(float(((np.asarray(capa) > 127) & (alfa > 0.5)).sum() / max(1, (np.asarray(capa) > 127).sum())), 3)}
(RAIZ / 'data/noche.json').write_text(json.dumps(datos, ensure_ascii=False, indent=1), encoding='utf-8')
print('→ img/noche/', datos)
if '--ver' in sys.argv:
    S = Path(os.environ.get('VER', DEST))
    img.resize((1020, round(H * 1020 / W)), Image.LANCZOS).save(S / 'ver-noche.jpg', quality=88)
