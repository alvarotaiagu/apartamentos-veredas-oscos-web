# Fotos de la casa y de los dos apartamentos → img/fotos/ en WebP y JPG a sus tamaños, NUNCA ampliadas (regla dura).
#   python -I -X utf8 scripts/fotos.py
# - Anchos: el real (como mucho 1600) y, si pasa de 760 px, también 640 (móvil) y 1024. En la página cada <img> lleva su
#   ancho real en --nat y el CSS no la deja pasar de ahí (construir.mjs).
# - Gradación suave y común (receta de ../mirador-del-oso-web): sus interiores salen muy naranjas (paredes amarillo-naranja
#   y luz cálida): un 28 % del tinte fuera, sin dejarlos fríos; extremos recortados al 0,4 %, gamma 0,95 y saturación al
#   92 %. Solo color: ni recorte ni fondo nuevo.
# - Cada foto MIRADA antes de asignarla (hojas de contacto en ref/raw/hoja-*.jpg y la comparación por correlación):
#   · Su biblioteca trae duplicados: Oscos11 = P1070242, Oscos13 = P1070243, Oscos14 = P1070250 (las de 2560 son las
#     mismas y más blandas: se usan las de 1600), Oscos111 = Oscos-46, Oscos25 = 25-1 = 52, 30 = 30-1, 33 = 33-1,
#     34 = 34-1 = 113. Casi iguales: Oscos5 ≈ 14, 749f ≈ 13, P1070255 ≈ Oscos8 (se queda una de cada par).
#   · El Alpendre: el álbum viejo de su web (2021_06_EL-ALPENDRE-1…20, 800 px con marca de agua) dice qué es suyo: el
#     salón del sofá naranja con la pared de pizarra (46, 147) y la balda de cerámica sobre la piedra (139), la cocina con
#     la tele sobre la nevera (143, 36-1), un dormitorio con cabecero curvo y armario tallado (145, 149) y otro con
#     cabecero recto y contraventanas (150, 25), y el baño (30, 24-1).
#   · La Madriguera: el ventanal en esquina con los jarrones de espiral (14), el comedor junto al ventanal (11), el salón
#     del sofá rojo (13), la cocina de madera (8) y el dormitorio con la pared de piedra (9).
#   · Fuera, a PENDIENTES: la bañera de grifo dorado (113/34: también está en el álbum viejo del Alpendre, pero su ficha
#     dice «baño con ducha»), el baño de techo inclinado (26: no sale en ningún álbum) y el baño reformado de 2022
#     (WhatsApp-Image-2022-02-08: de qué apartamento es). Y las de otras fuentes, las de menores y las del Dakar.
import json
from pathlib import Path
from PIL import Image, ImageOps
import numpy as np

