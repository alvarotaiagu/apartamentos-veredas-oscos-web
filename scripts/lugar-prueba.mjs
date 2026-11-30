/* Comprobación del módulo lugar de Apartamentos Rurales Veredas (agente Lugar 3D). NO pinta el 3D.
   1. Node: las funciones puras de js/lugar.js (sol, luna, interpolación, sitios, tramos, sombra del relieve).
   2. Datos: data/lugar-casa.json y data/lugar-ruta.json (el contrato del ENCARGO), la Reserva, lugar-mapa.json,
      lugar-escena.json, img/lugar/ y pesos.
   3. Plan B en Chromium sin WebGL (--disable-3d-apis + navigator.webdriver): el mapa con la ruta, el límite de la
      Reserva, los tramos y los sitios, sin scroll horizontal, destruir().
   4. La escena 3D con Three.js de verdad y un WebGLRenderer FALSO que no pinta: monta, sin NaN, las fases del vuelo
      (casa, lo alto con el límite, la ruta, Las Catedrales), la cámara nunca bajo el relieve, la luz de distintas
      horas, pausa fuera de pantalla, «Ver el mapa», destruir(), el móvil.
   5. Three.js de verdad contra un contexto WebGL DE PEGA (sin GPU): recorre la escena sin errores y deja el texto de
      los shaders en ref/raw/lugar-cache/shaders/ (sin compilar).
   Uso: node scripts/lugar-prueba.mjs                 (puerto 9022; un solo Chromium, 1280×800 y 390×844, escala 1)
        node scripts/lugar-prueba.mjs --sin-navegador (solo 1 y 2)
   Se niega a arrancar si hay otra prueba de Playwright en marcha (CLAUDE.md de WEBS NEGOCIOS). */
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = 9022;
let fallos = 0, bien = 0;
const ok = (c, txt) => { if (c) { bien++; console.log('  ok  ', txt); } else { fallos++; console.log('  MAL ', txt); } };
const lee = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const json = (f) => JSON.parse(lee(f));
const coma = (v, d = 1) => v.toFixed(d).replace('.', ',');

/* ---------- 1. funciones puras ---------- */
console.log('1. funciones puras de js/lugar.js');
const ctx = { URL, URLSearchParams, Intl, Math, Date, console, document: { currentScript: null }, location: { href: 'http://localhost/', search: '' } };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(lee('js/lugar.js'), ctx, { filename: 'lugar.js' });
const L = ctx.Veredas.lugar;
const CASA = json('data/lugar-casa.json'), RUTA = json('data/lugar-ruta.json'), RES = json('data/lugar-reserva.json'), MAPA = json('data/lugar-mapa.json'), ESC = json('data/lugar-escena.json');
ok(typeof L.montar === 'function' && typeof L.sol === 'function', 'Veredas.lugar expone montar() y sol()');
const pj = L.sol(new Date('2026-06-21T12:29:00Z'), CASA.lat, CASA.lon);
ok(pj.altura > 69.8 && pj.altura < 70.6 && pj.azimut > 170 && pj.azimut < 190, `sol el 21-jun a mediodía solar: ${pj.altura.toFixed(2)}° al ${pj.azimut.toFixed(0)}° (90 − 43,26 + 23,44 = 70,18)`);
const pd = L.sol(new Date('2026-12-21T12:29:00Z'), CASA.lat, CASA.lon);
ok(pd.altura > 22.6 && pd.altura < 23.8, `sol el 21-dic a mediodía solar: ${pd.altura.toFixed(2)}° (90 − 43,26 − 23,44 = 23,30)`);
const ln = L.luna(new Date('2026-11-24T20:00:00Z'), CASA.lat, CASA.lon);
ok(Number.isFinite(ln.alt) && ln.luz >= 0 && ln.luz <= 1 && ln.fase >= 0 && ln.fase <= 1, `luna el 24-nov a las 21:00: ${ln.alt.toFixed(0)}° al ${ln.az.toFixed(0)}°, iluminada ${(ln.luz * 100).toFixed(0)} %`);
const f1 = L.fraseCielo(new Date('2026-11-30T14:00:00Z'), CASA.lat, CASA.lon, true), f2 = L.fraseCielo(new Date('2026-11-30T22:30:00Z'), CASA.lat, CASA.lon, false);
ok(/^A las 15:00 en Santalla: el sol está al (suroeste|sur)/.test(f1) && /es de noche/.test(f2), `frase del cielo: «${f1}» / «${f2}»`);
const mono = L.monotona([0, 1, 2, 3], [0, 10, 10, 30]);
ok(mono(0.5) > 0 && mono(0.5) < 10 && Math.abs(mono(1.5) - 10) < 1e-9 && mono(2.5) > 10 && mono(2.5) < 30, 'la interpolación del vuelo no se pasa de sus claves');
const H_ = RUTA.hitos;
const he = L.hitoEn(H_, 31.5), h0 = L.hitoEn(H_, 0), hf = L.hitoEn(H_, 99);
ok(he.actual.nombre === 'Vegadeo' && he.siguiente.nombre === 'Puente sobre el Eo' && h0.actual.tipo === 'casa' && hf.actual.tipo === 'destino' && hf.siguiente === null, 'hitoEn(31,5) = Vegadeo → Puente sobre el Eo; en 0, la casa; al final, Las Catedrales');
ok(L.tramoEn(MAPA.tramos, 0) === 0 && L.tramoEn(MAPA.tramos, 20) === 1 && L.tramoEn(MAPA.tramos, 35) === 2 && L.tramoEn(MAPA.tramos, 50.9) === 3 && L.tramoEn(MAPA.tramos, 99) === 3, 'tramoEn: km 0 el monte, 20 bajando al Eo, 35 la ría, 50,9 la costa');
{
  const muro = (x) => (x > 400 && x < 500 ? 300 : 0), caja = { x0: -1000, z0: -1000, x1: 1000, z1: 1000 }, o = new Uint8Array(20 * 20 * 4);
  L.sombraRelieve(muro, caja, 20, 20, 90, 20, o, 0, 20, 330);
  const en = (x, z) => o[(Math.floor((z + 1000) / 100) * 20 + Math.floor((x + 1000) / 100)) * 4];
  const a = en(-200, 0), b = en(250, 0), c = en(700, 0);
  L.sombraRelieve(muro, caja, 20, 20, 90, 80, o, 0, 20, 330); const d = en(250, 0);
  L.sombraRelieve(muro, caja, 20, 20, 90, -5, o, 0, 20, 330); const g = en(-200, 0);
  ok(a === 0 && b === 0 && c === 255 && d === 255 && g === 0, `sombra del relieve (muro de 300 m): sol bajo al este → sombra al oeste (${a}, ${b}), luz al este (${c}); sol alto → luz (${d}); de noche, oscuro (${g})`);
}

