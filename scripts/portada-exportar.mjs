// Portada «Detrás del monte» · paso 3: los tamaños para la web (sharp, de ../alvarotaiagu.github.io/node_modules).
//   node scripts/portada-exportar.mjs
// Lee ref/raw/portada/monte.png (paso 1: el monte y la casa con el cielo transparente, 2560×1920) y escribe en img/portada/:
//   monte-<ancho>.{avif,webp}       la capa de delante entera (pantallas apaisadas), con alfa
//   monte-<ancho>.jpg               la misma, ya puesta sobre el cielo de día (por si el navegador no tiene WebP)
//   alto-<ancho>.{avif,webp,jpg}    el recorte del móvil en vertical: x de 80 a 2000 y la altura entera (la casa tiene que
//                                   verse en el móvil; fuera el coche y el resto de la calle)
// El cielo NO es foto: lo pinta el CSS (degradado en las mismas coordenadas, data/portada.json → css). La foto venía con
// el cielo quemado en blanco; así se alarga hacia arriba lo que haga falta sin ampliar nada.
// La portada es la ÚNICA foto que se sirve a pantalla completa. Escribe img/portada/portada.json.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const sharp = require('sharp');
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const M = path.join(RAIZ, 'ref/raw/portada/monte.png');
const D = path.join(RAIZ, 'img/portada');
fs.mkdirSync(D, { recursive: true });
const P = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/portada.json'), 'utf8'));
const W = 2560, H = 1920, EXT = P.ext;
const kb = (f) => Math.round(fs.statSync(f).size / 1024);

// el cielo de día: las mismas paradas que css/estilos.css (--cielo-*), en coordenadas de la foto (y de -EXT a 1920)
const CIELO = P.cielo;
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function cieloRaw(x0, y0, w, h) {
  const buf = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++) {
    const yy = y0 + y;
    let i = CIELO.findIndex(([py]) => py > yy);
    let c;
    if (i <= 0) c = hex(CIELO[i === 0 ? 0 : CIELO.length - 1][1]);
    else { const [a, ca] = CIELO[i - 1], [b, cb] = CIELO[i]; const t = (yy - a) / (b - a); c = hex(ca).map((v, k) => Math.round(v + (hex(cb)[k] - v) * t)); }
    for (let x = 0; x < w; x++) buf.set(c, (y * w + x) * 3);
  }
  return sharp(buf, { raw: { width: w, height: h, channels: 3 } });
}

const salida = { ancho: W, alto: H, ext: EXT, capas: {} };
async function exportar(nombre, recorte, anchos) {
  const { left, top, width, height } = recorte;
  const fuente = await sharp(M).extract({ left, top, width, height }).png().toBuffer();
  const fondo = await cieloRaw(left, top, width, height).png().toBuffer();
  const plana = await sharp(fondo).composite([{ input: fuente }]).png().toBuffer();
  salida.capas[nombre] = { recorte, anchos };
  for (const w of anchos) {
    const dst = path.join(D, `${nombre}-${w}`);
    const base = sharp(fuente).resize({ width: w, kernel: 'lanczos3' });
    await base.clone().avif({ quality: 50, effort: 6 }).toFile(dst + '.avif');
    await base.clone().webp({ quality: 76, alphaQuality: 88, effort: 6 }).toFile(dst + '.webp');
    await sharp(plana).resize({ width: w, kernel: 'lanczos3' }).jpeg({ quality: 78, progressive: true, mozjpeg: true }).toFile(dst + '.jpg');
    console.log(nombre, w, kb(dst + '.avif'), kb(dst + '.webp'), kb(dst + '.jpg'), 'KB');
  }
}
await exportar('monte', { left: 0, top: 0, width: W, height: H }, [960, 1440, 1920, 2560]);
const [ax, aw] = P.alto_ventana;
await exportar('alto', { left: ax - 40, top: 0, width: aw + 80, height: H }, [680, 1020, 1150, 1360]);   // 40 px de más a cada lado: el gesto mueve el monte
fs.writeFileSync(path.join(D, 'portada.json'), JSON.stringify(salida, null, 1));
console.log('→ img/portada/');
