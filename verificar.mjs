/* Verificación de la web de Apartamentos Rurales Veredas (Playwright, UN navegador, ventanas pequeñas, escala 1). Receta de
   ../mirador-del-oso-web/verificar.mjs.
   Uso: node verificar.mjs            (puerto 9021, o el de la variable PUERTO; todo)
        node verificar.mjs 3 7        (solo esos bloques, para depurar)
   Sin capturas: lo que hay que mirar a ojo va en el README. El 3D NO se pinta: el navegador arranca con
   --disable-3d-apis, la página se abre con ?sin-webgl y js/lugar.js, js/lugar/, css/lugar.css y vendor/ se sirven VACÍOS
   (del 3D solo se comprueba que existe su contenedor y que el respaldo se ve). Google Maps y Open-Meteo se sirven falsos
   (el tiempo, con un pronóstico fijo de prueba) y cualquier otra petición a terceros se corta y se apunta.
   Todo va con movimiento reducido salvo los bloques 11 y 12, una vez y al final. Mide comportamiento, no aspecto.
   Las comprobaciones de la lista de trampas (memoria feedback_checklist_web_desde_cero) llevan su número entre corchetes. */
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import zlib from 'node:zlib';

const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const PUERTO = +process.env.PUERTO || 9021;
const SOLO = process.argv.slice(2).map(Number).filter(Boolean);
const toca = (n) => !SOLO.length || SOLO.includes(n);
const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.avif': 'image/avif', '.woff2': 'font/woff2' };
const VACIOS = new Set(['/js/lugar.js', '/css/lugar.css']);
const servidor = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  if (VACIOS.has(p) || p.startsWith('/vendor/') || p.startsWith('/js/lugar/')) { res.writeHead(200, { 'Content-Type': TIPOS[path.extname(p)] || 'text/plain' }); res.end(''); return; }
  const f = path.join(RAIZ, p);
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('no'); return; }
  const tipo = TIPOS[path.extname(f)] || 'application/octet-stream';
  // como GitHub Pages: el texto (HTML, CSS, JS, JSON, SVG) va comprimido con gzip
  if (/text|javascript|json|svg/.test(tipo) && /gzip/.test(req.headers['accept-encoding'] || '')) { res.writeHead(200, { 'Content-Type': tipo, 'Content-Encoding': 'gzip' }); res.end(zlib.gzipSync(fs.readFileSync(f))); return; }
  res.writeHead(200, { 'Content-Type': tipo });
  fs.createReadStream(f).pipe(res);
});
servidor.on('error', (e) => { console.error(`El puerto ${PUERTO} está ocupado (¿otra sesión?): ${e.message}`); process.exit(2); });
await new Promise((r) => servidor.listen(PUERTO, r));
const BASE = `http://localhost:${PUERTO}/`;
const PAG = BASE + 'index.html?sin-webgl';