/* ---------- 2. datos ---------- */
console.log('2. datos');
const hav = (a, b) => { const R = Math.PI / 180, p1 = a[1] * R, p2 = b[1] * R, x = Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin((b[0] - a[0]) * R / 2) ** 2; return 2 * 6371008.8 * Math.asin(Math.sqrt(x)); };
ok(typeof CASA.lat === 'number' && typeof CASA.lon === 'number' && typeof CASA.cota === 'number' && typeof CASA.catastro === 'string' && typeof CASA.fuente === 'string' && typeof CASA.rumbo_fachada === 'number',
  `lugar-casa.json cumple el contrato: ${CASA.lat}, ${CASA.lon} · ${CASA.cota} m · ${CASA.catastro} · fachada al ${CASA.rumbo_fachada}°`);
ok(/^(A\d{8}PH69A)( · A\d{8}PH69A)*$/.test(CASA.catastro) && CASA.catastroParcelas.length === 3 && CASA.cota > 500 && CASA.cota < 545 && hav([CASA.lon, CASA.lat], [CASA.gps.aRuaOsm.lon, CASA.gps.aRuaOsm.lat]) < 100,
  `la casa: tres parcelas del Catastro, a ${Math.round(hav([CASA.lon, CASA.lat], [CASA.gps.aRuaOsm.lon, CASA.gps.aRuaOsm.lat]))} m del lugar «A Rúa» de OSM; Turismo Asturias a ${CASA.gps.turismoAsturias.aMetros} m, el mapa de su web a ${CASA.gps.mapaDeSuWeb.aMetros} m`);
ok(RUTA.destino === 'Playa de las Catedrales' && typeof RUTA.km === 'number' && Number.isInteger(RUTA.minutos) && RUTA.fuente === 'OSRM' && Array.isArray(RUTA.hitos) && H_.every((h) => h.nombre && [h.lat, h.lon, h.km_desde_casa].every(Number.isFinite)) && RUTA.reserva_biosfera && RUTA.reserva_biosfera.fuente && RUTA.reserva_biosfera.licencia,
  `lugar-ruta.json cumple el contrato: ${RUTA.destino}, ${coma(RUTA.km)} km, ${RUTA.minutos} min, fuente ${RUTA.fuente}, ${H_.length} hitos, Reserva: ${RUTA.reserva_biosfera.licencia}`);
const R_ = RUTA.ruta;
let suma = 0, mono2 = true, saltoMax = 0;
for (let i = 1; i < R_.length; i++) { const d = hav(R_[i - 1], R_[i]); suma += d; saltoMax = Math.max(saltoMax, d); if (R_[i][3] <= R_[i - 1][3]) mono2 = false; }
const osrm = RUTA.fuenteDetalle.metrosOsrm;
ok(mono2 && R_[0][3] === 0 && Math.abs(R_[R_.length - 1][3] * 1000 - osrm) < 60, `km crecientes de 0 a ${R_[R_.length - 1][3]} (OSRM: ${(osrm / 1000).toFixed(3)} km)`);
ok(Math.abs(suma - osrm) / osrm < 0.005 && saltoMax < 210, `suma de la geometría adelgazada ${(suma / 1000).toFixed(3)} km frente a ${(osrm / 1000).toFixed(3)} km de OSRM (${((suma - osrm) / osrm * 100).toFixed(2)} %); tramo más largo ${saltoMax.toFixed(0)} m`);
ok(RUTA.km === Math.round(osrm / 100) / 10 && RUTA.minutos === Math.round(RUTA.fuenteDetalle.segundosOsrm / 60), `km ${RUTA.km} y minutos ${RUTA.minutos} son los de OSRM, redondeados`);
ok(hav(R_[0], [CASA.lon, CASA.lat]) < 30 && hav(R_[R_.length - 1], [RUTA.destinoDetalle.lon, RUTA.destinoDetalle.lat]) < 30, `la ruta empieza a ${hav(R_[0], [CASA.lon, CASA.lat]).toFixed(0)} m del centro de la casa y acaba a ${hav(R_[R_.length - 1], [RUTA.destinoDetalle.lon, RUTA.destinoDetalle.lat]).toFixed(0)} m de la bajada a la playa`);
const cerca = (h) => Math.min(...R_.map((p) => hav(p, [h.lon, h.lat])));
ok(H_.length >= 8 && H_[0].tipo === 'casa' && H_[0].km_desde_casa === 0 && H_[H_.length - 1].tipo === 'destino' && H_.every((h, i) => !i || h.km_desde_casa > H_[i - 1].km_desde_casa) && H_.every((h) => cerca(h) < 120),
  `${H_.length} hitos en orden y sobre la carretera (a menos de 120 m): ` + H_.map((h) => `${h.nombre} ${coma(h.km_desde_casa)}`).join(' · '));
ok(H_.slice(1).every((h) => /^(node|way)\/\d+$/.test(h.osm || '')) && !H_.some((h) => /Barcia/.test(h.nombre)), 'cada hito lleva su elemento de OpenStreetMap; Barcia (la de Casa Freixe) no es hito');
// la Reserva: dentro / fuera, con su propio polígono
const dentro = (lon, lat) => RES.anillos.some((a) => { let c = false; for (let i = 0, j = a.length - 1; i < a.length; j = i++) { const [xi, yi] = a[i], [xj, yj] = a[j]; if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) c = !c; } return c; });
ok(dentro(CASA.lon, CASA.lat) && dentro(RUTA.destinoDetalle.lon, RUTA.destinoDetalle.lat) && R_.every((p) => dentro(p[0], p[1])) && !dentro(-6.944, 43.570) && !dentro(-7.256, 43.569),
  `la Reserva (simplificada a 25 m, ${RES.anillos.reduce((s, a) => s + a.length, 0)} puntos): la casa, Las Catedrales y los ${R_.length} puntos de la ruta dentro; Tapia y Foz fuera`);
ok(RES.areaKm2 > 1560 && RES.areaKm2 < 1610 && /OpenStreetMap/.test(RES.fuente) && /ODbL/.test(RES.licencia), `superficie ${RES.areaKm2} km² (MITECO: 1.593,79 km²) · ${RES.fuente.slice(0, 60)}…`);
ok(MAPA.tramos.length === 4 && MAPA.tramos[0].desde === 0 && Math.abs(MAPA.tramos[3].hasta - RUTA.km) < 1e-9 && MAPA.tramos.every((t, i) => !i || Math.abs(t.desde - MAPA.tramos[i - 1].hasta) < 1e-9) && MAPA.tramos[0].cotaMax === RUTA.cotaMax,
  'cuatro tramos seguidos de 0 a ' + coma(RUTA.km) + ' km: ' + MAPA.tramos.map((t) => `${t.nombre} (${coma(t.desde)}-${coma(t.hasta)})`).join(' · '));