RAIZ = Path(__file__).resolve().parent.parent
O = RAIZ / 'ref/origen'
DEST = RAIZ / 'img/fotos'
DEST.mkdir(parents=True, exist_ok=True)
A = '2025_09_Apartamentos-Veredas-_-Oscos%s.jpeg'
F = [
    # nombre, fichero, apartamento, estancia, alt
    ('alpendre-salon', '2025_09_Apartamentos-Rurales-Veredas-_-Oscos-46.jpg', 'alpendre', 'salon', 'El salón de El Alpendre: sofá naranja, la pared de pizarra vista con su balda de cerámica y las ventanas de madera con contraventanas'),
    ('alpendre-salon-2', A % '147', 'alpendre', 'salon', 'El salón de El Alpendre bajo las vigas de madera, con el sofá cama y la luz de la tarde en la pared'),
    ('alpendre-pizarra', A % '139', 'alpendre', 'salon', 'La pared de piedra y pizarra del salón de El Alpendre, con una balda de jarras y cuencos de barro'),
    ('alpendre-cocina', A % '143', 'alpendre', 'salon', 'La cocina de El Alpendre: muebles de madera, placa, campana, microondas y nevera'),
    ('alpendre-cocina-2', A % '36-1', 'alpendre', 'salon', 'La cocina de El Alpendre con la mesa de madera y la lámpara de forja'),
    ('alpendre-dormitorio', A % '145', 'alpendre', 'dormitorios', 'Un dormitorio de El Alpendre: cama doble con cabecero de madera curvo y el armario tallado'),
    ('alpendre-dormitorio-b', A % '149', 'alpendre', 'dormitorios', 'El mismo dormitorio, con la ventana de contraventanas sobre el radiador'),
    ('alpendre-dormitorio-2', A % '150', 'alpendre', 'dormitorios', 'El otro dormitorio de El Alpendre: cama doble con cabecero recto de madera y la ventana pequeña abierta'),
    ('alpendre-dormitorio-2b', A % '25', 'alpendre', 'dormitorios', 'El segundo dormitorio, con la contraventana de madera abierta'),
    ('alpendre-bano', A % '30', 'alpendre', 'bano', 'El baño de El Alpendre: ducha de mampara curva e inodoro, con azulejo blanco'),
    ('alpendre-bano-2', A % '24-1', 'alpendre', 'bano', 'El lavabo de El Alpendre con el mueble de madera y el espejo'),
    ('madriguera-ventanal', A % '14', 'madriguera', 'vistas', 'El ventanal en esquina de La Madriguera, con dos jarrones blancos de espiral en el alféizar y el monte de bosque enfrente'),
    ('madriguera-comedor', A % '11', 'madriguera', 'salon', 'La mesa de comer de La Madriguera junto al ventanal de madera abierto al valle'),
    ('madriguera-salon', A % '13', 'madriguera', 'salon', 'El salón de La Madriguera: sofá rojo, alfombra de rayas, la mesa y el ventanal bajo las vigas'),
    ('madriguera-cocina', A % '8', 'madriguera', 'salon', 'La cocina de madera de La Madriguera y la mesa junto a la ventana'),
    ('madriguera-dormitorio', A % '9', 'madriguera', 'dormitorio', 'El dormitorio de La Madriguera: cama doble contra la pared de piedra vista y el armario de madera'),
    # las placas talladas: la cabecera de cada apartamento (como foto, a su tamaño o menor)
    ('placa-alpendre', '2025_09_7735effc09fa41f1b936acaaaf4dfebd.jpg', 'alpendre', 'placa', 'La placa de madera tallada «El Alpendre», con herramientas talladas a los lados, en la pared de pizarra'),
    ('placa-madriguera', '2025_09_e742db2d8b554afbbe4ca182db07cf69.jpg', 'madriguera', 'placa', 'La placa de madera tallada «La Madriguera», con dos conejos tallados, sobre la piedra'),
    # la casa
    ('casa-recepcion', '2025_10_contacto_veredas_santalla3.jpeg', 'casa', 'dentro', 'La recepción: el letrero tallado «Apartamentos Rurales Veredas» sobre un mueble de madera con platos de cerámica'),
    ('entorno-rio', '2025_09_Apartamentos-Rurales-Veredas-_-Oscos-82.jpg', 'casa', 'fuera', 'Un río de Los Oscos baja entre rocas de pizarra y helechos'),
]


def gradar(im):
    a = np.asarray(im).astype(np.float32) / 255.0
    medias = a.reshape(-1, 3).mean(0)
    gris = medias.mean()
    gan = 1 + 0.28 * (gris / np.maximum(medias, 1e-3) - 1)
    a = np.clip(a * gan, 0, 1)
    lo, hi = np.percentile(a, 0.4), np.percentile(a, 99.6)
    a = np.clip((a - lo) / max(hi - lo, 1e-3), 0, 1)
    a = a ** 0.95
    y = (a * np.array([0.299, 0.587, 0.114])).sum(2, keepdims=True)
    a = np.clip(y + (a - y) * 0.92, 0, 1)
    return Image.fromarray((a * 255 + 0.5).astype(np.uint8))


salida = []
for nombre, fichero, apto, estancia, alt in F:
    im = ImageOps.exif_transpose(Image.open(O / fichero)).convert('RGB')
    im = gradar(im) if not nombre.startswith('placa') else gradar(im)
    if im.width > 1600:
        im = im.resize((1600, round(im.height * 1600 / im.width)), Image.LANCZOS)
    w, h = im.size
    anchos = [w] if w <= 760 else ([640, w] if w <= 1100 else [640, 1024, w])
    for a in anchos:
        r = im if a == w else im.resize((a, round(h * a / w)), Image.LANCZOS)
        base = DEST / f'{nombre}-{a}'
        r.save(base.with_suffix('.jpg'), quality=80, optimize=True, progressive=True)
        r.save(base.with_suffix('.webp'), quality=78, method=6)
    salida.append({'nombre': nombre, 'origen': fichero, 'apto': apto, 'estancia': estancia, 'alt': alt, 'ancho': w, 'alto': h, 'anchos': anchos})
    print(nombre.ljust(24), w, h, anchos)
(DEST / 'fotos.json').write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
print('→ img/fotos/ (%d fotos), img/fotos/fotos.json' % len(salida))
