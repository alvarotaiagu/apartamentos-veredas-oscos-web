// Contraste de las parejas de color de css/base.css (y las fijas de css/estilos.css): WCAG 2 para el mínimo y APCA para
// comprobar el texto de los botones (claro u oscuro, el de mayor |Lc|). Receta de ../mirador-del-oso-web.
//   node scripts/paleta.mjs → sale con 1 si algo no llega
// Cada tramo del cielo (del día al anochecer) se comprueba con la tinta, el texto suave, los enlaces, la marca y la
// ardilla: «los textos siempre con contraste comprobado en cada tramo» (encargo).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(RAIZ, 'css/base.css'), 'utf8');
function bloque(selector) {
  const i = css.indexOf(selector + ' {');
  if (i < 0) throw new Error('falta ' + selector);
  const v = {};
  for (const m of css.slice(css.indexOf('{', i) + 1, css.indexOf('\n}', i)).matchAll(/--([\w-]+):\s*(#[0-9A-Fa-f]{6})/g)) v[m[1]] = m[2];
  return v;
}
const canal = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
const lum = (hex) => { const c = canal(hex).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
export const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
export function apca(texto, fondo) {
  const Y = (hex) => { const [r, g, b] = canal(hex).map((x) => x ** 2.4); let y = 0.2126729 * r + 0.7151522 * g + 0.072175 * b; return y < 0.022 ? y + (0.022 - y) ** 1.414 : y; };
  const t = Y(texto), f = Y(fondo);
  if (Math.abs(f - t) < 0.0005) return 0;
  const lc = f > t ? (f ** 0.56 - t ** 0.57) * 1.14 : (f ** 0.65 - t ** 0.62) * 1.14;
  return Math.abs(lc) < 0.1 ? 0 : (lc > 0 ? lc - 0.027 : lc + 0.027) * 100;
}
// mezcla en sRGB (lo que hace el navegador con un velo semitransparente)
const mezcla = (arriba, alfa, abajo) => '#' + canal(arriba).map((c, i) => Math.round((c * alfa + canal(abajo)[i] * (1 - alfa)) * 255).toString(16).padStart(2, '0')).join('');
const R = bloque(':root'), N = { ...R, ...bloque('.pie, .noche') };
const P = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/portada.json'), 'utf8'));
const filas = [];
const par = (v, a, b, min, que, donde) => filas.push([donde, a, b, v[a] || a, v[b] || b, min, que]);
const TRAMOS = ['cielo-dia', 'cielo-mediodia', 'cielo-tarde', 'cielo-ocaso', 'cielo-rosa', 'cielo-lila', 'cielo-anochecer', 'superficie', '#EEF1F2'];
for (const f of TRAMOS) {
  par(R, 'texto', f, 7, 'texto', 'día→noche'); par(R, 'texto-suave', f, 4.5, 'texto secundario', 'día→noche'); par(R, 'acento-texto', f, 4.5, 'enlaces', 'día→noche');
  par(R, 'marca', f, 4.5, 'marca como texto (−10 %, «Del monte»)', 'día→noche'); par(R, 'ardilla', f, 4.5, 'cifras grandes', 'día→noche'); par(R, 'violeta', f, 4.5, 'avisos del simulador', 'día→noche');
  par(R, 'foco', f, 3, 'foco', 'día→noche'); par(R, 'linea-fuerte', f, 3, 'bordes de botones y campos', 'día→noche');
}
par(R, 'sobre-acento', 'acento', 7, 'botón principal', 'botones'); par(R, 'sobre-acento', 'acento-fuerte', 7, 'botón al pasar', 'botones');
par(R, 'superficie', 'texto', 7, 'estancia elegida, día elegido, llaves', 'botones');
par(R, '#C9D2CC', 'texto', 4.5, 'texto suave de «llaves»', 'botones');
par(R, 'texto', '#D6E5DA', 7, 'días entre entrada y salida', 'calendario');
par(R, 'texto-suave', '#DFE5E1', 4.5, 'día ocupado (rayas)', 'calendario');
for (const f of ['fondo', 'superficie']) { par(N, 'texto', f, 7, 'texto', 'noche'); par(N, 'texto-suave', f, 4.5, 'secundario', 'noche'); par(N, 'acento-texto', f, 4.5, 'enlaces', 'noche'); par(N, 'foco', f, 3, 'foco', 'noche'); }
par(N, 'sobre-acento', 'acento', 7, 'botón sobre la noche', 'noche');
par(N, '#CBC2DA', 'fondo', 4.5, 'mando y cookies', 'noche');
// la portada: el texto claro sobre el velo verde-noche (0,62 en el texto), con el peor fondo de la foto debajo (el ocre más claro del bosque)
const velo = mezcla('#0A160E', 0.62, '#C8B482');
par(R, '#F6FAF6', velo, 7, 'texto de la portada sobre el velo y el ocre más claro', 'portada');
par(R, '#E4EFE6', velo, 4.5, 'línea de la Reserva sobre el velo', 'portada');
par(R, '#13301C', '#F6FAF6', 7, 'botón «Ver fechas» de la portada', 'portada');
// el titular «Veredas» con cada parada del cielo de día (es texto grande: 3:1; aquí se pide 4,5)
for (const [y, c] of P.cielo) par(R, P.color, c, 4.5, `«Veredas» sobre el cielo (y = ${y})`, 'portada');
let mal = 0;
for (const [donde, a, b, ca, cb, min, que] of filas) {
  if (!/^#/.test(ca) || !/^#/.test(cb)) { console.log(`  falta --${a} o --${b}`); mal++; continue; }
  const c = contraste(ca, cb), ok = c >= min; if (!ok) mal++;
  if (!ok || process.argv.includes('--todo')) console.log(`  ${ok ? 'ok ' : 'MAL'} ${c.toFixed(2).padStart(6)} ≥ ${String(min).padEnd(3)} ${donde.padEnd(10)} ${a} sobre ${b}  (${que})  APCA Lc ${apca(ca, cb).toFixed(0)}`);
}
console.log(`${filas.length} parejas comprobadas`);
console.log('\nTexto de los botones (APCA: el de mayor |Lc|):');
for (const [n, fondo, elegido, otro] of [['principal', R.acento, R['sobre-acento'], R.texto], ['portada', '#F6FAF6', '#13301C', '#FFFFFF'], ['noche', N.acento, N['sobre-acento'], '#FFFFFF']]) {
  const a = apca(elegido, fondo), b = apca(otro, fondo), bien = Math.abs(a) >= Math.abs(b);
  if (!bien) mal++;
  console.log(`  ${bien ? 'ok ' : 'MAL'} ${n.padEnd(10)} fondo ${fondo}: elegido ${elegido} Lc ${a.toFixed(0)} · el otro ${otro} Lc ${b.toFixed(0)}`);
}
console.log(mal ? `\n${mal} parejas por debajo` : '\nTodas las parejas llegan a su mínimo');
process.exitCode = mal ? 1 : 0;