const V_ = ESC.vuelo;
ok(V_[0].p === 0 && V_[V_.length - 1].p === 1 && V_.every((v, i) => !i || (v.p > V_[i - 1].p && v.km >= V_[i - 1].km)) && V_.every((v) => v.pos.concat(v.mira).every(Number.isFinite)), `vuelo: ${V_.length} claves de p = 0 a 1, km sin retroceder`);
ok(ESC.hitos.length === H_.length && ESC.hitos.every((h, i) => h.km === H_[i].km_desde_casa && h.nombre === H_[i].nombre) && Math.abs(ESC.kmFinal - R_[R_.length - 1][3]) < 1e-6, 'la escena lleva los mismos hitos y km que lugar-ruta.json');
const dir = path.join(RAIZ, 'img/lugar'), hay = new Set(fs.readdirSync(dir)), pide = new Set();
Object.values(ESC.rasters).forEach((r) => pide.add(r.archivo));
[ESC.orto.base, ESC.orto.lejos, ESC.orto.casa, ESC.orto.catedrales, ESC.mapa, ...ESC.orto.bloques.filter((b) => b.archivos)].forEach((o) => Object.values(o.archivos).forEach((a) => pide.add(a)));
ok([...pide].every((a) => hay.has(a)) && [...hay].every((a) => pide.has(a)), `img/lugar: ${hay.size} ficheros, todos usados y ninguno de más` + ([...hay].filter((a) => !pide.has(a)).length ? ' · SOBRAN ' + [...hay].filter((a) => !pide.has(a)).join(', ') : '') + ([...pide].filter((a) => !hay.has(a)).length ? ' · FALTAN ' + [...pide].filter((a) => !hay.has(a)).join(', ') : ''));
const dimPng = (f) => { const b = fs.readFileSync(path.join(dir, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
ok(Object.values(ESC.rasters).every((r) => { const d = dimPng(r.archivo); return d[0] === r.w && d[1] === r.h; }), 'tamaño de los PNG de alturas = el del JSON');
const mb = (fs_) => fs_.reduce((s, f) => s + fs.statSync(path.join(RAIZ, f)).size, 0) / 1048576;
const R3 = ESC.rasters, O3 = ESC.orto;
const de = (cal, cor) => ['data/lugar-escena.json', 'vendor/three-0.160.0.module.min.js', ...[cor, R3.casa.archivo, R3.catedrales.archivo, R3.lejos.archivo, O3.base.archivos[cal], O3.lejos.archivos[cal], O3.casa.archivos[cal], O3.catedrales.archivos[cal], ...O3.bloques.filter((b) => b.archivos).map((b) => b.archivos[cal])].map((a) => 'img/lugar/' + a)];
const pAlta = mb(de('alta', R3.corredor.archivo)), pBaja = mb(de('baja', R3.corredor60.archivo)), pB = mb(['data/lugar-ruta.json', 'data/lugar-reserva.json', 'data/lugar-mapa.json', 'img/lugar/' + ESC.mapa.archivos.alta]);
ok(pAlta < 9 && pBaja < 4.5 && pB < 0.8 && Math.abs(MAPA.pesoLigeraMB - pBaja) < 0.4, `pesos: 3D escritorio ${pAlta.toFixed(2)} MB en total (los bloques de ortofoto, según avanza), 3D ligero/móvil ${pBaja.toFixed(2)} MB (el botón dice ${coma(MAPA.pesoLigeraMB)}), plan B ${(pB * 1024).toFixed(0)} KB · img/lugar ${mb([...hay].map((a) => 'img/lugar/' + a)).toFixed(2)} MB`);

if (process.argv.includes('--sin-navegador')) { console.log(`\n${bien} bien, ${fallos} mal (sin navegador)`); process.exit(fallos ? 1 : 0); }

/* ---------- 3. plan B en el navegador, sin WebGL ---------- */
console.log('3. plan B en Chromium sin WebGL');
if (process.platform === 'win32' && !process.argv.includes('--aunque-haya-otra')) {
  const t = execSync('tasklist /FI "IMAGENAME eq chrome-headless-shell.exe" /NH', { encoding: 'utf8' });
  if (/chrome-headless-shell/i.test(t)) { console.log('  Hay otra prueba de Playwright en marcha (chrome-headless-shell.exe). Espera a que acabe y vuelve a lanzar.'); process.exit(2); }
}
const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const srv = http.createServer((req, res) => {
  const f = path.join(RAIZ, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!f.startsWith(RAIZ) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((z) => srv.listen(PUERTO, z));
const URLP = `http://localhost:${PUERTO}/scripts/lugar-prueba.html`;
const browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-webgl', '--disable-gpu'] });
const errDe = (page, lista) => {
  page.on('pageerror', (e) => lista.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' || (m.type() === 'warning' && /Lugar/.test(m.text()))) lista.push(m.text()); });
  page.on('requestfailed', (q) => lista.push('falla ' + q.url()));
};
try {
  for (const [w, h] of [[1280, 800], [390, 844]]) {
    const ctxB = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const page = await ctxB.newPage();
    const errores = []; errDe(page, errores);
    let pidioThree = false, pidioEscena = false; page.on('request', (q) => { if (/three-0\.160/.test(q.url())) pidioThree = true; if (/lugar-escena/.test(q.url())) pidioEscena = true; });
    await page.goto(URLP + '?hora=15:00&fecha=2026-11-30');
    await page.waitForFunction(() => document.querySelector('[data-modulo="lugar"]').dataset.montado === '1');
    await page.locator('#lugar').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelectorAll('.lugar__mapa .lugar__marca').length > 5 && document.querySelector('[data-l="lectura"]').textContent.length > 5, null, { timeout: 8000 });
    await page.waitForFunction(() => { const i = document.querySelector('.lugar__mapa image'); return i && i.getBBox().width > 0; });
    const r = await page.evaluate(() => {
      const el = document.querySelector('[data-modulo="lugar"]'), marco = el.querySelector('.lugar__mapa-marco').getBoundingClientRect();
      return {
        modo: el.dataset.modo, pista: getComputedStyle(el.querySelector('.lugar__pista')).display !== 'none', lienzo: !!el.querySelector('canvas.lugar__lienzo'),
        ruta: el.querySelector('.lugar__mapa .lugar__ruta').getTotalLength(), limite: el.querySelector('.lugar__mapa .lugar__limite').getTotalLength(), fuera: el.querySelector('.lugar__mapa .lugar__fuera').getAttribute('fill-rule'),
        marcas: el.querySelectorAll('.lugar__mapa .lugar__marca').length, lugares: [...el.querySelectorAll('.lugar__mapa .lugar__lugar')].map((t) => t.textContent),
        cifras: [...el.querySelectorAll('.lugar__cifras p')].map((p) => p.textContent), tramos: [...el.querySelectorAll('.lugar__tramo')].map((b) => b.textContent),
        lectura: el.querySelector('[data-l="lectura"]').textContent, sitios: [...el.querySelectorAll('.lugar__sitios b')].map((b) => b.textContent),
        cielo: el.querySelector('[data-l="cielo2d"]').textContent, boton: !el.querySelector('[data-l="a3d"]').hidden, anchoDoc: document.documentElement.scrollWidth, anchoVista: innerWidth,
        marco: [marco.width, marco.height], fuente: el.querySelector('.lugar__fuente').textContent,
        imgSrc: el.querySelector('.lugar__mapa image').getAttribute('href'),
      };
    });
    console.log(`   ${w}×${h}`);
    ok(r.modo === 'plano' && !r.pista && !r.lienzo && !pidioThree && !pidioEscena, 'plan B, sin pista ni lienzo, sin pedir Three.js ni la escena 3D (no se pinta WebGL)');
    ok(r.ruta > 1500 && r.limite > 1500 && r.fuera === 'evenodd' && r.marcas === H_.length, `el mapa: la ruta (${Math.round(r.ruta)} px de trazo), el límite de la Reserva (${Math.round(r.limite)} px), lo de fuera sombreado y ${r.marcas} sitios pulsables`);
    ok(['Santalla', 'Vegadeo', 'Ribadeo', 'Castropol', 'Ría del Eo', 'Mar Cantábrico', 'Límite de la Reserva'].every((n) => r.lugares.includes(n)), 'rótulos del mapa: ' + r.lugares.join(' · '));
    ok(r.cifras[0].startsWith(coma(RUTA.km)) && r.cifras[1].startsWith(String(RUTA.minutos)) && r.cifras[2].startsWith(String(RUTA.cotaMax)) && r.cifras[3].startsWith('100 %'), 'cifras: ' + r.cifras.join(' | '));
    ok(r.tramos.length === 4 && r.tramos[0].includes('El monte') && r.lectura.includes('El monte') && r.lectura.includes('km 0,0 a ' + coma(MAPA.tramos[0].hasta)), `tramos: ${r.tramos.join(' · ')}; lectura: «${r.lectura.slice(0, 80)}…»`);
    ok(r.sitios.length === H_.length && r.sitios.every((n, i) => n === H_[i].nombre), 'la lista de sitios, en su orden (texto, sin mover el mapa)');
    ok(/^A las 15:00 en Santalla: el sol está al (suroeste|sur)/.test(r.cielo), 'el cielo de ?fecha=2026-11-30&hora=15:00: ' + r.cielo.slice(0, 80));
    ok(/Instituto Geográfico Nacional \(CC BY 4\.0\)/.test(r.fuente) && /OpenStreetMap \(ODbL/.test(r.fuente) && /Catastro/.test(r.fuente) && /OSRM/.test(r.fuente), 'créditos a la vista: IGN (CC BY 4.0), OpenStreetMap (ODbL), OSRM y Catastro');
    ok(!r.boton, 'sin botón 3D (navegador automatizado y movimiento reducido)');
    ok(r.anchoDoc <= r.anchoVista && r.marco[0] > 150 && r.marco[1] > 300 && (w > 400 || r.marco[0] <= 360), `sin scroll horizontal (${r.anchoDoc} ≤ ${r.anchoVista}); el mapa mide ${Math.round(r.marco[0])} × ${Math.round(r.marco[1])} px (${/mapa-600/.test(r.imgSrc) ? 'imagen pequeña' : 'imagen grande'})`);
    const r2 = await page.evaluate(() => {
      const el = document.querySelector('[data-modulo="lugar"]'), lee = () => el.querySelector('[data-l="lectura"]').textContent;
      el.querySelectorAll('.lugar__tramo')[2].click(); const a = lee(), pr = el.querySelectorAll('.lugar__tramo')[2].getAttribute('aria-pressed'), d = el.querySelector('[data-l="tramoG"]').getTotalLength(), marcas = [...el.querySelectorAll('.lugar__marca.es-tramo')].length;
      el.querySelector('.lugar__marca[data-i="6"]').click(); const b = lee(), yo = el.querySelector('[data-l="yoG"]').getAttribute('cx');
      return { a, pr, d, marcas, b, yo };
    });
    ok(/La ría/.test(r2.a) && r2.pr === 'true' && r2.d > 100 && r2.marcas >= 3, `pulsar «La ría»: resalta su tramo en el mapa (${Math.round(r2.d)} px) y sus ${r2.marcas} sitios; «${r2.a.slice(0, 70)}…»`);
    ok(r2.b.includes(H_[6].nombre) && r2.b.includes('km ' + coma(H_[6].km_desde_casa)) && +r2.yo > 0, `pulsar un sitio del mapa: «${r2.b.slice(0, 80)}»`);
    if (w === 1280) {
      // las cotas leídas de los PNG de alturas que usa el 3D
      const co = await page.evaluate(async () => {
        const m = await (await fetch('../data/lugar-escena.json')).json();
        const dec = async (r) => {
          const b = await (await fetch('../img/lugar/' + r.archivo)).blob();
          const bmp = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
          const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
          const g = c.getContext('2d'); g.drawImage(bmp, 0, 0); const d = g.getImageData(0, 0, c.width, c.height).data;
          return window.Veredas.lugar.muestreador(Object.assign({}, r, { w: c.width, h: c.height, data: Float32Array.from({ length: c.width * c.height }, (_, i) => (d[i * 4] * 256 + d[i * 4 + 1]) / 10 - 100) }));
        };
        const v = await dec(m.rasters.corredor), c = await dec(m.rasters.casa), t = await dec(m.rasters.catedrales), l = await dec(m.rasters.lejos);
        let peor = 0; m.hitos.forEach((h) => { if (h.tipo !== 'casa') peor = Math.max(peor, Math.abs(v(h.x, h.z) - h.cota)); });
        return { casa: c(0, 0), casaC: v(0, 0), cam: c(m.casa.x, m.casa.z), playa: t(m.destino.x, m.destino.z), peor, borde: Math.abs(v(m.caja.x0 + 1, -15000) - l(m.caja.x0 + 1, -15000)), mar: v(-5000, -36000) };
      });
      ok(Math.abs(co.casa - CASA.cota) < 1.5 && Math.abs(co.casaC - CASA.cota) < 8, `la casa en los PNG: ${co.casa.toFixed(1)} m (4 m) y ${co.casaC.toFixed(1)} m (30 m); JSON ${CASA.cota} m`);
      ok(co.playa >= 0 && co.playa < 40 && co.mar === 0 && co.peor < 25 && co.borde < 80, `Las Catedrales en los PNG: ${co.playa.toFixed(1)} m; el mar a 0 m; peor hito ${co.peor.toFixed(1)} m de diferencia (cota suavizada de la ruta); escalón corredor/lejos en el borde: ${co.borde.toFixed(0)} m`);
      const rep = await page.evaluate(() => { window.__lugar.destruir(); const el = document.querySelector('[data-modulo="lugar"]'); return { resp: !!el.querySelector('.respaldo'), clase: el.classList.contains('lugar-mod'), modo: el.dataset.modo }; });
      ok(rep.resp && !rep.clase && rep.modo === undefined, 'destruir() repone el HTML de respaldo');
    }
    ok(errores.length === 0, 'sin errores en consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
    await ctxB.close();
  }
  // si fallan los datos, vuelve el respaldo de Web
  {
    const ctxF = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    await ctxF.route(/lugar-ruta\.json/, (q) => q.abort());
    const pf = await ctxF.newPage();
    await pf.goto(URLP);
    await pf.waitForFunction(() => !!document.querySelector('[data-modulo="lugar"] .respaldo'), null, { timeout: 8000 }).catch(() => {});
    const resp = await pf.evaluate(() => !!document.querySelector('[data-modulo="lugar"] .respaldo') && !document.querySelector('[data-modulo="lugar"]').classList.contains('lugar-mod'));
    ok(resp, 'sin datos (lugar-ruta.json cortado), vuelve el respaldo de Web');
    await ctxF.close();
  }

  /* ---------- 4. la escena 3D, SIN WebGL: Three.js real y un WebGLRenderer falso que no pinta ---------- */
  console.log('4. escena 3D con renderizador falso (no pinta)');
  const ENVOLTORIO = `import * as T from '/vendor/three-0.160.0.module.min.js?real';
export * from '/vendor/three-0.160.0.module.min.js?real';
export class WebGLRenderer {
  constructor(o) { this.domElement = o.canvas; this.shadowMap = { enabled: false, type: 0, autoUpdate: true, needsUpdate: false };
    this.capabilities = { getMaxAnisotropy: () => 8 }; this.info = { render: { triangles: 0, calls: 0 } }; this._pr = 1; window.__pintadas = 0; }
  setPixelRatio(v) { this._pr = v; } getPixelRatio() { return this._pr; } setSize() {} compile() {}
  render(esc, cam) {
    window.__pintadas++; let tri = 0, calls = 0;
    esc.updateMatrixWorld();
    esc.traverse((o) => { if ((o.isMesh || o.isPoints || o.isSprite) && o.visible && o.geometry) { calls++; const g = o.geometry; let n = g.index ? g.index.count : g.attributes.position.count;
      if (g.drawRange && Number.isFinite(g.drawRange.count)) n = Math.min(n, g.drawRange.count); tri += n / 3;
      for (const k of ['position', 'normal', 'uv']) { const pa = g.attributes[k] && g.attributes[k].array; if (pa && !window.__nan) { for (let i = 0; i < pa.length; i += 53) if (!Number.isFinite(pa[i])) { window.__nan = (o.name || o.type) + ' ' + k + ' ' + i; break; } } }
      if (g.index && !window.__nan) { const ia = g.index.array, np = g.attributes.position.count; for (let i = 0; i < ia.length; i += 31) if (!(ia[i] < np)) { window.__nan = (o.name || o.type) + ' índice fuera ' + i; break; } } } });
    this.info.render.triangles = tri; this.info.render.calls = calls;
    if (![cam.position.x, cam.position.y, cam.position.z, cam.quaternion.x, cam.quaternion.w].every(Number.isFinite)) throw new Error('cámara con NaN');
  }
  dispose() {} forceContextLoss() {}
}`;
  const fuerza3d = async (c) => { await c.route((u) => u.pathname.endsWith('/vendor/three-0.160.0.module.min.js') && !u.search.includes('real'), (q) => q.fulfill({ status: 200, contentType: 'text/javascript', body: ENVOLTORIO })); };
  const ctx3 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await fuerza3d(ctx3);
  const page = await ctx3.newPage();
  const errores = []; errDe(page, errores);
  await page.goto(URLP + '?lugar=3d&hora=13:30&fecha=2026-06-21');
  await page.locator('#lugar').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__pintadas > 0 && window.__lugar.estado().cargado, null, { timeout: 90000 });
  const irP = async (pp) => {
    await page.evaluate((pp) => { const pista = document.querySelector('.lugar__pista'), e = document.querySelector('.lugar__escenario'); const y0 = pista.getBoundingClientRect().top + scrollY; scrollTo(0, y0 + pp * (pista.offsetHeight - e.offsetHeight)); }, pp);
    await page.waitForFunction((pp) => { const t = window.__lugar.estado().t3; return t && Math.abs(t.pVis - pp) < 0.0002; }, pp, { timeout: 30000 });
    await page.waitForTimeout(120);
    return page.evaluate(() => ({ est: window.__lugar.estado(), t: window.__lugar.estado().t3, fase: document.querySelector('[data-l="fase"]').textContent, donde: document.querySelector('[data-l="donde"]').textContent, sub: document.querySelector('[data-l="dondeSub"]').textContent,
      rot: [...document.querySelectorAll('.lugar__rotulo.es-visible b')].map((b) => b.textContent), yo: [+document.querySelector('[data-l="yoM"]').getAttribute('cx'), +document.querySelector('[data-l="yoM"]').getAttribute('cy')], nan: window.__nan || null }));
  };
  const TR = ESC.tramos;
  const e0 = await irP(0);
  const g0 = await page.evaluate(() => ({ modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, listo: document.querySelector('.lugar__escenario').classList.contains('lugar--listo'), sticky: getComputedStyle(document.querySelector('.lugar__escenario')).position, pista: document.querySelector('.lugar__pista').offsetHeight / innerHeight, cielo: document.querySelector('[data-l="cielo3d"]').textContent }));
  ok(g0.modo === '3d' && g0.listo && g0.sticky === 'sticky' && g0.pista > 6, `modo 3D montado; el escenario se queda pegado en una pista de ${g0.pista.toFixed(1)} pantallas`);
  ok(!e0.nan, 'ninguna geometría ni índice con NaN o fuera de rango' + (e0.nan ? ': ' + e0.nan : ''));
  console.log('       triángulos', Math.round(e0.t.triangulos), '· llamadas', e0.t.llamadas, '· piezas de la casa', e0.t.piezasCasa, '· vecinos', e0.t.vecinos);
  ok(e0.t.triangulos > 150000 && e0.t.triangulos < 1300000 && e0.t.llamadas < 140, 'triángulos y llamadas de dibujo en un rango razonable');
  ok(e0.t.piezasCasa > 60 && e0.t.vecinos > 40, 'la casa lleva sus piezas (muros, tejado a cuatro aguas, huecos, terraza, chimeneas, balcón) y los vecinos de A Rúa del Catastro');
  ok(e0.fase === 'La casa' && /Veredas/.test(e0.donde) && e0.rot.includes('Veredas') && e0.t.hCam > 3 && e0.t.hCam < 15, `p = 0: «${e0.fase} · ${e0.donde}» (${e0.sub}); rótulos: ${e0.rot.join(' · ')}; cámara a ${e0.t.hCam.toFixed(1)} m del suelo`);
  // la cámara del principio: junto a la punta sureste, mirando al noroeste a lo largo de la casa (como su foto)
  const cas = await page.evaluate(() => { const t = window.__lugar._t3(), e = window.__lugar.estado().t3; return { se: t.casaMundo(-19, 0, 0), no: t.casaMundo(19, 0, 0), cam: e.cam }; });
  const dSE = Math.hypot(cas.cam[0] - cas.se[0], cas.cam[2] - cas.se[2]), dNO = Math.hypot(cas.cam[0] - cas.no[0], cas.cam[2] - cas.no[2]);
  ok(dSE < 25 && dNO > dSE + 25, `la cámara empieza a ${dSE.toFixed(0)} m de la punta sureste y a ${dNO.toFixed(0)} m de la noroeste (mira a lo largo de la casa, como su foto)`);
  ok(/^A las 13:30 en Santalla: el sol está al (sur|sureste|suroeste), a 6\d°/.test(g0.cielo) && e0.t.sombras >= 1 && e0.t.sombraMedia > 0.85, `21-jun 13:30: ${g0.cielo} Relieve al sol: ${(e0.t.sombraMedia * 100).toFixed(0)} %`);
  // lo alto: la Reserva y su límite, que se dibuja
  const a1 = await irP(TR.alto), a2 = await irP((TR.alto + TR.limite) / 2), a3 = await irP(TR.limite);
  ok(a1.fase === 'Desde lo alto' && /Reserva de la Biosfera/.test(a1.donde) && a1.t.hCam > 10000 && a1.t.limite < 0.25 && a2.t.limite > a1.t.limite && a3.t.limite > 0.99 && a3.t.limiteOpacidad > 0.8,
    `lo alto: «${a1.donde}» a ${Math.round(a1.t.hCam)} m del suelo; el límite dibujado ${(a1.t.limite * 100).toFixed(0)} % → ${(a2.t.limite * 100).toFixed(0)} % → ${(a3.t.limite * 100).toFixed(0)} %`);
  ok(['Vegadeo', 'Ribadeo', 'Mar Cantábrico', 'Límite de la Reserva'].every((n) => a3.rot.includes(n)) && a3.t.niebla < 1 / 100000, 'desde lo alto, rótulos: ' + a3.rot.join(' · ') + ` (bruma 1/${Math.round(1 / a3.t.niebla)} m)`);
  // la ruta, por km
  const pDe = (km) => TR.sigue + (TR.llega - TR.sigue) * km / ESC.kmFinal;
  let hMin = 1e9, hMaxV = 0, andadoAnt = -1, crece = true;
  for (const [km, fase, sitio, rot] of [[2.0, '1 · El monte', 'Saliendo de Santalla', 'Millarado'], [12.0, '1 · El monte', 'Salgueiras', 'A Garganta'], [25.0, '2 · Bajando al Eo', 'A Espía', 'A Veiga del Vilar'], [34.0, '3 · La ría', 'Puente sobre el Eo', 'Os Guildeiros'], [45.0, '4 · La costa', 'Os Malatos', 'A Rochela']]) {
    const q = await irP(pDe(km));
    hMin = Math.min(hMin, q.t.hCam); hMaxV = Math.max(hMaxV, q.t.hCam); if (q.t.andado <= andadoAnt) crece = false; andadoAnt = q.t.andado;
    const dMarca = Math.min(...ESC.cinta.filter((c) => Math.abs(c[2] - q.t.km) < 0.03).map((c) => Math.hypot(c[0] - q.t.marca[0], c[1] - q.t.marca[2])));
    ok(q.fase === fase && q.donde === sitio && (!rot || q.rot.includes(rot)) && dMarca < 25 && Math.abs(parseFloat(q.sub.slice(3).replace(',', '.')) - km) < 0.15 && q.yo[0] > 0,
      `km ${coma(km)}: «${q.fase} · ${q.donde}» · ${q.sub} · rótulos: ${q.rot.join(' · ') || '(ninguno)'} · cámara a ${q.t.hCam.toFixed(0)} m del suelo`);
  }
  const fin = await irP(1);
  ok(fin.donde === 'Playa de las Catedrales' && fin.rot.includes('Playa de las Catedrales') && fin.sub.includes(coma(RUTA.km) + ' km') && fin.sub.includes(RUTA.minutos + ' min') && fin.t.hCam > 50 && fin.t.hCam < 200,
    `p = 1: «${fin.fase} · ${fin.donde}» · ${fin.sub}; cámara a ${fin.t.hCam.toFixed(0)} m; ${fin.t.bloques} bloques de ortofoto cargados por el camino`);
  ok(crece && hMin > 150 && hMaxV < 900 && fin.t.bloques >= 8, `lo andado crece con el km; siguiendo la carretera la cámara va entre ${hMin.toFixed(0)} y ${hMaxV.toFixed(0)} m sobre el suelo`);
  // la cámara nunca bajo el relieve (muestreando todo el vuelo con las alturas del navegador)
  const bajo = await page.evaluate(async () => {
    const m = await (await fetch('../data/lugar-escena.json')).json(), t = window.__lugar._t3(), c = window.Veredas.lugar.camino(m.vuelo); let peor = 1e9, pPeor = 0;
    for (let p = 0; p <= 1; p += 0.0005) { const r = c(p), h = r.pos[1] - t.altura(r.pos[0], r.pos[2]); if (h < peor) { peor = h; pPeor = p; } }
    return { peor, pPeor };
  });
  ok(bajo.peor > 3, `la cámara nunca baja de ${bajo.peor.toFixed(1)} m sobre el relieve (lo más bajo en p = ${bajo.pPeor.toFixed(3)}, junto a la casa)`);
  // la luz: al atardecer de diciembre y de noche
  const luz = async (iso) => page.evaluate(async (iso) => {
    const t = window.__lugar._t3(), antes = window.__lugar.estado().t3.sombras; t.luces(new Date(iso));
    await new Promise((z) => { const f = () => (window.__lugar.estado().t3.sombras > antes ? z() : setTimeout(f, 50)); f(); });
    const e = window.__lugar.estado().t3; return { media: e.sombraMedia, sol: e.sol, noche: e.noche };
  }, iso);
  const tarde = await luz('2026-12-21T16:00:00Z'), nocheL = await luz('2026-12-21T23:00:00Z');
  ok(tarde.media < 0.75 && tarde.media > 0.02 && tarde.sol.altura > 1 && tarde.sol.altura < 10, `21-dic 17:00: sol a ${tarde.sol.altura.toFixed(1)}° al ${tarde.sol.azimut.toFixed(0)}°; el relieve deja al sol el ${(tarde.media * 100).toFixed(0)} % del corredor (el 21-jun a mediodía, ${(e0.t.sombraMedia * 100).toFixed(0)} %)`);
  ok(nocheL.noche === 1 && nocheL.sol.altura < -40, `21-dic 00:00: noche (${nocheL.noche}); la sombra pasa a ser la de la luna (${(nocheL.media * 100).toFixed(0)} % alumbrado)`);
  // saltar con el teclado, fuera de pantalla no pinta, mapa, destruir
  await irP(0.3);
  const salto = await page.evaluate(() => { const b = document.querySelector('[data-l="saltar"]'); b.focus(); const enfocable = document.activeElement === b; b.click(); const r = document.querySelector('.lugar__pista').getBoundingClientRect(); return { enfocable, abajo: r.bottom, vh: innerHeight, foco: document.activeElement.className }; });
  ok(salto.enfocable && salto.abajo < salto.vh * 0.3 && /lugar__fuente/.test(salto.foco), `«Saltar el vuelo» (con teclado) deja el final de la pista a ${Math.round(salto.abajo)} px de arriba y lleva el foco a lo que sigue`);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(500);
  const fuera = await page.evaluate(() => { const a = window.__pintadas; return new Promise((z) => setTimeout(() => z(window.__pintadas - a), 700)); });
  ok(fuera === 0, `fuera de pantalla no pinta (${fuera} fotogramas en 0,7 s)`);
  await page.evaluate(() => document.querySelector('[data-l="aplano"]').click());
  const pl = await page.evaluate(() => ({ modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, boton: !document.querySelector('[data-l="a3d"]').hidden, marcas: document.querySelectorAll('.lugar__mapa .lugar__marca').length }));
  ok(pl.modo === 'plano' && pl.boton && pl.marcas === H_.length, '«Ver el mapa» vuelve al plan B y ofrece volver al 3D');
  const rep = await page.evaluate(() => { window.__lugar.destruir(); return !!document.querySelector('[data-modulo="lugar"] .respaldo') && !document.querySelector('canvas.lugar__lienzo'); });
  ok(rep, 'destruir() con el 3D montado repone el respaldo y quita el lienzo');
  ok(errores.length === 0, 'sin errores en consola' + (errores.length ? ': ' + errores.join(' | ') : ''));
  await ctx3.close();

  // ?ligera en escritorio: relieve a 60 m y ortofotos pequeñas
  {
    const cL = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
    await fuerza3d(cL);
    const pedidas = []; const pL = await cL.newPage(); pL.on('request', (q) => { if (/img\/lugar\//.test(q.url())) pedidas.push(q.url().split('/').pop().split('?')[0]); });
    const eL = []; errDe(pL, eL);
    await pL.goto(URLP + '?lugar=3d&ligera');
    await pL.locator('#lugar').scrollIntoViewIfNeeded();
    await pL.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__lugar.estado().cargado, null, { timeout: 90000 });
    const tl = await pL.evaluate(() => window.__lugar.estado().t3);
    ok(!tl.hiDef && pedidas.includes('alturas-corredor60.png') && !pedidas.includes('alturas-corredor.png') && !pedidas.some((a) => /-2048\.webp|orto-b\d+-1024|orto-base\.webp|orto-lejos\.webp/.test(a)) && tl.triangulos < e0.t.triangulos * 0.6 && eL.length === 0,
      `?ligera: relieve a 60 m, ortofotos pequeñas, ${Math.round(tl.triangulos)} triángulos (escritorio: ${Math.round(e0.t.triangulos)})`);
    await cL.close();
  }

  // el móvil: plan B con botón y sin Three.js; al pulsar, monta el 3D ligero
  const ctxM = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, reducedMotion: 'no-preference' });
  await fuerza3d(ctxM);
  let pidioThree = false; const pedidas = [];
  const pm = await ctxM.newPage();
  pm.on('request', (q) => { if (/three-0\.160/.test(q.url())) pidioThree = true; if (/img\/lugar\/(?!mapa)/.test(q.url())) pedidas.push(q.url().split('/').pop().split('?')[0]); });
  const erroresM = []; errDe(pm, erroresM);
  await pm.goto(URLP + '?lugar=3d');
  await pm.locator('#lugar').scrollIntoViewIfNeeded();
  await pm.waitForFunction(() => window.__lugar && document.querySelector('[data-modulo="lugar"]').dataset.montado === '1' && document.querySelectorAll('.lugar__mapa .lugar__marca').length > 5);
  await pm.waitForTimeout(300);
  const m0 = await pm.evaluate(() => ({ modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, boton: !document.querySelector('[data-l="a3d"]').hidden, texto: document.querySelector('[data-l="a3d"]').textContent, t3: !!window.__lugar.estado().t3, ancho: document.documentElement.scrollWidth }));
  ok(m0.modo === 'plano' && m0.boton && /descarga unos [\d,]+ MB/.test(m0.texto) && !m0.t3 && !pidioThree && pedidas.length === 0 && m0.ancho <= 390, `móvil: plan B con el botón «${m0.texto}», sin pedir Three.js ni imágenes del 3D, sin scroll horizontal`);
  await pm.evaluate(() => document.querySelector('[data-l="a3d"]').click());
  await pm.waitForFunction(() => window.__lugar.estado().t3 && window.__pintadas > 0 && window.__lugar.estado().cargado, null, { timeout: 90000 });
  const m1 = await pm.evaluate(() => ({ modo: document.querySelector('[data-modulo="lugar"]').dataset.modo, est: window.__lugar.estado(), ancho: document.documentElement.scrollWidth, nan: window.__nan || null,
    hud: document.querySelector('.lugar__hud').getBoundingClientRect().right, mini: document.querySelector('.lugar__mini').getBoundingClientRect().left }));
  ok(m1.modo === '3d' && m1.ancho <= 390 && !m1.nan && m1.est.t3.triangulos < e0.t.triangulos * 0.6 && !m1.est.t3.hiDef, `al pulsar monta el 3D ligero (${Math.round(m1.est.t3.triangulos)} triángulos), sin scroll horizontal`);
  ok(m1.hud <= m1.mini + 2, `el texto del vuelo y el mapa pequeño no se pisan (${Math.round(m1.hud)} ≤ ${Math.round(m1.mini)})`);
  ok(pedidas.includes('alturas-corredor60.png') && !pedidas.includes('alturas-corredor.png') && !pedidas.some((a) => /orto-b\d+-1024\.webp|-2048\.webp/.test(a)), 'el móvil pide el relieve a 60 m y las ortofotos pequeñas: ' + [...new Set(pedidas)].length + ' ficheros');
  ok(erroresM.length === 0, 'móvil sin errores' + (erroresM.length ? ': ' + erroresM.join(' | ') : ''));
  await ctxM.close();

  /* ---------- 5. Three.js de verdad contra un contexto WebGL DE PEGA (sin GPU, no pinta) ---------- */
  console.log('5. Three.js real contra un contexto WebGL de pega (sin GPU, no pinta)');
  const ENVOLTORIO2 = `import * as T from '/vendor/three-0.160.0.module.min.js?real';
export * from '/vendor/three-0.160.0.module.min.js?real';
function pega(canvas) {
  if (typeof window.WebGL2RenderingContext === 'undefined') window.WebGL2RenderingContext = class WebGL2RenderingContext {};
  const C = window.WebGL2RenderingContext.prototype;
  window.__fuentes = []; window.__gl = { dibujos: 0, programas: 0, texturas: 0 };
  const num = { 34930: 16, 35660: 16, 35661: 32, 3379: 8192, 34076: 8192, 34921: 16, 36347: 4096, 36348: 30, 36349: 1024, 36183: 4, 34024: 8192, 32883: 2048, 35071: 2048, 34852: 8, 36063: 8 };
  const f = {
    getContextAttributes: () => ({ alpha: false, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false }),
    getParameter: (p) => p === 7938 ? 'WebGL 2.0 (de pega)' : p === 35724 ? 'WebGL GLSL ES 3.00 (de pega)' : (p === 3088 || p === 2978) ? new Int32Array([0, 0, 300, 150]) : p === 3386 ? new Int32Array([8192, 8192]) : (num[p] || 0),
    getExtension: () => null, getSupportedExtensions: () => [], getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    createShader: (t) => ({ tipo: t }), shaderSource: (sh, src) => { sh.src = src; window.__fuentes.push({ tipo: sh.tipo === 35633 ? 'vert' : 'frag', src }); },
    createProgram: () => { window.__gl.programas++; return {}; }, createTexture: () => { window.__gl.texturas++; return {}; },
    getShaderParameter: () => true, getProgramParameter: (pr, p) => (p === 35714 || p === 35715 ? true : 0), getShaderInfoLog: () => '', getProgramInfoLog: () => '',
    getUniformLocation: () => null, getAttribLocation: () => -1, getActiveUniform: () => null, getActiveAttrib: () => null,
    checkFramebufferStatus: () => 36053, getError: () => 0, isContextLost: () => false,
    drawArrays: () => { window.__gl.dibujos++; }, drawElements: () => { window.__gl.dibujos++; }, drawArraysInstanced: () => { window.__gl.dibujos++; }, drawElementsInstanced: () => { window.__gl.dibujos++; },
  };
  const propios = { constructor: { name: 'WebGL2RenderingContext' }, canvas, drawingBufferWidth: 300, drawingBufferHeight: 150, drawingBufferColorSpace: 'srgb', unpackColorSpace: 'srgb' };
  return new Proxy(propios, {
    get(t, k) { if (Object.hasOwn(t, k)) return t[k]; if (Object.hasOwn(f, k)) return f[k]; if (typeof k === 'string' && typeof C[k] === 'number') return C[k];
      if (typeof k !== 'string') return undefined; return /^create/.test(k) ? () => ({}) : () => undefined; },
    set(t, k, v) { t[k] = v; return true; },
  });
}
export class WebGLRenderer extends T.WebGLRenderer {
  constructor(o) { super(Object.assign({}, o, { context: pega(o.canvas) })); window.__pintadas = 0; const r = this.render.bind(this); this.render = (e, c) => { window.__pintadas++; return r(e, c); }; }
  forceContextLoss() {}
}`;
  const ctx5 = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'no-preference' });
  await ctx5.route((u) => u.pathname.endsWith('/vendor/three-0.160.0.module.min.js') && !u.search.includes('real'), (q) => q.fulfill({ status: 200, contentType: 'text/javascript', body: ENVOLTORIO2 }));
  const p5 = await ctx5.newPage();
  const err5 = []; errDe(p5, err5);
  const avisos5 = []; p5.on('console', (m) => { if (/THREE\./.test(m.text())) avisos5.push(m.text().slice(0, 300)); });
  await p5.goto(URLP + '?lugar=3d&hora=11:00&fecha=2026-11-30');
  await p5.locator('#lugar').scrollIntoViewIfNeeded();
  await p5.waitForFunction(() => window.__lugar && window.__lugar.estado().t3 && window.__pintadas > 2 && window.__lugar.estado().cargado, null, { timeout: 90000 });
  await p5.evaluate(() => { const pista = document.querySelector('.lugar__pista'), e = document.querySelector('.lugar__escenario'); scrollTo(0, pista.getBoundingClientRect().top + scrollY + 0.6 * (pista.offsetHeight - e.offsetHeight)); });
  await p5.waitForFunction(() => Math.abs(window.__lugar.estado().t3.pVis - 0.6) < 0.002, null, { timeout: 30000 });
  const g5 = await p5.evaluate(() => ({ gl: window.__gl, fuentes: window.__fuentes, tri: window.__lugar.estado().t3.triangulos }));
  const dirSh = path.join(RAIZ, 'ref/raw/lugar-cache/shaders'); fs.rmSync(dirSh, { recursive: true, force: true }); fs.mkdirSync(dirSh, { recursive: true });
  const unicos = [...new Map(g5.fuentes.map((x) => [x.tipo + x.src, x])).values()];
  unicos.forEach((x, i) => fs.writeFileSync(path.join(dirSh, String(i).padStart(2, '0') + '-' + ((/#define SHADER_NAME (\w+)/.exec(x.src) || [])[1] || 'x') + '.' + x.tipo), x.src));
  ok(g5.gl.programas >= 5 && g5.gl.dibujos > 40 && unicos.length >= 8, `el WebGLRenderer de verdad recorre la escena sin errores: ${g5.gl.programas} programas, ${unicos.length} shaders distintos, ${g5.gl.dibujos} llamadas de dibujo (a la nada), ${Math.round(g5.tri)} triángulos a mitad de camino`);
  const lint = (src) => {
    const sinCom = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    const c = (a, b) => sinCom.split(a).length - sinCom.split(b).length, mal = [];
    if (c('{', '}')) mal.push('llaves'); if (c('(', ')')) mal.push('paréntesis'); if (c('[', ']')) mal.push('corchetes');
    if (/#include/.test(sinCom)) mal.push('#include sin resolver');
    if (!/^#version 300 es/.test(src)) mal.push('sin #version 300 es');
    const ifs = (sinCom.match(/^\s*#\s*if(def|ndef)?\b/gm) || []).length, endifs = (sinCom.match(/^\s*#\s*endif\b/gm) || []).length; if (ifs !== endifs) mal.push('#if/#endif');
    return mal;
  };
  const malos = unicos.map((x) => lint(x.src)).filter((m) => m.length);
  const mios = unicos.filter((x) => /sRelieve/.test(x.src));
  const fragSuelo = mios.find((x) => x.tipo === 'frag' && /mapCerca/.test(x.src) && /#define USE_MAP/.test(x.src));
  const dosLuces = fragSuelo && fragSuelo.src.split('directLight.color *= factorRelieve;').length - 1;
  ok(malos.length === 0 && mios.length >= 3 && !!fragSuelo && dosLuces === 2, `texto final de los shaders: ${mios.length} de fragmentos llevan la sombra del relieve (en las ${dosLuces} luces direccionales: sol y luna); el del suelo funde la ortofoto de detalle; cabecera #version 300 es, sin #include, llaves, paréntesis y #if cuadran` + (malos.length ? ' · MAL: ' + JSON.stringify(malos) : ''));
  ok(avisos5.length === 0 && err5.length === 0, 'Three.js no avisa de nada (texturas, materiales, uniformes)' + (avisos5.length + err5.length ? ': ' + avisos5.concat(err5).slice(0, 4).join(' | ') : ''));
  await p5.evaluate(() => window.__lugar.destruir());
  await ctx5.close();
} finally {
  await browser.close();
  srv.close();
}
console.log(`\n${bien} bien, ${fallos} mal`);
process.exit(fallos ? 1 : 0);
