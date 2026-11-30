# Letras AUTOALOJADAS (SIL Open Font License 1.1), bajadas una vez de Google Fonts a fuentes/ y css/fuentes.css.
#   python -I -X utf8 scripts/fuentes.py
# - Funnel Display (variable 300-800): el titular «Veredas» de la portada (trazado en SVG), los títulos y las cifras
#   grandes. Una grotesca de 2024 con cortes rectos en las curvas: firme y moderna, sin ser la de todas las webs.
# - Funnel Sans (variable 300-800, redonda y cursiva): el texto, botones, formularios y datos. La misma familia: la web
#   habla con una sola voz.
# Comprueba con fontTools €, ñ, tildes, ¡ ¿ « » y las cifras tabulares. Ninguna estaba en la cartera de WEBS NEGOCIOS
# el 2026-11-30 (las diez últimas: Sofia Sans, Brygada 1918, Familjen Grotesk, Mona Sans, Host Grotesk, Source Serif 4,
# Bai Jamjuree, Be Vietnam Pro, Kumbh Sans, Dosis, Lexend, Archivo Narrow, Cinzel, Hanken Grotesk; Casa Freixe: Lexend,
# Inclusive Sans, Didact Gothic, Caveat).
# También baja los TTF variables a ref/raw/fuentes/ (para trazar el titular de la portada y para la imagen og).
import re, time, urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DEST = RAIZ / 'fuentes'; DEST.mkdir(exist_ok=True)
RAW = RAIZ / 'ref/raw/fuentes'; RAW.mkdir(parents=True, exist_ok=True)
UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36'
FAMILIAS = [
    ('Funnel Display', 'funnel-display', 'family=Funnel+Display:wght@300..800'),
    ('Funnel Sans', 'funnel-sans', 'family=Funnel+Sans:ital,wght@0,300..800;1,300..800'),
]
TTF = {
    'FunnelDisplay.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/funneldisplay/FunnelDisplay%5Bwght%5D.ttf',
    'FunnelSans.ttf': 'https://raw.githubusercontent.com/google/fonts/main/ofl/funnelsans/FunnelSans%5Bwght%5D.ttf',
}


def pedir(url):
    req = urllib.request.Request(url, headers={'User-Agent': UA})
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read()


css = ['/* Letras autoalojadas (scripts/fuentes.py). Funnel Display y Funnel Sans, SIL Open Font License 1.1. Subconjuntos latin y latin-ext. */']
for fam, corto, consulta in FAMILIAS:
    hoja = pedir('https://fonts.googleapis.com/css2?' + consulta + '&display=swap').decode('utf-8')
    for sub, bloque in re.findall(r'/\* ([a-z-]+) \*/\s*(@font-face \{.*?\})', hoja, re.S):
        if sub not in ('latin', 'latin-ext'):
            continue
        estilo = re.search(r'font-style: (\w+);', bloque).group(1)
        url = re.search(r'url\((https://[^)]+\.woff2)\)', bloque).group(1)
        peso = re.search(r'font-weight: ([\d ]+)', bloque).group(1).strip()
        rango = re.search(r'unicode-range: ([^;]+);', bloque).group(1)
        f = f'{corto}-{estilo}-{sub}.woff2'
        if not (DEST / f).exists():
            (DEST / f).write_bytes(pedir(url)); time.sleep(0.4)
        css.append(f'@font-face {{ font-family: "{fam}"; font-style: {estilo}; font-weight: {peso}; font-display: swap; src: url(../fuentes/{f}) format("woff2"); unicode-range: {rango}; }}')
        print(fam, estilo, sub, f)
# letras de reserva con proporciones parecidas (menos salto al cargar)
css.append('@font-face { font-family: "Funnel reserva"; src: local("Arial"); size-adjust: 100%; ascent-override: 96%; descent-override: 24%; line-gap-override: 0%; }')
(RAIZ / 'css/fuentes.css').write_text('\n'.join(css) + '\n', encoding='utf-8')
for f, url in TTF.items():
    if not (RAW / f).exists():
        try:
            (RAW / f).write_bytes(pedir(url)); time.sleep(0.4)
        except Exception as e:
            print('sin TTF', f, e)

from fontTools.ttLib import TTFont
NECESARIOS = '€ñÑáéíóúüÁÉÍÓÚ¡¿«»º·’°−'
for f in sorted(DEST.glob('*-latin.woff2')) + sorted(RAW.glob('*.ttf')):
    t = TTFont(f)
    cmap = t.getBestCmap()
    faltan = [c for c in NECESARIOS if ord(c) not in cmap]
    feats = sorted({fr.FeatureTag for fr in t['GSUB'].table.FeatureList.FeatureRecord}) if 'GSUB' in t else []
    print(' ', f.name, f.stat().st_size // 1024, 'KB', 'faltan: ' + ' '.join(faltan) if faltan else 'glifos bien', 'tnum' if 'tnum' in feats else 'SIN tnum')
print('→ css/fuentes.css, fuentes/*.woff2, ref/raw/fuentes/*.ttf')