const fallos = [];
let nOk = 0;
const comprobar = (cond, m, detalle) => { if (cond) { nOk++; console.log('  ok     ' + m); } else { fallos.push(m); console.log('  FALLO  ' + m + (detalle !== undefined ? ' → ' + JSON.stringify(detalle).slice(0, 700) : '')); } };
const nota = (m) => console.log('  ·      ' + m);
const LLAVE = 'veredas-cookies';
const sinCookies = `try { localStorage.setItem('${LLAVE}', 'si'); } catch (e) {}`;
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(leer(f));
const textoDe = (h) => h.replace(/<script[\s\S]*?<\/script>/g, '').replace(/<style[\s\S]*?<\/style>/g, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const D = json('data/veredas.json');
const PLAN = json('data/plan.json');
const FOT = json('img/fotos/fotos.json');
const CASA = json('data/lugar-casa.json');
const tiempoTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}` : `${m} min`);
// el pronóstico falso de Open-Meteo (dos puntos: Santalla y Tapia), para que la prueba no dependa de la red
const diasP = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04'];
const METEO = JSON.stringify([
  { daily: { time: diasP, weather_code: [61, 63, 3, 0], temperature_2m_max: [9.4, 8.1, 11, 12.6], temperature_2m_min: [3.2, 2, 4.4, 5], precipitation_probability_max: [85, 90, 40, 5] } },
  { daily: { time: diasP, weather_code: [2, 1, 61, 0], temperature_2m_max: [14.2, 15, 13, 14], temperature_2m_min: [9, 9.5, 8, 8.2], precipitation_probability_max: [20, 10, 70, 0] } },
]);

/* ================= 1. archivos (sin navegador) ================= */
if (toca(1)) {
  console.log('\n1. Archivos, textos, fotos y contrato');
  const htmls = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.html') && !f.endsWith('.src.html'));
  comprobar(['index.html', '404.html', 'aviso-legal.html', 'privacidad.html', 'cookies.html', 'accesibilidad.html'].every((f) => htmls.includes(f)), 'están la página, el 404 y las cuatro legales');
  for (const f of htmls) {
    const s = leer(f);
    comprobar(/^<!DOCTYPE html>\s*<html lang="es">\s*<head>\s*<meta charset="utf-8">\s*<meta name="robots" content="noindex, nofollow">/.test(s), `${f}: charset lo primero, noindex, nofollow justo detrás y lang="es"`);
    const ids = [...s.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const rep = ids.filter((x, i) => ids.indexOf(x) !== i);
    comprobar(rep.length === 0 && !/<!--parte:/.test(s) && !/<!--[a-z-]+-->/.test(s), `${f}: sin ids repetidos y con todas las partes puestas`, [...new Set(rep)]);
  }
  comprobar(['.nojekyll', 'manifest.json', 'img/og.jpg', 'marca/favicon.svg', 'marca/favicon-32.png', 'marca/apple-touch-icon.png', 'marca/icono-512.png', 'marca/logo.png', 'marca/logo-blanco.png', 'css/fuentes.css', '.gitignore'].every(existe), 'están .nojekyll, .gitignore, manifest, og, favicons, los dos logos y las letras');
  comprobar(/ref\/origen\//.test(leer('.gitignore')) && /ref\/raw\/lugar-cache\//.test(leer('.gitignore')), '.gitignore deja fuera ref/origen/ y ref/raw/lugar-cache/');
  const html = leer('index.html');
  const rutas = new Set();
  for (const m of html.matchAll(/(src|srcset|href|imagesrcset)="([^"]+)"/g)) for (const parte of (/srcset/.test(m[1]) ? m[2].split(',') : [m[2]])) {
    const r = parte.trim().split(/\s+/)[0].split('?')[0];
    if (r && r !== './' && !/^(https?:|mailto:|tel:|#|data:)/.test(r)) rutas.add(r);
  }
  const faltan = [...rutas].filter((r) => !existe(r) && !/^(css\/lugar\.css|js\/lugar\.js)$/.test(r));
  comprobar(faltan.length === 0, `index.html: existen los ${rutas.size} archivos que enlaza`, faltan);
  const fuentesCss = leer('css/fuentes.css');
  comprobar([...fuentesCss.matchAll(/url\(\.\.\/(fuentes\/[^)]+)\)/g)].every((m) => existe(m[1])) && !/fonts\.(googleapis|gstatic)\.com/.test(html + fuentesCss), 'las letras van autoalojadas (Funnel Display y Funnel Sans): ninguna llamada a Google Fonts');
  // LA PORTADA
  const P = json('img/portada/portada.json'), PJ = json('data/portada.json');
  const faltanP = []; for (const c of ['monte', 'alto']) for (const w of P.capas[c].anchos) for (const e of ['avif', 'webp', 'jpg']) if (!existe(`img/portada/${c}-${w}.${e}`)) faltanP.push(`${c}-${w}.${e}`);
  comprobar(faltanP.length === 0 && Math.max(...P.capas.monte.anchos) <= 2560 && Math.max(...P.capas.alto.anchos) <= P.capas.alto.recorte.width, 'portada: el monte con la casa en AVIF, WebP (con alfa) y JPG, entero y en el recorte del móvil, ninguno por encima de su tamaño (2560 px)', faltanP);
  comprobar(/<link rel="preload" as="image" type="image\/avif" fetchpriority="high" media="\(max-aspect-ratio: 62\/100\)" imagesrcset="img\/portada\/alto-680\.avif/.test(html) && /media="\(min-aspect-ratio: 621\/1000\)" imagesrcset="img\/portada\/monte-960\.avif/.test(html) && /<img src="img\/portada\/monte-1440\.jpg"[^>]*fetchpriority="high"/.test(html) && !/portada\/monte[^"]*"[^>]*loading="lazy"/.test(html), 'portada: el monte precargado con las mismas condiciones del <picture> y fetchpriority alto (el LCP no espera a letras ni a JS)');
  const tit = leer('partes/portada-titular.html');
  comprobar(/viewBox="0 -760 2560 2680"/.test(tit) && /portada__tit-ancho/.test(tit) && /portada__tit-alto/.test(tit) && /<h1 class="vh" id="t-portada">Veredas, apartamentos rurales<\/h1>/.test(html) && /aria-hidden="true"/.test(tit), 'portada: «Veredas» trazado en las coordenadas de la foto (cielo alargado 760 px; dos composiciones) y el h1 en texto para los lectores');
  const tap = [...PJ.composiciones.ancho.tapado, ...PJ.composiciones.alto.tapado];
  comprobar(tap.every((t) => t >= 0.14 && t <= 0.33), `portada: la cresta tapa el pie de CADA letra sin comérsela (ancho ${PJ.composiciones.ancho.tapado.map((t) => Math.round(t * 100)).join('/')} %, alto ${PJ.composiciones.alto.tapado.map((t) => Math.round(t * 100)).join('/')} %)`, tap);
  comprobar(Object.values(PJ.contraste_cielo).every((c) => c >= 4.5), `portada: «Veredas» se lee sobre el cielo de día en todas sus paradas (de ${Math.min(...Object.values(PJ.contraste_cielo))} a ${Math.max(...Object.values(PJ.contraste_cielo))}:1)`, PJ.contraste_cielo);
  const est = leer('css/estilos.css');
  comprobar(PJ.cielo.every(([, c]) => est.includes(c)) && /2680 \* var\(--s\)/.test(est) && /top: 28\.3582%/.test(est), 'portada: el CSS usa el mismo cielo (paradas de data/portada.json) y el mismo lienzo (2560 × 2680, el monte desde y = 760)');
  // FOTOS: la regla dura del encargo
  const PROHIBIDAS = /VEREDAS_NINOS|Rutas_Senderismo|Area-Recreativa|IMG-20250928|rutas_santalla|rutaconarte|seimeira_oscos|senderismo_oscos|Zona-de-banos|EL-ALPENDRE-|La-Madriguera-2|WhatsApp-Image|Oscos34|Oscos113|Oscos26/;
  comprobar(FOT.every((f) => !PROHIBIDAS.test(f.origen)) && !PROHIBIDAS.test(html), 'fotos: ni menores, ni Dakar, ni las de otras fuentes, ni las viejas con marca de agua, ni las dudosas (bañera, baño de techo inclinado, baño reformado)');
  const faltanF = []; for (const f of FOT) for (const w of f.anchos) for (const e of ['webp', 'jpg']) if (!existe(`img/fotos/${f.nombre}-${w}.${e}`)) faltanF.push(`${f.nombre}-${w}.${e}`);
  const malAncho = FOT.filter((f) => !f.anchos.every((w) => w <= f.ancho) || f.anchos[f.anchos.length - 1] !== f.ancho || f.ancho > 1600);
  comprobar(faltanF.length === 0 && malAncho.length === 0, `las ${FOT.length} fotos existen en WebP y JPG a su ancho real (1600 como mucho): ninguna ampliada en el fichero`, { faltanF: faltanF.slice(0, 4), malAncho: malAncho.map((f) => f.nombre) });
  const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((t) => /img\/fotos\/|img\/noche\//.test(t));
  comprobar(imgs.length >= 20 && imgs.every((t) => /--nat:\d+px/.test(t) && /\bwidth="\d+"/.test(t) && /\bheight="\d+"/.test(t)), `cada foto (${imgs.length}) lleva su ancho real en --nat y width/height: el CSS no la deja crecer`);
  comprobar(['alpendre', 'madriguera'].every((id) => FOT.filter((f) => f.apto === id && f.estancia !== 'placa').length >= 5 && new Set(FOT.filter((f) => f.apto === id && f.estancia !== 'placa').map((f) => f.estancia)).size >= 3), 'cada apartamento tiene su galería por estancias (5 fotos o más, 3 estancias o más)');
  comprobar(new Set(FOT.map((f) => f.origen)).size === FOT.length, 'ninguna foto se usa dos veces');
  const N = json('data/noche.json');
  comprobar(N.ancho <= 1020 && /sizes="\(max-width: 860px\) 92vw, 760px"/.test(html), 'la foto de noche (blanda, 0,33) se sirve a 1020 px como mucho y se ve a 760 o menos: nunca a pantalla completa');
  // TEXTOS
  const texto = textoDe(html);
  const alts = [...html.matchAll(/(?:alt|aria-label|title)="([^"]*)"/g)].map((m) => m[1]).join(' ');
  const cadenas = ['js/portada.js', 'js/plan.js', 'js/reserva.js', 'js/main.js'].map((f) => leer(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')).join('');
  comprobar(!/[—–]/.test(texto + alts) && !/[—–]/.test(cadenas), 'ni una raya (— ni –) en el texto, los alt ni los textos de los módulos');
  comprobar(!/TODO|\[PENDIENTE\]/.test(texto) && !/lorem ipsum/i.test(texto), 'sin TODO ni texto de relleno');
  comprobar(/634 888 389/.test(texto) && /656 259 561/.test(texto) && /apartamentosveredas@gmail\.com/.test(texto) && /AR0849/.test(texto) && /33776/.test(texto) && /wa\.me\/34634888389/.test(html), 'contacto de DATOS: reservas 634 888 389 (y WhatsApp), llaves 656 259 561 aparte, correo, AR0849 y el código postal');
  comprobar(/\[titular por confirmar\]/.test(texto) && /\[titular por confirmar\]/.test(leer('aviso-legal.html')) && /\[titular por confirmar\]/.test(leer('privacidad.html')), 'el titular sale «[titular por confirmar]» en el pie, el aviso legal y la privacidad');
  comprobar(!/reseñ|opinion|9,8|9,7|Excepcional|★/i.test(texto + alts) && !/aggregateRating/.test(html), '[res] sin nota de opiniones (no se ha leído de primera mano) ni recuento de reseñas');
  comprobar(!/booking\.com/i.test(html), 'ningún botón manda a Booking');
  comprobar(/Casona de los Pruida/.test(texto) && /Veredas es el apodo de él/.test(texto) && /más de cincuenta años/.test(texto) && /Capital del Turismo Rural 2024/.test(texto) && /Pueblo Ejemplar de Asturias 2016/.test(texto) && /selfie real/.test(texto), 'la casa: la Casona de los Pruida, Veredas y su mujer hace más de 50 años, Capital del Turismo Rural 2024 y Pueblo Ejemplar 2016 con su «selfie real»');
  comprobar(!/Dakar/i.test(texto), 'lo del Dakar no sale en la web (a PENDIENTES)');
  comprobar((html.match(/<article class="apto /g) || []).length === 2 && /class="apto apto--alpendre"/.test(html) && /class="apto apto--madriguera"/.test(html), 'los dos apartamentos, cada uno con su composición (no dos tarjetas iguales)');
  const fichaDe = (id) => html.slice(html.indexOf(`id="${id}" data-apto`), html.indexOf('</article>', html.indexOf(`id="${id}" data-apto`)));
  const fa = fichaDe('alpendre'), fm = fichaDe('madriguera');
  comprobar(/placa-alpendre/.test(fa) && /<span class="cifra">5<\/span>/.test(fa) && /<span class="cifra">60<\/span>/.test(fa) && /Patio y barbacoa/.test(fa) && /Dos dormitorios/.test(fa) && /pared de pizarra/.test(fa) && /data-reservar="alpendre"/.test(fa), 'El Alpendre: su placa, 5 personas, 60 m², patio y barbacoa, dos dormitorios, la pared de pizarra y «Ver fechas»');
  comprobar(/placa-madriguera/.test(fm) && /<span class="cifra">3<\/span>/.test(fm) && /<span class="cifra">40<\/span>/.test(fm) && /Balcón a las montañas/.test(fm) && /Ventanal en esquina/.test(fm) && /Lavadora/.test(fm) && /data-reservar="madriguera"/.test(fm), 'La Madriguera: su placa, 3 personas, 40 m², balcón a las montañas, ventanal en esquina, lavadora y «Ver fechas»');
  comprobar(/¿Cuál es el vuestro\?/.test(texto) && /Una pareja/.test(texto) && /Una familia/.test(texto) && /Amigos/.test(texto), 'el comparador «¿Cuál es el vuestro?» (pareja, familia, amigos)');
  comprobar(/<b>Demostración:<\/b> así funcionaría su propio motor de reservas\. Los días ocupados y los precios son de ejemplo; para reservar, llame o escriba\./.test(html), 'el simulador va marcado como demostración, con la frase del encargo');
  comprobar(/−10 %/.test(texto) && /reservando directamente con nosotros/.test(texto), 'el −10 % por reservar directo, bien visible en «Reservar»');
  comprobar(/17:00 a 0:00/.test(texto) && /30 minutos antes/.test(texto) && /8:00 a 12:00/.test(texto) && /Documento con foto/.test(texto) && /menores de 18/.test(texto) && /desde <span class="cifra">10<\/span> €/.test(html) && /No se fuma dentro/.test(texto) && /Sin fiestas/.test(texto) && /Silencio de 23:00 a 9:00/.test(texto) && /Sin mascotas/.test(texto), 'condiciones de su FAQ: entrada 17:00 a 0:00 avisando 30 min antes, salida 8:00 a 12:00, documento, menores, parque cuna desde 10 €, no fumar, no fiestas, silencio y sin mascotas');
  comprobar(!/<li>[^<]*<\/li>\s*<li>[^<]*<\/li>\s*<li>[^<]*<\/li>/.test(html.slice(html.indexOf('id="equipamiento"'), html.indexOf('id="lugar"'))), 'lo que tienen y las condiciones: fichas con icono y detalle, nunca una tira de viñetas sueltas');
  // CONTRATO con Lugar 3D
  const scripts = [...html.matchAll(/<script src="(js\/[a-z]+\.js)[^"]*" defer><\/script>/g)].map((m) => m[1]);
  comprobar(scripts[0] === 'js/ahora.js' && scripts.includes('js/lugar.js') && scripts[scripts.length - 1] === 'js/main.js' && /<link rel="stylesheet" href="css\/lugar\.css/.test(html), 'contrato: ahora.js antes que los demás, lugar.js con defer, lugar.css en el head y main.js el último', scripts);
  comprobar(!/three(\.module)?(\.min)?\.js/.test(html), 'la Web no carga Three.js (lo carga Lugar)');
  comprobar(/<section class="lugar" id="lugar"[\s\S]*?<div data-modulo="lugar">\s*<div class="lugar__respaldo/.test(html), 'el hueco del 3D: <section id="lugar"> con <div data-modulo="lugar"> y el respaldo de la Web dentro');
  const base = leer('css/base.css');
  comprobar(['--fondo', '--superficie', '--texto', '--texto-suave', '--marca', '--ardilla', '--acento', '--linea', '--pizarra', '--piedra', '--madera', '--anochecer', '--letra-titular', '--letra-texto', '--letra-cifras'].every((v) => base.includes(v + ':')), 'las variables comunes del contrato, definidas en base.css');
  comprobar(/C\.ahora = function/.test(leer('js/ahora.js')) && /get\('fecha'\)/.test(leer('js/ahora.js')) && /w\.Veredas = w\.Veredas/.test(leer('js/ahora.js')), 'js/ahora.js: Veredas.ahora() con ?fecha= y ?hora=');
  // ¿MONTE O MAR?: solo OSRM desde la casa de Lugar
  comprobar(/lugar-casa\.json/.test(PLAN.casa.fuente) && PLAN.casa.lat === CASA.lat && PLAN.casa.lon === CASA.lon && PLAN.sitios.every((s) => s.osm && s.coche && !s.error), `«¿Monte o mar?»: ${PLAN.sitios.length} sitios, cada uno con su id de OSM y su ruta de OSRM, desde la casa de data/lugar-casa.json`);
  comprobar(['piscina', 'sargadelos', 'mazonovo', 'seimeira', 'coba', 'ferreira', 'villanueva', 'mon', 'salime', 'grandas', 'fonsagrada', 'tapia', 'mexota', 'penarronda', 'catedrales'].every((id) => PLAN.sitios.some((s) => s.id === id)) && /Ruta con Arte/.test(texto), 'están los sitios del encargo (monte y mar); la Ruta con Arte, sin medir y «por confirmar» (no está en OSM)');
  const cat = PLAN.sitios.find((s) => s.id === 'catedrales');
  const RUTA = existe('data/lugar-ruta.json') ? json('data/lugar-ruta.json') : null;
  const catMin = RUTA && RUTA.minutos ? RUTA.minutos : cat.coche.minutos;
  comprobar(html.includes(tiempoTxt(catMin)) && /ascatedrais\.xunta\.gal\/monatr\/inicio\?lang=es/.test(html), `Las Catedrales: ${tiempoTxt(catMin)} (las mismas cifras en toda la web${RUTA ? ', las de Lugar' : ''}) y la reserva oficial de visitas`);
  comprobar(PLAN.sitios.every((s) => html.includes(`data-sitio="${s.id}"`)) && (html.match(/google\.com\/maps\/search\/\?api=1&amp;query=|google\.com\/maps\/search\/\?api=1&query=/g) || []).length >= PLAN.sitios.length, 'sin JS, las dos tablas (monte y mar) con cada sitio, sus minutos y su enlace a Google Maps');
  comprobar(/Open-Meteo/.test(texto) && /CC BY 4\.0/.test(texto), 'el tiempo cita a Open-Meteo (CC BY 4.0)');
  comprobar(['oviedo', 'lugo', 'ribadeo'].every((id) => PLAN.llegar[id] && PLAN.llegar[id].km && html.includes(tiempoTxt(PLAN.llegar[id].minutos))) && /AS-27/.test(texto) && /AS-11/.test(texto), 'Cómo llegar desde Oviedo, Lugo y la costa: con los tiempos de OSRM y sus carreteras (AS-11, AS-27)');
  // la receta de borrado del mando (README), comprobada sobre copias en memoria
  const quitar = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); return i < 0 || j < 0 ? null : s.slice(0, i) + s.slice(j + b.length); };
  const cab = quitar(leer('partes/cabeza.html'), '// MANDO DE MAQUETA', '// fin del MANDO DE MAQUETA');
  const pie = quitar(leer('partes/pie.html'), '<!-- MANDO DE MAQUETA', '<!-- fin del MANDO DE MAQUETA -->');
  const mj = quitar(leer('js/main.js'), '/* ============ 11. MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const css = quitar(leer('css/estilos.css'), '/* ============ MANDO DE MAQUETA', '/* fin del MANDO DE MAQUETA */');
  const restos = [cab, pie, mj, css].map((s, i) => (s === null ? 'falta un bloque en ' + i : /revision|#mando|data-densidad|q\.get\('densidad'\)/.test(s) ? 'queda rastro en ' + i : '')).filter(Boolean);
  comprobar(restos.length === 0 && existe('README.md') && /Receta de borrado/.test(leer('README.md')), 'receta de borrado del mando (README): tras quitar los cuatro bloques no queda rastro', restos);
  let pal = 0; try { execFileSync(process.execPath, [path.join(RAIZ, 'scripts/paleta.mjs')], { stdio: 'pipe' }); } catch (e) { pal = e.status; }
  comprobar(pal === 0, 'scripts/paleta.mjs: todas las parejas de color llegan en cada tramo del día a la noche (WCAG) y el texto de los botones es el de mayor |Lc| (APCA)');
}

/* ================= navegador ================= */
const necesitaNav = !SOLO.length || SOLO.some((n) => n > 1);
let browser = null;
const externas = [];
async function nueva(op = {}) {
  const ctxN = await browser.newContext({ viewport: op.viewport || { width: 1280, height: 800 }, deviceScaleFactor: op.dpr || 1, reducedMotion: op.movimiento ? 'no-preference' : 'reduce', hasTouch: !!op.touch, isMobile: !!op.movil, locale: 'es-ES', timezoneId: 'Europe/Madrid', javaScriptEnabled: op.sinJs ? false : true });
  if (!op.cookies) await ctxN.addInitScript(sinCookies);
  await ctxN.route('**/*', (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === 'localhost') return route.continue();
    if (u.hostname === 'www.google.com') return route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>google falso</title><p>google falso</p>' });
    if (u.hostname === 'api.open-meteo.com') {
      if (op.sinTiempo) return route.abort();
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: METEO });
    }
    externas.push(u.href);
    return route.abort();
  });
  const page = await ctxN.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errores.push(m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).hostname === 'localhost') errores.push(r.status() + ' ' + r.url()); });
  page.errores = errores;
  return { ctx: ctxN, page };
}
const ir = async (page, url) => { await page.goto(url, { waitUntil: 'load' }); await page.waitForFunction(() => window.Veredas && window.Veredas.web); };
const montar = async (page, sec, mod) => { await page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: 'start' }), sec); await page.waitForFunction((m) => document.querySelector(`[data-modulo="${m}"][data-montado]`), mod, { timeout: 8000 }); await page.waitForTimeout(150); };
const sinDesborde = (page) => page.evaluate(() => { const w = document.documentElement.clientWidth; const anchos = [...document.querySelectorAll('main *, footer *, header *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > w + 1 || r.left < -1) && !e.closest('svg, .menu-movil, .galeria__tira, .tabla-caja, .portada__escena, [data-modulo="lugar"], .escamas') && getComputedStyle(e).position !== 'fixed' && !e.classList.contains('vh'); }).slice(0, 4).map((e) => e.tagName + '.' + e.className); return { sw: document.documentElement.scrollWidth, w, anchos }; });
// la regla dura: ninguna foto se ve por encima de su tamaño real (px CSS ≤ px de la foto)
const fotosGrandes = (page) => page.evaluate(() => [...document.querySelectorAll('img')].filter((i) => /img\/(fotos|noche)\//.test(i.currentSrc || i.src) && i.getBoundingClientRect().width > 0).map((i) => ({ n: (i.currentSrc || i.src).split('/').pop(), w: Math.round(i.getBoundingClientRect().width), nat: +getComputedStyle(i).getPropertyValue('--nat').replace('px', '') || i.width })).filter((x) => x.w > x.nat + 1));

if (necesitaNav) {
  browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu', '--disable-webgl'] });
  try {

/* ================= 2. portada quieta (movimiento reducido) ================= */
if (toca(2)) {
  console.log('\n2. Portada con movimiento reducido, a seis tamaños');
  for (const [w, h, cual] of [[1280, 800, 'ancho'], [1440, 900, 'ancho'], [1000, 1000, 'ancho'], [768, 1024, 'alto'], [390, 844, 'alto'], [360, 640, 'alto']]) {
    const { ctx, page } = await nueva({ viewport: { width: w, height: h }, movil: w < 500, touch: w < 500 });
    await ir(page, PAG);
    await page.waitForFunction(() => { const i = document.querySelector('.portada__monte img'); return i.complete && i.naturalWidth; }, null, { timeout: 8000 }).catch(() => {});
    const r = await page.evaluate((c) => {
      const l = document.querySelector('.portada__lienzo').getBoundingClientRect();
      const e = document.querySelector('.portada__escena').getBoundingClientRect();
      const g = document.querySelector('.portada__tit-' + c).getBoundingClientRect();
      const otra = document.querySelector('.portada__tit-' + (c === 'ancho' ? 'alto' : 'ancho')).getBoundingClientRect();
      const m = document.querySelector('.portada__monte img'); const mr = m.getBoundingClientRect();
      const cta = document.querySelector('.portada__acc .btn').getBoundingClientRect();
      const sub = document.querySelector('.portada__sub').getBoundingClientRect();
      const s = l.width / 2560;
      const src = (m.currentSrc || '').split('/').pop();
      const alto = /^alto-/.test(src);
      // el monte, donde le toca en el lienzo: el entero desde (0, 760); el recorte del móvil desde (200, 760)
      const espera = alto ? { x: l.left + 200 * s, y: l.top + 760 * s, w: 1360 * s } : { x: l.left, y: l.top + 760 * s, w: 2560 * s };
      return {
        escena: [Math.round(e.width), Math.round(e.height)], tit: [Math.round(g.left), Math.round(g.top), Math.round(g.right), Math.round(g.bottom)], otra: Math.round(otra.width),
        src, alineado: Math.abs(mr.left - espera.x) < 1.5 && Math.abs(mr.top - espera.y) < 1.5 && Math.abs(mr.width - espera.w) < 1.5,
        monte: [Math.round(mr.left), Math.round(mr.top), Math.round(mr.width)], espera: [Math.round(espera.x), Math.round(espera.y), Math.round(espera.w)],
        anim: getComputedStyle(document.querySelector('.portada__titular')).animationName, trans: getComputedStyle(document.querySelector('.portada__tit-caja')).transform,
        cta: Math.round(cta.bottom), sub: [Math.round(sub.top), Math.round(sub.bottom)], vh: innerHeight, cab: 68, escenaAbajo: Math.round(e.bottom),
      };
    }, cual);
    comprobar((r.anim === 'none' || r.anim === '') && (r.trans === 'none' || /matrix\(1, 0, 0, 1, 0, 0\)/.test(r.trans)), `${w}×${h}: con movimiento reducido, la foto compuesta quieta (sin asomar ni gesto)`, r);
    comprobar(r.tit[0] >= -1 && r.tit[2] <= w + 1 && r.tit[1] >= r.cab - 2 && r.tit[3] <= r.escenaAbajo && r.otra === 0, `${w}×${h}: «Veredas» (${cual}) cabe entero en la escena, bajo la cabecera (${r.tit.join(', ')})`, r);
    comprobar(r.alineado, `${w}×${h}: el monte (${r.src}) casa con el titular en las coordenadas de la foto`, r);
    comprobar(r.cta <= r.vh, `${w}×${h}: «Ver fechas» se ve en la primera pantalla`, r);
    comprobar(w < 900 || r.sub[0] > r.tit[3] - 40, `${w}×${h}: el texto de abajo no pisa el titular`, r);
    const des = await sinDesborde(page);
    comprobar(des.sw <= des.w && des.anchos.length === 0, `${w}×${h}: sin desborde horizontal`, des);
    comprobar(page.errores.length === 0, `${w}×${h}: sin errores en la consola ni 404`, page.errores);
    await ctx.close();
  }
}

/* ================= 3. la casa y los apartamentos ================= */
if (toca(3)) {
  console.log('\n3. La casa, los dos apartamentos, la galería por estancias y el visor');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  const ap = await page.evaluate(() => [...document.querySelectorAll('.apto')].map((a) => ({ id: a.dataset.apto, fotoX: Math.round(a.querySelector('.apto__foto').getBoundingClientRect().left), fotoW: Math.round(a.querySelector('.apto__foto').getBoundingClientRect().width), placa: (a.querySelector('.apto__placa img').currentSrc || a.querySelector('.apto__placa img').src || '').split('/').pop(), est: [...a.querySelectorAll('.galeria__ir')].map((b) => b.textContent.trim()) })));
  comprobar(ap.length === 2 && ap[0].fotoX > 400 && ap[1].fotoX < 200 && ap[1].fotoW > ap[0].fotoW, 'dos apartamentos con su carácter: la foto a un lado y al otro, y el ventanal de La Madriguera más ancho', ap);
  comprobar(/placa-alpendre/.test(ap[0].placa) && /placa-madriguera/.test(ap[1].placa), 'cada uno con su placa tallada de verdad, como foto', ap.map((a) => a.placa));
  comprobar(ap.every((a) => a.est.length >= 3), 'galería por estancias en los dos (índice con su número de fotos)', ap.map((a) => a.est.join('/')));
  const g = await page.evaluate(async () => { const a = document.querySelector('#alpendre'); a.scrollIntoView(); const bs = [...a.querySelectorAll('.galeria__ir')]; bs[bs.length - 1].click(); await new Promise((r) => setTimeout(r, 400)); return { marcado: (a.querySelector('.galeria__ir[aria-current="true"]') || {}).dataset, ultimo: bs[bs.length - 1].dataset.ir, sl: a.querySelector('.galeria__tira').scrollLeft, sw: a.querySelector('.galeria__tira').scrollWidth, cw: a.querySelector('.galeria__tira').clientWidth }; });
  comprobar(g.marcado && g.marcado.ir === g.ultimo && (g.sl > 0 || g.sw <= g.cw + 2), 'el índice de estancias lleva la tira a esa estancia y la marca', g);
  // [11] el visor abre por NOMBRE cada miniatura, y nunca amplía
  const botones = await page.evaluate(() => [...document.querySelectorAll('.apto [data-visor]')].map((b, i) => ({ i, n: b.dataset.visor })));
  const malos = [], grandes = [];
  for (const b of botones) {
    await page.evaluate((i) => { const x = document.querySelectorAll('.apto [data-visor]')[i]; x.scrollIntoView({ block: 'center' }); x.click(); }, b.i);
    await page.waitForFunction(() => document.querySelector('#visor').open);
    const vv = await page.evaluate(() => { const i = document.querySelector('#visor-img'); return { n: i.dataset.nombre, w: Math.round(i.getBoundingClientRect().width), nat: parseFloat(i.style.getPropertyValue('--nat')) }; });
    if (vv.n !== b.n) malos.push([b.n, vv.n]);
    if (vv.w > vv.nat + 1) grandes.push([b.n, vv.w, vv.nat]);
    await page.keyboard.press('Escape');
  }
  comprobar(malos.length === 0 && botones.length >= 13, `[11] el visor abre por NOMBRE: cada una de las ${botones.length} fotos de los apartamentos abre su misma foto`, malos.slice(0, 3));
  comprobar(grandes.length === 0, 'el visor enseña cada foto a su tamaño o menor, nunca ampliada', grandes.slice(0, 3));
  comprobar(await page.evaluate(() => document.activeElement && document.activeElement.dataset.visor !== undefined), 'al cerrar el visor el foco vuelve a la foto que lo abrió');
  await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } });
  const gr = await fotosGrandes(page);
  comprobar(gr.length === 0, '1280×800: ninguna foto de la página se ve por encima de su tamaño real (la de noche incluida)', gr.slice(0, 4));
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
  for (const [w, h] of [[1920, 1080], [390, 844]]) {
    const m = await nueva({ viewport: { width: w, height: h }, movil: w < 500, touch: w < 500 });
    await ir(m.page, PAG);
    await m.page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 30)); } });
    const grM = await fotosGrandes(m.page);
    comprobar(grM.length === 0, `${w}×${h}: ninguna foto se ve por encima de su tamaño real`, grM.slice(0, 4));
    const des = await sinDesborde(m.page);
    comprobar(des.sw <= des.w && des.anchos.length === 0, `${w}×${h}: sin desborde horizontal en toda la página`, des);
    comprobar(m.page.errores.length === 0, `${w}×${h}: sin errores en la consola`, m.page.errores);
    await m.ctx.close();
  }
}

/* ================= 4. el mapa y las cookies ================= */
if (toca(4)) {
  console.log('\n4. Mapa y aviso de cookies');
  const { ctx, page } = await nueva({ cookies: true });
  await ir(page, PAG);
  const ck0 = await page.evaluate(() => ({ vis: getComputedStyle(document.querySelector('#cookies')).display, iframes: document.querySelectorAll('iframe').length }));
  comprobar(ck0.vis === 'flex' && ck0.iframes === 0, 'en la primera visita sale el aviso de cookies y no hay ningún iframe', ck0);
  await page.click('#ck-si');
  const ck1 = await page.evaluate((k) => ({ vis: getComputedStyle(document.querySelector('#cookies')).display, v: localStorage.getItem(k) }), LLAVE);
  comprobar(ck1.vis === 'none' && ck1.v === 'si', '[4] «Entendido» lo cierra de verdad (display en :not([hidden])) y guarda la marca', ck1);
  await page.reload(); await page.waitForFunction(() => window.Veredas && window.Veredas.web);
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display) === 'none', 'al recargar ya no sale');
  await page.click('#abrir-cookies');
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#cookies')).display) === 'flex', '«Preferencias de cookies» vuelve a enseñarlo');
  await page.click('#ck-no');
  await page.evaluate(() => document.querySelector('#mapa').scrollIntoView());
  await page.click('#mapa-btn');
  const mp = await page.evaluate(() => { const f = document.querySelector('#mapa iframe'); return f && f.src; });
  comprobar(new RegExp(`google\\.com/maps\\?q=${CASA.lat}%2C${CASA.lon}.*output=embed`).test(mp || ''), 'el mapa de Google (sin clave, en la casa de Lugar) solo existe tras pulsar «Ver el mapa»', mp);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 5. el hueco del 3D ================= */
if (toca(5)) {
  console.log('\n5. El hueco del 3D (sin pintar WebGL)');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  await page.evaluate(() => scrollTo(0, document.querySelector('#lugar').getBoundingClientRect().top + scrollY + 150));
  await page.waitForTimeout(400);
  const l = await page.evaluate(() => { const m = document.querySelector('#lugar [data-modulo="lugar"]'); const r = m.getBoundingClientRect(); return { alto: Math.round(r.height), respaldo: !!m.querySelector('.lugar__respaldo'), canvas: m.querySelectorAll('canvas').length, texto: document.querySelector('#lugar .lugar__frase').textContent, cab: document.querySelector('#cab').dataset.tono }; });
  comprobar(l.alto > 40 && l.respaldo && l.canvas === 0, '#lugar: el contenedor existe y se ve el respaldo de la Web (no se pinta WebGL)', l);
  comprobar(/Playa de las Catedrales/.test(l.texto) && l.cab === 'ocaso', '#lugar: el texto de la Web con la ruta a Las Catedrales, y la cabecera toma el tono del ocaso', l);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 6. ¿monte o mar? ================= */
if (toca(6)) {
  console.log('\n6. ¿Monte o mar?: distancias medidas y el tiempo');
  const { ctx, page } = await nueva();
  await ir(page, PAG + '&fecha=2026-12-01');
  await montar(page, '#plan', 'plan');
  await page.waitForFunction(() => !document.querySelector('.plan__tiempo').hidden, null, { timeout: 6000 }).catch(() => {});
  const r0 = await page.evaluate(() => ({ dias: [...document.querySelectorAll('.plan__dias button')].map((b) => b.textContent), pulsado: (document.querySelector('.plan__dias [aria-pressed="true"]') || {}).textContent, frase: (document.querySelector('.plan__veredicto') || {}).textContent, monte: document.querySelector('[data-dia-de="monte"]').textContent, mar: document.querySelector('[data-dia-de="mar"]').textContent, mejor: [...document.querySelectorAll('.plan__lado.es-mejor')].map((x) => x.dataset.lado), filas: document.querySelectorAll('.plan__tabla tbody tr').length }));
  comprobar(r0.dias.length === 4 && r0.dias[0] === 'hoy' && r0.dias[1] === 'mañana' && r0.pulsado === 'mañana', 'el tiempo de 4 días (hoy, mañana…), con mañana elegido de entrada', r0);
  comprobar(/Mañana: en Santalla, 90 % de lluvia; en la costa, 10 % de lluvia\. Día de mar\./.test(r0.frase) && /8° \/ 2°/.test(r0.monte) && /15° \/ 10°/.test(r0.mar) && r0.mejor.join() === 'mar', '«mañana llueve aquí y sale el sol en la costa»: la frase sale de los datos (90 % frente a 10 %) y se marca el lado del mar', r0);
  await page.click('.plan__dias button[data-dia="2"]');
  const r1 = await page.evaluate(() => ({ frase: document.querySelector('.plan__veredicto').textContent, mejor: [...document.querySelectorAll('.plan__lado.es-mejor')].map((x) => x.dataset.lado) }));
  comprobar(/Día de monte/.test(r1.frase) && r1.mejor.join() === 'monte', 'otro día (40 % frente a 70 %): «Día de monte»', r1);
  await page.click('.plan__dias button[data-dia="3"]');
  comprobar(/Parecido en los dos/.test(await page.evaluate(() => document.querySelector('.plan__veredicto').textContent)), 'si se parecen, lo dice: «Parecido en los dos»');
  comprobar(r0.filas === PLAN.sitios.length, `las tablas siguen debajo con los ${PLAN.sitios.length} sitios medidos`, r0.filas);
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
  // sin red para Open-Meteo: solo distancias, sin hueco roto
  const s = await nueva({ sinTiempo: true });
  await ir(s.page, PAG);
  await montar(s.page, '#plan', 'plan');
  await s.page.waitForTimeout(600);
  const r2 = await s.page.evaluate(() => ({ oculto: document.querySelector('.plan__tiempo').hidden, dia: document.querySelector('[data-dia-de="monte"]').getBoundingClientRect().height, filas: document.querySelectorAll('.plan__tabla tbody tr').length }));
  comprobar(r2.oculto && r2.dia === 0 && r2.filas === PLAN.sitios.length, 'si Open-Meteo falla: solo las distancias, sin hueco del tiempo', r2);
  await s.ctx.close();
}

/* ================= 7. reservar: el simulador ================= */
if (toca(7)) {
  console.log('\n7. Reservar: el simulador marcado');
  const { ctx, page } = await nueva({ viewport: { width: 1280, height: 800 } });
  await ir(page, PAG + '&fecha=2026-12-01');
  await page.evaluate(() => document.querySelector('#madriguera').scrollIntoView());
  await page.click('#madriguera [data-reservar]');
  await page.waitForFunction(() => document.querySelector('[data-modulo="reserva"][data-montado]'));
  await page.waitForTimeout(500);
  const inst = () => page.evaluate(() => window.Veredas.web.instDe('reserva').estado());
  const e0 = await inst();
  comprobar(e0.a === 'madriguera' && await page.evaluate(() => document.querySelector('.sim__apto input[value="madriguera"]').checked), '«Ver fechas» de La Madriguera abre el simulador con ese apartamento elegido', e0);
  comprobar(['2027-07-01', '2027-08-31', '2027-03-21', '2027-03-28', '2026-12-05', '2026-12-06', '2026-12-08', '2026-12-31', '2027-04-30', '2027-05-01', '2027-10-12', '2027-11-01'].every((k) => e0.alta.includes(k)) && !['2026-12-10', '2027-03-20', '2027-06-30', '2027-09-01'].some((k) => e0.alta.includes(k)), 'temporada alta (supuesto): julio, agosto, Semana Santa (2027: 21 al 28 de marzo) y los puentes');
  const oc = new Set(e0.ocupados);
  const dia = (n) => `2027-02-${String(n).padStart(2, '0')}`;
  let ini = 0; for (let n = 2; n < 24; n++) if (![0, 1, 2].some((k) => oc.has(dia(n + k)))) { ini = n; break; }
  await page.evaluate(([a, b]) => window.Veredas.web.instDe('reserva').elegir(a, b), [dia(ini), dia(ini + 3)]);
  const e1 = await inst();
  const res = await page.evaluate(() => ({ total: document.querySelector('.resumen__total b').textContent, sin: document.querySelector('.resumen__sin').textContent, wa: document.querySelector('#sim-wa').href, mail: document.querySelector('#sim-correo').href, tel: document.querySelector('#sim-tel').href }));
  comprobar(ini > 0 && e1.cuenta.base === 225 && e1.cuenta.total === 202.5 && res.total === '202,50 €' && res.sin === '225 €', `tres noches en La Madriguera en febrero: 3 × 75 € = 225 €, con el −10 % directo 202,50 € (frente a 225 € sin él; ${dia(ini)})`, { e1: e1.cuenta, res });
  comprobar(/^https:\/\/wa\.me\/34634888389\?text=/.test(res.wa) && decodeURIComponent(res.wa).includes('La Madriguera') && decodeURIComponent(res.wa).includes('2 personas') && /^mailto:apartamentosveredas@gmail\.com\?subject=/.test(res.mail) && res.tel === 'tel:+34634888389', 'al terminar: llamada, WhatsApp y correo con el apartamento, las fechas y las personas escritas', res.wa);
  await page.evaluate(() => window.Veredas.web.instDe('reserva').cuna(true));
  comprobar((await inst()).cuenta.total === 212.5, 'con parque cuna (suyo, desde 10 €): 212,50 €');
  // en julio, temporada alta: 75 × 1,2 = 90 € la noche
  const ocJ = new Set(e0.ocupados); let iniJ = 0; for (let n = 2; n < 27; n++) if (![0, 1].some((k) => ocJ.has(`2027-07-${String(n + k).padStart(2, '0')}`))) { iniJ = n; break; }
  if (iniJ) {
    await page.evaluate(([a, b]) => { const r = window.Veredas.web.instDe('reserva'); r.cuna(false); r.elegir(a, b); }, [`2027-07-${String(iniJ).padStart(2, '0')}`, `2027-07-${String(iniJ + 2).padStart(2, '0')}`]);
    comprobar((await inst()).cuenta.total === 162, 'dos noches en julio (temporada alta, +20 %, supuesto): 2 × 90 € = 180 €, con el −10 %, 162 €');
  } else nota('sin hueco de dos noches libre en julio para probar el precio alto');
  const corta = await page.evaluate(([a, b]) => { window.Veredas.web.instDe('reserva').elegir(a, b); return document.querySelector('.sim__aviso').textContent; }, [dia(ini), dia(ini + 1)]);
  comprobar(/estancia mínima es de 2 noches \(supuesto/.test(corta), 'una noche sola: avisa de la estancia mínima, marcada como supuesto', corta);
  await page.evaluate(() => window.Veredas.web.instDe('reserva').personas(3));
  comprobar(await page.evaluate(() => document.querySelector('[data-personas="1"]').disabled), 'en La Madriguera no se pueden pedir más de 3 personas');
  await page.click('.sim__apto input[value="alpendre"]', { force: true });
  await page.evaluate(() => window.Veredas.web.instDe('reserva').personas(5));
  comprobar(await page.evaluate(() => document.querySelector('[data-personas="1"]').disabled && window.Veredas.web.instDe('reserva').estado().a === 'alpendre'), 'en El Alpendre, hasta 5');
  const dis = await page.evaluate(() => { const o = document.querySelector('.dia.es-ocupado'); return o && o.getAttribute('aria-disabled'); });
  comprobar(dis === 'true', 'los días ocupados (de ejemplo) no se pueden elegir y lo dicen en su etiqueta');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 8. móvil: menú, barra del navegador ================= */
if (toca(8)) {
  console.log('\n8. Móvil: menú y la barra del navegador [3] [10]');
  const { ctx, page } = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true });
  await ir(page, PAG);
  await page.evaluate(() => scrollTo(0, 2400)); await page.waitForTimeout(100);
  await page.click('#menu-btn');
  const m1 = await page.evaluate(() => ({ vis: getComputedStyle(document.querySelector('.menu-movil')).visibility, exp: document.querySelector('#menu-btn').getAttribute('aria-expanded'), h: Math.round(document.querySelector('.menu-movil').getBoundingClientRect().height) }));
  comprobar(m1.vis === 'visible' && m1.exp === 'true' && m1.h >= 800, '[3] el menú se abre a toda altura, con aria-expanded', m1);
  await page.click('#menu-btn');
  comprobar(await page.evaluate(() => document.querySelector('#menu-btn').getAttribute('aria-expanded')) === 'false', 'y el mismo botón lo cierra (queda por encima de la cortina del menú)');
  await page.click('#menu-btn'); await page.click('.menu-movil a[href="#plan"]'); await page.waitForTimeout(800);
  comprobar(await page.evaluate(() => !document.body.classList.contains('menu') && Math.abs(document.querySelector('#plan').getBoundingClientRect().top - 76) < 40), 'un enlace del menú lo cierra y lleva a su sección');
  await page.evaluate(() => { window.__res = 0; document.addEventListener('veredas:resize', () => window.__res++); });
  for (let i = 0; i < 6; i++) { await page.setViewportSize({ width: 390, height: i % 2 ? 844 : 788 }); await page.waitForTimeout(260); }
  comprobar(await page.evaluate(() => window.__res) === 0, '[10] la barra del navegador (cambia solo el alto) no rehace nada: 0 avisos de resize');
  await page.setViewportSize({ width: 844, height: 390 }); await page.waitForTimeout(400);
  comprobar(await page.evaluate(() => window.__res) > 0, 'girar el móvil sí avisa (resize de verdad)');
  comprobar(page.errores.length === 0, 'sin errores en la consola', page.errores);
  await ctx.close();
}

/* ================= 9. sin JS, legales y 404 ================= */
if (toca(9)) {
  console.log('\n9. Sin JS, legales y 404');
  const { ctx, page } = await nueva({ sinJs: true });
  await page.goto(PAG, { waitUntil: 'load' });
  const r = await page.evaluate(() => { const g = document.querySelector('.portada__tit-ancho').getBoundingClientRect(); const m = document.querySelector('.portada__monte img'); return { tit: Math.round(g.width), monte: m.complete && m.naturalWidth > 0, anim: getComputedStyle(document.querySelector('.portada__titular')).animationName, tablas: document.querySelectorAll('.plan__tabla tbody tr').length, sim: document.querySelectorAll('.sim__lista li').length, cual: document.querySelectorAll('.cual__lista > div').length, noche: document.querySelector('.pie__noche img').complete, cab: document.querySelector('#cab').dataset.tono }; });
  comprobar(r.tit > 300 && r.monte && (r.anim === 'none' || r.anim === '') && r.tablas >= 15 && r.sim === 2 && r.cual === 4 && r.noche, 'sin JS: la foto compuesta (cielo, «Veredas» y el monte) quieta, las tablas de «¿Monte o mar?», los dos apartamentos para reservar, el comparador y el pie de noche', r);
  await ctx.close();
  const { ctx: c2, page: p2 } = await nueva();
  for (const f of ['aviso-legal', 'privacidad', 'cookies', 'accesibilidad', '404']) {
    await p2.goto(BASE + f + '.html', { waitUntil: 'load' });
    const t = await p2.evaluate(() => ({ h1: document.querySelector('h1').textContent, sw: document.documentElement.scrollWidth, w: innerWidth }));
    comprobar(t.h1.length > 4 && t.sw <= t.w, `${f}.html: carga, con su título («${t.h1}») y sin desborde`);
  }
  comprobar(new RegExp(LLAVE).test(leer('cookies.html')) && new RegExp(LLAVE).test(leer('privacidad.html')) && /Open-Meteo/.test(leer('cookies.html')), `cookies y privacidad dicen lo único que se guarda (${LLAVE}) y la petición a Open-Meteo`);
  comprobar(p2.errores.length === 0, 'sin errores en las legales y el 404', p2.errores);
  await c2.close();
}

/* ================= 10. foco, mando de maqueta y densidades ================= */
if (toca(10)) {
  console.log('\n10. Foco del teclado y el mando de maqueta (dos densidades)');
  const { ctx, page } = await nueva();
  await ir(page, PAG);
  await page.evaluate(() => scrollTo(0, document.querySelector('#apartamentos').offsetTop));
  await page.focus('#alpendre .galeria__ir'); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
  await page.waitForTimeout(150);
  const f = await page.evaluate(() => { const e = document.activeElement; const cs = getComputedStyle(e); const r = e.getBoundingClientRect(); const p = document.querySelector('#foco-escama'); const q = p.getBoundingClientRect(); const ps = getComputedStyle(p); return { el: e.tagName, outline: cs.outlineStyle, ancho: cs.outlineWidth, escama: p.classList.contains('es-visible'), rodea: q.left < r.left && q.right > r.right && q.top < r.top && q.bottom > r.bottom, radio: ps.borderBottomLeftRadius, radioArriba: ps.borderTopLeftRadius, color: ps.borderTopColor }; });
  comprobar(f.outline === 'solid' && parseFloat(f.ancho) >= 2 && f.escama && f.rodea && /50%/.test(f.radio) && parseFloat(f.radioArriba) <= 8, 'el foco tiene la forma de una escama de pizarra (recta arriba, redonda abajo) alrededor de lo enfocado, con el contorno de 2 px debajo', f);
  await page.evaluate(() => document.querySelector('.pie a').scrollIntoView());
  await page.focus('.pie a'); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab'); await page.waitForTimeout(150);
  comprobar(await page.evaluate(() => document.querySelector('#foco-escama').classList.contains('es-oscuro')), 'en el pie de noche, la escama cambia a su color claro');
  comprobar(await page.evaluate(() => getComputedStyle(document.querySelector('#mando')).display === 'none'), 'sin ?revision el mando no existe para el cliente');
  await ctx.close();
  const rev = await nueva({ cookies: true });
  await ir(rev.page, PAG + '&revision');
  comprobar(await rev.page.evaluate(() => document.querySelector('#mando').hidden), 'con ?revision, el mando se aparta mientras está el aviso de cookies');
  await rev.page.click('#ck-si');
  comprobar(await rev.page.evaluate(() => !document.querySelector('#mando').hidden && getComputedStyle(document.querySelector('#mando')).display !== 'none'), 'y aparece al cerrarlo');
  const fondos = () => rev.page.evaluate(() => ['.casa', '.equipamiento', '.reservar', '.contacto'].map((s) => getComputedStyle(document.querySelector(s)).backgroundImage + '|' + getComputedStyle(document.querySelector(s)).backgroundColor));
  const f0 = await fondos();
  comprobar(new Set(f0).size === 4, '«Anochecer»: cada tramo con su tono de cielo (del día al anochecer)', f0);
  await rev.page.click('#mando button[data-densidad="sobria"]'); await rev.page.waitForTimeout(300);
  const so = await rev.page.evaluate(() => ({ cl: document.documentElement.classList.contains('densidad-sobria'), url: location.search, vistazo: document.querySelector('.vistazo').getBoundingClientRect().height, filas: document.querySelectorAll('.vistazo tbody tr').length, escamas: getComputedStyle(document.querySelector('.equipamiento .escamas')).display, sw: document.documentElement.scrollWidth, w: innerWidth }));
  const f1 = await fondos();
  comprobar(so.cl && /densidad=sobria/.test(so.url) && so.vistazo > 150 && so.filas >= 6 && so.escamas === 'none' && new Set(f1).size === 1 && so.sw <= so.w, '«Pizarra»: un solo tono en toda la página y sin escamas, y a cambio una tabla que la otra no tiene («Los dos, de un vistazo»)', { so, f1 });
  await rev.page.click('#mando button[data-densidad="anochecer"]'); await rev.page.waitForTimeout(300);
  comprobar(await rev.page.evaluate(() => !document.documentElement.classList.contains('densidad-sobria') && getComputedStyle(document.querySelector('.vistazo')).display === 'none'), 'y se puede volver a «Anochecer»');
  comprobar(rev.page.errores.length === 0, 'sin errores en la consola', rev.page.errores);
  await rev.ctx.close();
}

/* ================= 11. rendimiento: móvil de gama media ================= */
if (toca(11)) {
  console.log('\n11. Rendimiento (412×915, DPR 2,6, CPU ×4, 4G lenta, con movimiento)');
  const pf = await nueva({ viewport: { width: 412, height: 915 }, movil: true, touch: true, movimiento: true, dpr: 2.625 });
  const cdp = await pf.ctx.newCDPSession(pf.page);
  await cdp.send('Network.enable'); await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await pf.page.addInitScript(() => { window.__lcp = 0; window.__lt = []; new PerformanceObserver((l) => { for (const e of l.getEntries()) { window.__lcp = e.startTime; window.__lcpEl = (e.element && (e.element.tagName + '.' + (e.element.className || '') + ' ' + (e.url || '').split('/').pop())) || ''; } }).observe({ type: 'largest-contentful-paint', buffered: true }); new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__lt.push(Math.round(e.duration)); }).observe({ type: 'longtask', buffered: true }); window.__foto = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.identifier === 'portada') window.__foto = e.renderTime || e.loadTime; }).observe({ type: 'element', buffered: true }); });
  await pf.page.goto(PAG, { waitUntil: 'load' });
  await pf.page.waitForFunction(() => window.Veredas && window.Veredas.web);
  await pf.page.waitForTimeout(3000);
  const r = await pf.page.evaluate(() => ({ foto: Math.round(window.__foto), lcp: Math.round(window.__lcp), el: window.__lcpEl, lt: window.__lt, cls: +performance.getEntriesByType('layout-shift').reduce((s2, e) => s2 + (e.hadRecentInput ? 0 : e.value), 0).toFixed(3), src: document.querySelector('.portada__monte img').currentSrc.split('/').pop(), kb: Math.round((performance.getEntriesByName(document.querySelector('.portada__monte img').currentSrc)[0] || {}).encodedBodySize / 1024) }));
  comprobar(r.lcp > 0 && r.lcp < 2500 && r.foto > 0 && r.foto < 2500 && r.cls < 0.1, `LCP ${(r.lcp / 1000).toFixed(2)} s en móvil estrangulado (${r.el}) y el monte de la portada pintado a los ${(r.foto / 1000).toFixed(2)} s (${r.src}, ${r.kb} KB); tareas largas: ${r.lt.join(', ') || 'ninguna'} ms; CLS ${r.cls}`, r);
  comprobar(/^alto-/.test(r.src), 'en el móvil baja el recorte «alto» (no la foto entera)', r.src);
  const ms = await pf.page.evaluate(async () => { const t = []; for (let y = 0; y < 1400; y += 40) { const a = performance.now(); scrollTo(0, y); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); t.push(performance.now() - a); } t.sort((a, b) => a - b); return { mediana: +t[t.length >> 1].toFixed(1), p90: +t[Math.floor(t.length * 0.9)].toFixed(1) }; });
  nota(`la portada al bajar, con la CPU ×4: mediana ${ms.mediana} ms y p90 ${ms.p90} ms por paso de scroll (dos fotogramas)`);
  comprobar(pf.page.errores.length === 0, 'sin errores con la red y la CPU estranguladas', pf.page.errores);
  await pf.ctx.close();
}

/* ================= 12. con movimiento (una vez, al final): asomar, el gesto y al bajar ================= */
if (toca(12)) {
  console.log('\n12. Con movimiento: las letras asoman, el gesto con ratón y dedo, se hunden al bajar y la recarga [12]');
  const { ctx: c, page } = await nueva({ movimiento: true });
  // a mitad de la subida (fotograma intermedio): las letras van por detrás del monte, más abajo que al final
  await page.goto(PAG, { waitUntil: 'load' });
  await page.waitForFunction(() => window.Veredas && window.Veredas.web);
  const asomando = await page.evaluate(() => new Promise((ok) => { const t = document.querySelector('.portada__titular'); const lee = () => new DOMMatrix(getComputedStyle(t).transform).m42; let max = 0; const t0 = performance.now(); (function f() { max = Math.max(max, lee()); if (performance.now() - t0 < 900) requestAnimationFrame(f); else ok({ max, clase: document.querySelector('.portada').className }); })(); }));
  await page.waitForFunction(() => document.querySelector('.portada').classList.contains('ya-asomo'), null, { timeout: 6000 }).catch(() => {});
  const fin = await page.evaluate(() => ({ y: new DOMMatrix(getComputedStyle(document.querySelector('.portada__titular')).transform).m42, clase: document.querySelector('.portada').className }));
  comprobar(asomando.max > 40 && Math.abs(fin.y) < 0.5 && /monte-listo/.test(asomando.clase) && /ya-asomo/.test(fin.clase), `al llegar, «Veredas» asoma por detrás del monte en cuanto el monte está pintado (bajado ${Math.round(asomando.max)} px a mitad de camino, 0 al final)`, { asomando, fin });
  const est = () => page.evaluate(() => window.Veredas.web.instDe('portada').estado());
  const trans = () => page.evaluate(() => ({ m: new DOMMatrix(getComputedStyle(document.querySelector('.portada__monte')).transform).m41, t: new DOMMatrix(getComputedStyle(document.querySelector('.portada__tit-caja')).transform).m41 }));
  await page.mouse.move(1180, 400, { steps: 8 }); await page.waitForTimeout(900);
  const t1 = await trans();
  comprobar(t1.m < -8 && t1.t < 0 && Math.abs(t1.t) < Math.abs(t1.m), `ratón a la derecha: el monte se mueve más que las letras (están detrás): ${t1.m.toFixed(1)} / ${t1.t.toFixed(1)} px`, t1);
  await page.evaluate(() => document.querySelector('.portada__escena').dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'mouse' })));
  await page.waitForTimeout(1500);
  comprobar(Math.abs((await trans()).m) < 1, 'al salir el ratón, vuelven a su sitio con el muelle');
  // al bajar: las letras se hunden
  const pasos = [];
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 120); await page.waitForTimeout(140); pasos.push(await page.evaluate(() => ({ h: +getComputedStyle(document.querySelector('.portada')).getPropertyValue('--hundir'), y: Math.round(new DOMMatrix(getComputedStyle(document.querySelector('.portada__tit-caja')).transform).m42) }))); }
  comprobar(pasos.every((x, i) => i === 0 || x.h >= pasos[i - 1].h) && pasos[pasos.length - 1].h > 0.6 && pasos[pasos.length - 1].y > 60, `al bajar, las letras se hunden detrás del monte (--hundir hasta ${pasos[pasos.length - 1].h}, ${pasos[pasos.length - 1].y} px)`, pasos);
  const alto = await page.evaluate(() => document.documentElement.scrollHeight);
  const tonos = new Set();
  for (let y = 0; y < alto; y += 700) { await page.mouse.wheel(0, 700); await page.waitForTimeout(80); tonos.add(await page.evaluate(() => document.querySelector('#cab').dataset.tono)); }
  comprobar(['dia', 'tarde', 'rosa', 'lila', 'noche'].every((t) => tonos.has(t)), `bajando, la cabecera pasa por los tonos del cielo hasta la noche (${[...tonos].join(' → ')})`, [...tonos]);
  comprobar(await page.evaluate(() => document.querySelectorAll('[data-modulo][data-montado]').length >= 3), 'bajando con la rueda, los módulos se van montando al acercarse');
  comprobar(page.errores.length === 0, 'sin errores en la consola con movimiento', page.errores);
  await page.reload({ waitUntil: 'load' }); await page.waitForFunction(() => window.Veredas && window.Veredas.web); await page.waitForTimeout(300);
  comprobar(await page.evaluate(() => scrollY) === 0, '[12] recargar a media página entra arriba (scrollY 0)');
  await c.close();
  // dedo de verdad (CDP) en el móvil: arrastrar en horizontal mueve las capas; en vertical, la página baja
  const mv = await nueva({ viewport: { width: 390, height: 844 }, movil: true, touch: true, movimiento: true });
  await ir(mv.page, PAG);
  await mv.page.waitForFunction(() => document.querySelector('[data-modulo="portada"][data-montado]'), null, { timeout: 10000 });
  const cdp = await mv.ctx.newCDPSession(mv.page);
  const toque = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await toque('touchStart', 120, 300);
  for (let i = 1; i <= 8; i++) { await toque('touchMove', 120 + i * 18, 301); await mv.page.waitForTimeout(30); }
  await mv.page.waitForTimeout(300);
  const dx = await mv.page.evaluate(() => window.Veredas.web.instDe('portada').estado().px);
  await toque('touchEnd'); await mv.page.waitForTimeout(1600);
  const dx2 = await mv.page.evaluate(() => window.Veredas.web.instDe('portada').estado().px);
  comprobar(dx > 0.5 && Math.abs(dx2) < 0.05, `dedo: arrastrar en horizontal mueve las capas (${dx.toFixed(2)}) y al soltar vuelven (${dx2.toFixed(2)})`, [dx, dx2]);
  const y0 = await mv.page.evaluate(() => scrollY);
  await toque('touchStart', 200, 420);
  for (let i = 1; i <= 10; i++) { await toque('touchMove', 200, 420 - i * 30); await mv.page.waitForTimeout(16); }
  await toque('touchEnd'); await mv.page.waitForTimeout(600);
  const y1 = await mv.page.evaluate(() => scrollY);
  comprobar(y1 > y0 + 80, `y arrastrar en vertical sobre la portada baja la página (${Math.round(y1 - y0)} px): touch-action pan-y, sin giroscopio`, [y0, y1]);
  comprobar(mv.page.errores.length === 0, 'sin errores en la consola en el móvil con movimiento', mv.page.errores);
  await mv.ctx.close();
}

  } finally { await browser.close(); }
}
servidor.close();
const terceros = [...new Set(externas.map((u) => new URL(u).hostname))];
if (necesitaNav) comprobar(terceros.length === 0, 'la página no pide nada a terceros por su cuenta (letras, iconos y datos van con la web; Open-Meteo solo para el tiempo)', terceros);
console.log(`\n${nOk} bien, ${fallos.length} mal`);
if (fallos.length) { console.log('\nFALLAN:'); fallos.forEach((f) => console.log('  - ' + f)); }
process.exitCode = fallos.length ? 1 : 0;
