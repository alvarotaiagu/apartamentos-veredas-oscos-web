# Favicons, logo, manifest e imagen og (1200×630).
#   python -I -X utf8 scripts/marca.py   → marca/*, manifest.json, img/og.jpg
# - El LOGO va TAL CUAL: no se redibuja, ni se vectoriza, ni se recolorea, ni se anima. Solo se le quita el margen
#   transparente. Dos versiones suyas: la de color (2025_04_LogoV1-08.png: la ardilla marrón #412A17 y «Veredas» en verde
#   #175427; OJO, en ref/DATOS está al revés: la -08 es la de color y la LogoV1 la negra) para lo claro, y la blanca
#   (2025_09_Logo_Veredas_Blanca.png) para el pie de noche. Ningún vector: a PENDIENTES.
# - La imagen og: la portada compuesta (cielo de día, «Veredas» y el monte con la casa), de los mismos másteres.
import base64, json
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

RAIZ = Path(__file__).resolve().parent.parent
O = RAIZ / 'ref/origen'
(RAIZ / 'marca').mkdir(exist_ok=True)


def recortar(f):
    im = Image.open(f).convert('RGBA')
    return im.crop(im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox())


color = recortar(O / '2025_04_LogoV1-08.png')
blanco = recortar(O / '2025_09_Logo_Veredas_Blanca.png')
print('logo color', color.size, '· blanco', blanco.size)
for im, n, alto in ((color, 'logo', 160), (blanco, 'logo-blanco', 160)):
    r = im.resize((round(im.width * alto / im.height), alto), Image.LANCZOS)
    r.save(RAIZ / 'marca' / f'{n}.png', optimize=True)
    print(' ', n, r.size)


def icono(lado, f, margen):
    im = Image.new('RGBA', (lado, lado), '#FBFCFB')
    w = int(lado * (1 - 2 * margen))
    r = color.copy(); r.thumbnail((w, w), Image.LANCZOS)
    im.alpha_composite(r, ((lado - r.width) // 2, (lado - r.height) // 2))
    im.convert('RGB').save(RAIZ / 'marca' / f)


icono(32, 'favicon-32.png', 0.02)
icono(180, 'apple-touch-icon.png', 0.08)
icono(512, 'icono-512.png', 0.10)
peq = color.copy(); peq.thumbnail((128, 128), Image.LANCZOS)
from io import BytesIO
b = BytesIO(); peq.save(b, 'PNG', optimize=True)
(RAIZ / 'marca/favicon.svg').write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="10" fill="#FBFCFB"/>'
    '<image x="3" y="%d" width="58" height="%d" href="data:image/png;base64,%s"/></svg>\n' % (
        round(32 - 29 * peq.height / peq.width), round(58 * peq.height / peq.width), base64.b64encode(b.getvalue()).decode()), encoding='utf-8')
(RAIZ / 'manifest.json').write_text(json.dumps({
    'name': 'Apartamentos Rurales Veredas · Santalla, Los Oscos', 'short_name': 'Veredas', 'lang': 'es', 'start_url': './',
    'display': 'browser', 'background_color': '#EDF3F3', 'theme_color': '#175427',
    'icons': [{'src': 'marca/icono-512.png', 'sizes': '512x512', 'type': 'image/png'}, {'src': 'marca/apple-touch-icon.png', 'sizes': '180x180', 'type': 'image/png'}]},
    ensure_ascii=False, indent=1), encoding='utf-8')

# ---- og: 1200 × 630, la portada compuesta (cielo, titular «ancho», monte)
P = json.loads((RAIZ / 'data/portada.json').read_text(encoding='utf-8'))
W, H, EXT = 2560, 1920, P['ext']
CIELO = P['cielo']
ys = np.arange(-EXT, H)
cie = np.stack([np.interp(ys, [p for p, _ in CIELO], [int(c[1 + 2 * k:3 + 2 * k], 16) for _, c in CIELO]) for k in range(3)], -1)
lienzo = Image.fromarray(cie[:, None, :].repeat(W, 1).astype(np.uint8)).convert('RGBA')
import re
svg = (RAIZ / 'partes/portada-titular.html').read_text(encoding='utf-8')
# el titular se pinta con la misma letra en PIL a partir de las bases medidas (PIL no lee SVG)
C = P['composiciones']['ancho']
f = ImageFont.truetype(str(RAIZ / 'ref/raw/fuentes/FunnelDisplay.ttf'), C['cuerpo']); f.set_variation_by_axes([800])
capa = Image.new('L', lienzo.size, 0); d = ImageDraw.Draw(capa)
x = C['x0']
for i, c in enumerate('Veredas'):
    xi = C['x0'] + (f.getlength('Veredas'[:i]) * (C['x1'] - C['x0']) / f.getlength('Veredas'))
    d.text((xi, C['bases'][i] + EXT), c, font=f, fill=255, anchor='ls')
col = Image.new('RGBA', lienzo.size, P['color']); col.putalpha(capa)
lienzo.alpha_composite(col)
lienzo.alpha_composite(Image.open(RAIZ / 'ref/raw/portada/monte.png'), (0, EXT))
alto = round(W * 630 / 1200)
y0 = EXT - 140
og = lienzo.crop((0, y0, W, y0 + alto)).resize((1200, 630), Image.LANCZOS).convert('RGB')
(RAIZ / 'img').mkdir(exist_ok=True)
og.save(RAIZ / 'img/og.jpg', quality=84, optimize=True, progressive=True)
print('→ marca/, manifest.json, img/og.jpg')
