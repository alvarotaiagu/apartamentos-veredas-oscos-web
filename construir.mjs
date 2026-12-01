/* Apartamentos Rurales Veredas · genera las páginas a partir de sus fuentes *.src.html (utillaje de ../mirador-del-oso-web).
   1. <!--parte:partes/archivo--> → el contenido de ese archivo (si falta, un comentario y la web sigue).
   2. Una sola fuente de datos del negocio: data/veredas.json (de ref/DATOS-VEREDAS.md).
   3. Del monte al mar: data/lugar-casa.json y data/lugar-ruta.json (Lugar 3D). Mientras no existan, «por confirmar».
      Las mismas cifras en toda la web (los km y minutos a Las Catedrales salen de ahí).
   4. «¿Monte o mar?» y «Cómo llegar»: data/plan.json (OSRM desde la casa de Lugar; scripts/plan-rutas.mjs).
   5. <img data-foto="nombre" ...> → <picture> WebP + JPG en los anchos de img/fotos/fotos.json. Cada <img> lleva su ancho
      real en --nat y el CSS no la deja pasar de ahí: NINGUNA foto se ve por encima de su tamaño (salvo la portada).
   6. Los <link>/<script> propios que no existen se quitan con un aviso, SALVO los de Lugar 3D (css/lugar.css,
      js/lugar.js): se dejan siempre.
   7. Ejecuta versionar.mjs (?v=<huella> en CSS y JS).
   Se edita SIEMPRE el *.src.html (o la parte); el .html generado se sobrescribe. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const RAIZ = path.dirname(fileURLToPath(import.meta.url));
const existe = (f) => fs.existsSync(path.join(RAIZ, f));
const leer = (f) => fs.readFileSync(path.join(RAIZ, f), 'utf8');
const leerJson = (f) => JSON.parse(leer(f));
const leerSi = (f) => { try { return existe(f) ? leerJson(f) : null; } catch (e) { console.warn('  (' + f + ' no se lee: ' + e.message + ')'); return null; } };
const D = leerJson('data/veredas.json');
const FOTOS = new Map(leerJson('img/fotos/fotos.json').map((f) => [f.nombre, f]));
const CAPAS = leerJson('img/portada/portada.json');
const PORTADA = leerJson('data/portada.json');
const NOCHE = leerJson('data/noche.json');
const PLAN = leerSi('data/plan.json');
const CASA = leerSi('data/lugar-casa.json');
const RUTA = leerSi('data/lugar-ruta.json');
if (!CASA || !RUTA) console.warn('  (aún no están todos los datos de Lugar 3D: sus cifras salen «por confirmar»)');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const num = (n) => String(n).replace('.', ',');
const ico = (n, t = 24) => `<svg class="ico" width="${t}" height="${t}" aria-hidden="true"><use href="#i-${n}" width="${t}" height="${t}"/></svg>`;
export const kmTxt = (v) => (v < 10 ? num((Math.round(v * 10) / 10).toFixed(1)).replace(/,0$/, '') : String(Math.round(v)));
export const tiempoTxt = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}` : `${m} min`);
const PC = '<span class="pc">por confirmar</span>';
const C = D.contacto;
const A = Object.fromEntries(D.apartamentos.map((a) => [a.id, a]));
const TEL = `<a class="cifra" href="tel:${C.reservas.tel}">${C.reservas.texto}</a>`;
const LLAVES = `<a class="cifra" href="tel:${C.llaves.tel}">${C.llaves.texto}</a>`;
const CORREO = `<a href="mailto:${C.correo}">${C.correo}</a>`;
const WA = (txt) => `https://wa.me/${C.reservas.wa}${txt ? '?text=' + encodeURIComponent(txt) : ''}`;
const maps = (q) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);

/* ---------- las cifras de Lugar: la casa y la ruta a Las Catedrales ---------- */
const CAT = (() => {
  if (RUTA && RUTA.km && RUTA.minutos) return { km: RUTA.km, min: RUTA.minutos, de: 'lugar' };
  // sin la ruta de Lugar, la de «¿Monte o mar?» (OSRM desde la misma casa): una sola cifra en toda la web
  const s = PLAN && PLAN.sitios.find((x) => x.id === 'catedrales' && x.coche);
  return s ? { km: s.coche.km, min: s.coche.minutos, de: 'plan' } : null;
})();

/* ---------- fotos ---------- */
function picture(atrs) {
  const nombre = /data-foto="([^"]+)"/.exec(atrs)[1];
  const f = FOTOS.get(nombre);
  if (!f) throw new Error('Foto desconocida: ' + nombre);
  const set = (ext) => f.anchos.map((w) => `img/fotos/${nombre}-${w}.${ext} ${w}w`).join(', ');
  const sizes = (/\bsizes="([^"]+)"/.exec(atrs) || [, `${f.ancho}px`])[1];
  let resto = atrs.replace(/\s*data-foto="[^"]+"/, '').replace(/\s*\bsizes="[^"]+"/, '');
  if (!/\balt=/.test(resto)) resto += ` alt="${esc(f.alt)}"`;
  if (!/\bloading=/.test(resto)) resto += ' loading="lazy"';
  if (!/\bdecoding=/.test(resto)) resto += ' decoding="async"';
  const estilo = `--nat:${f.ancho}px;--ar:${(f.ancho / f.alto).toFixed(4)}`;
  resto = /\bstyle="/.test(resto) ? resto.replace(/\bstyle="/, `style="${estilo};`) : resto + ` style="${estilo}"`;
  return `<picture data-foto="${nombre}"><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="img/fotos/${nombre}-${f.anchos[0]}.jpg" srcset="${set('jpg')}" sizes="${sizes}" width="${f.ancho}" height="${f.alto}"${resto}></picture>`;
}
const fotosDe = (id) => [...FOTOS.values()].filter((f) => f.apto === id && f.estancia !== 'placa');

/* ---------- 1. la portada: el monte y la casa (capa de delante, el LCP) ----------
   Tres tramos de pantalla, con las MISMAS condiciones en el <picture>, en la precarga y en el CSS:
   - MOVIL (vertical, 62:100 o más estrecho): el recorte «alto» (x de 80 a 2000, la altura entera), a 105vw.
   - TABLETA (vertical, hasta 9:10): la capa entera a 140vw.  - APAISADO: la capa entera a 102vw.
   El escáner de precarga no entiende svh ni min-resolution: solo vw (lección de Mirador del Oso). */
const MOVIL = '(max-aspect-ratio: 62/100)', NO_MOVIL = '(min-aspect-ratio: 621/1000)';
const SIZES_MONTE = '(max-aspect-ratio: 9/10) 140vw, 102vw';
const setP = (n, ext) => CAPAS.capas[n].anchos.map((w) => `img/portada/${n}-${w}.${ext} ${w}w`).join(', ');
function portadaMonte() {
  return `<picture class="portada__monte">` +
    `<source type="image/avif" media="${MOVIL}" srcset="${setP('alto', 'avif')}" sizes="105vw">` +
    `<source type="image/webp" media="${MOVIL}" srcset="${setP('alto', 'webp')}" sizes="105vw">` +
    `<source type="image/jpeg" media="${MOVIL}" srcset="${setP('alto', 'jpg')}" sizes="105vw">` +
    `<source type="image/avif" srcset="${setP('monte', 'avif')}" sizes="${SIZES_MONTE}">` +
    `<source type="image/webp" srcset="${setP('monte', 'webp')}" sizes="${SIZES_MONTE}">` +
    `<img src="img/portada/monte-1440.jpg" srcset="${setP('monte', 'jpg')}" sizes="${SIZES_MONTE}" width="2560" height="1920" fetchpriority="high" decoding="async" elementtiming="portada" draggable="false" alt="La casa de Veredas desde arriba, junto a la barandilla del camino: una casa larga de piedra con tejado de pizarra en escama, y detrás el monte de bosque, de pinos en la cresta y robles con el ocre del otoño">` +
    `</picture>`;
}
const precargaPortada = () =>
  `<link rel="preload" as="image" type="image/avif" fetchpriority="high" media="${MOVIL}" imagesrcset="${setP('alto', 'avif')}" imagesizes="105vw">
<link rel="preload" as="image" type="image/avif" fetchpriority="high" media="${NO_MOVIL}" imagesrcset="${setP('monte', 'avif')}" imagesizes="${SIZES_MONTE}">`;

/* ---------- 2. la casa ---------- */
function casa() {
  return `      <div class="env casa__in">
        <div class="casa__texto">
          <h2 class="sec-tit" id="t-casa">La casa de Veredas</h2>
          <p class="casa__frase">Fue parte de la <b>Casona de los Pruida</b>, uno de los señoríos de la comarca: aquí vivían y trabajaban sus campesinos y sirvientes. Hace más de cincuenta años la compraron Veredas y su mujer, un matrimonio querido en Santa Eulalia de Oscos. Veredas es el apodo de él, y el nombre se quedó en la casa.</p>
          <p>Tres generaciones después, parte de ella son dos apartamentos: piedra, pizarra y madera, abiertos todo el año. Delante, el monte de la <b>Reserva de la Biosfera Río Eo, Oscos y Terras de Burón</b>.</p>
          <dl class="cifras casa__cifras">
            <div><dt>Apartamentos</dt><dd class="cifra">2</dd></div>
            <div><dt>Plazas</dt><dd class="cifra">${D.plazas}</dd></div>
            <div><dt>Años en la familia</dt><dd><span class="cifra">+50</span></dd></div>
          </dl>
        </div>
        <figure class="casa__foto"><img data-foto="casa-recepcion" sizes="(max-width: 760px) 92vw, 520px"><figcaption>La recepción, con el letrero tallado de la casa.</figcaption></figure>
        <ul class="casa__notas">
          <li><b>Santalla, Capital del Turismo Rural 2024</b>, por votación popular en EscapadaRural.</li>
          <li><b>Los Oscos, Pueblo Ejemplar de Asturias 2016.</b> Aquel día la familia montó un photocall en el pueblo, y los reyes posaron en él: nuestro «selfie real».</li>
        </ul>
      </div>`;
}

/* ---------- 3. los dos apartamentos: cada uno con su carácter ---------- */
const ESTANCIAS = {
  alpendre: [['salon', 'Salón y cocina'], ['dormitorios', 'Dormitorios'], ['bano', 'Baño']],
  madriguera: [['vistas', 'El ventanal'], ['salon', 'Salón y cocina'], ['dormitorio', 'Dormitorio']],
};
function galeria(a) {
  const fs_ = fotosDe(a.id);
  const grupos = ESTANCIAS[a.id].map(([e, t]) => [e, t, fs_.filter((f) => f.estancia === e)]).filter(([, , l]) => l.length);
  const indice = grupos.map(([e, t, l]) => `<button type="button" class="galeria__ir" data-ir="${a.id}-${e}" aria-current="false">${t}<span class="cifra">${l.length}</span></button>`).join('');
  const fotos = grupos.map(([e, , l]) => l.map((f, i) => `<li class="galeria__foto"${i === 0 ? ` id="g-${a.id}-${e}"` : ''} data-estancia="${a.id}-${e}"><button type="button" data-visor="${f.nombre}" data-apto="${a.id}"><img data-foto="${f.nombre}" sizes="${Math.round(300 * f.ancho / f.alto)}px"><span class="vh">Ver más grande: ${esc(f.alt)}</span></button></li>`).join('')).join('');
  return `<div class="galeria">
              <div class="galeria__indice" role="group" aria-label="Fotos de ${esc(a.nombre)} por estancias">${indice}</div>
              <ol class="galeria__tira" aria-label="Fotos de ${esc(a.nombre)}">${fotos}</ol>
            </div>`;
}
function apartamento(a) {
  const lead = FOTOS.get(a.foto);
  const cifras = `<dl class="cifras apto__cifras">
              <div><dt>Personas</dt><dd><span class="cifra">${a.personas}</span><small>como mucho</small></dd></div>
              <div><dt>Superficie</dt><dd><span class="cifra">${a.m2}</span><small>m²</small></dd></div>
              <div><dt>Dormitorios</dt><dd><span class="cifra">${a.dormitorios}</span><small>${a.dormitorios === 1 ? 'con cama doble' : 'con cama doble cada uno'}</small></dd></div>
              <div><dt>Baño</dt><dd><span class="cifra">${a.banos}</span><small>privado</small></dd></div>
            </dl>`;
  const propio = `<ul class="apto__propio">${a.propio.map((p) => `<li>${ico(p.icono, 30)}<div><b>${esc(p.titulo)}</b><span>${esc(p.texto)}</span></div></li>`).join('')}</ul>`;
  return `        <article class="apto apto--${a.id}" id="${a.id}" data-apto="${a.id}" aria-labelledby="t-${a.id}">
          <div class="env apto__in">
            <header class="apto__cab">
              <figure class="apto__placa"><img data-foto="${a.placa}" sizes="(max-width: 760px) 70vw, 340px"></figure>
              <div class="apto__nombre">
                <h3 id="t-${a.id}">${esc(a.nombre)}</h3>
                <p class="apto__significa">${esc(a.significa)}.</p>
              </div>
            </header>
            <figure class="apto__foto"><button type="button" data-visor="${a.foto}" data-apto="${a.id}"><img data-foto="${a.foto}" sizes="(max-width: 760px) 92vw, ${Math.min(lead.ancho, 860)}px"><span class="vh">Ver las fotos de ${esc(a.nombre)}</span></button></figure>
            <div class="apto__texto">
              <p class="apto__caracter">${esc(a.caracter)}</p>
              ${cifras}
              <p class="apto__camas">${esc(a.camas)}.</p>
              ${propio}
              <p class="apto__acc"><a class="btn btn--marca" href="#reservar" data-reservar="${a.id}">Ver fechas<span class="vh"> de ${esc(a.nombre)}</span></a><span class="apto__precio">Ejemplo: <span class="cifra">${a.precio}</span> € la noche</span></p>
            </div>
            ${galeria(a)}
          </div>
        </article>`;
}
function apartamentos() {
  const al = A.alpendre, ma = A.madriguera;
  return `      <div class="env aptos__cab">
        <h2 class="sec-tit" id="t-aptos">El Alpendre y La Madriguera</h2>
        <p class="sec-sub">Los dos con cocina, baño, calefacción, wifi y terraza. Cada uno con una placa de madera tallada en la puerta y su manera de estar.</p>
      </div>
${apartamento(al)}
${apartamento(ma)}
      <div class="env cual">
        <h3 class="sub-tit" id="t-cual">¿Cuál es el vuestro?</h3>
        <dl class="cual__lista" aria-labelledby="t-cual">
          <div><dt>Una pareja</dt><dd><a href="#madriguera">La Madriguera</a>: un dormitorio, el balcón a las montañas y el ventanal en esquina para desayunar mirando al monte.</dd></div>
          <div><dt>Una familia</dt><dd><a href="#alpendre">El Alpendre</a>: dos dormitorios con cama doble y el sofá cama del salón, hasta <span class="cifra">5</span>. Patio y barbacoa para las tardes; cuna a petición.</dd></div>
          <div><dt>Amigos</dt><dd>De <span class="cifra">4</span> a <span class="cifra">5</span>, <a href="#alpendre">El Alpendre</a>. Si sois <span class="cifra">3</span>, <a href="#madriguera">La Madriguera</a> (cama doble y sofá cama).</dd></div>
          <div><dt>De 6 a 8</dt><dd>Los dos: <span class="cifra">${D.plazas}</span> plazas en la misma casa.</dd></div>
        </dl>
      </div>
      <div class="env vistazo">
        <h3 class="sub-tit">Los dos, de un vistazo</h3>
        <div class="tabla-caja" role="group" aria-label="Tabla comparativa de los dos apartamentos">
          <table class="tabla">
            <caption class="vh">El Alpendre y La Madriguera comparados</caption>
            <thead><tr><th scope="col"></th><th scope="col">El Alpendre</th><th scope="col">La Madriguera</th></tr></thead>
            <tbody>
              <tr><th scope="row">Personas</th><td class="cifra">hasta ${al.personas}</td><td class="cifra">hasta ${ma.personas}</td></tr>
              <tr><th scope="row">Superficie</th><td class="cifra">${al.m2} m²</td><td class="cifra">${ma.m2} m²</td></tr>
              <tr><th scope="row">Dormitorios</th><td class="cifra">${al.dormitorios}</td><td class="cifra">${ma.dormitorios}</td></tr>
              <tr><th scope="row">Camas</th><td>2 dobles y sofá cama</td><td>1 doble y sofá cama</td></tr>
              <tr><th scope="row">Fuera</th><td>Patio, terraza y barbacoa</td><td>Balcón, terraza y barbacoa</td></tr>
              <tr><th scope="row">Lavadora</th><td>No</td><td>Sí, con plancha y tendedero</td></tr>
            </tbody>
          </table>
        </div>
      </div>`;
}

/* ---------- 4. lo que tienen y las condiciones ---------- */
function equipamiento() {
  const K = D.condiciones;
  const items = D.en_los_dos.map((s) => `<li class="equipo__item equipo__item--${s.id}">${ico(s.icono, 34)}<b>${esc(s.nombre)}</b><span>${esc(s.detalle)}</span></li>`).join('');
  return `    <div class="env">
      <h2 class="sec-tit" id="t-equipo">Lo que tienen</h2>
      <ul class="equipo">${items}</ul>
      <section class="condiciones" aria-labelledby="t-cond">
        <h3 class="sub-tit" id="t-cond">Las condiciones, claras</h3>
        <div class="condiciones__horas">
          <div class="hora">${ico('entrada', 28)}<p><span>Entrada</span><b class="cifra">${K.entrada} a ${K.entrada_hasta}</b><small>Avisa al menos ${K.aviso_min} minutos antes de llegar.</small></p></div>
          <div class="hora">${ico('salida', 28)}<p><span>Salida</span><b class="cifra">${K.salida_desde} a ${K.salida}</b><small>Las llaves, en mano.</small></p></div>
          <div class="hora hora--llaves">${ico('llave', 28)}<p><span>Entrega y recogida de llaves</span><b>${LLAVES}</b><small>Un teléfono aparte del de reservas.</small></p></div>
        </div>
        <ul class="normas">
          <li>${ico('documento', 26)}<div><b>Documento con foto</b><span>Al llegar, el de cada persona adulta.</span></div></li>
          <li>${ico('personas', 26)}<div><b>Niños, sí; menores solos, no</b><span>No se alquila a menores de 18 años.</span></div></li>
          <li>${ico('cuna', 26)}<div><b>Parque cuna</b><span>Avisando antes, con un suplemento desde <span class="cifra">${K.cuna}</span> €, aparte del precio.</span></div></li>
          <li>${ico('nofumar', 26)}<div><b>No se fuma dentro</b><span>En ninguno de los dos apartamentos.</span></div></li>
          <li>${ico('fiesta', 26)}<div><b>Sin fiestas</b><span>Ni reuniones grandes ni despedidas.</span></div></li>
          <li>${ico('silencio', 26)}<div><b>Silencio de ${K.silencio[0]} a ${K.silencio[1]}</b><span>La casa tiene vecinos.</span></div></li>
          <li>${ico('pata', 26)}<div><b>Sin mascotas</b><span>De ninguna raza ni tamaño.</span></div></li>
        </ul>
      </section>
    </div>`;
}

/* ---------- 5. del monte al mar: texto de la Web, respaldo 2D y fuentes ---------- */
function lugarTexto() {
  const hitos = RUTA && Array.isArray(RUTA.hitos) ? RUTA.hitos.slice(1, -1) : [];
  const y = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0] || '');
  const clave = hitos.filter((h) => /Garganta|Vegadeo|Eo/.test(h.nombre)).map((h) => (/^Puente sobre el Eo$/.test(h.nombre) ? 'el puente sobre el Eo' : /Garganta/.test(h.nombre) ? 'el alto de A Garganta' : h.nombre));
  const alto = RUTA && RUTA.cotaMax ? ` (lo más alto, <span class="cifra">${RUTA.cotaMax}</span> m)` : '';
  const dentro = RUTA && RUTA.reserva_biosfera && RUTA.reserva_biosfera.rutaDentro ? ' Todo el camino va por dentro de la Reserva de la Biosfera: de Los Oscos a la ría del Eo y la costa de Ribadeo.' : '';
  const frase = CAT
    ? `De la puerta de casa a la <b>Playa de las Catedrales</b>: <span class="cifra">${kmTxt(CAT.km)}</span> km y unos <span class="cifra">${tiempoTxt(CAT.min)}</span> en coche${clave.length ? `, por ${esc(y(clave)).replace('alto de A Garganta', 'alto de A Garganta' + alto)}` : ''}.${dentro}`
    : `De la puerta de casa a la <b>Playa de las Catedrales</b>, en coche: los kilómetros y los minutos, ${PC}.`;
  return `    <div class="env lugar__cab">
      <h2 class="sec-tit" id="t-lugar">Del monte al mar</h2>
      <p class="lugar__frase">${frase}</p>
    </div>`;
}
function lugarRespaldo() {
  const hitos = RUTA && Array.isArray(RUTA.hitos) ? RUTA.hitos : [];
  if (!hitos.length) return `      <div class="lugar__respaldo env"><p class="lugar__espera">Aquí va la ruta por el aire de la casa a la costa. Sin ella, lo esencial: Santalla queda en el interior de la Reserva de la Biosfera y el mar, al norte, pasado el Eo.</p></div>`;
  const li = hitos.map((h) => `<li><b>${esc(h.nombre)}</b><span class="cifra">${kmTxt(h.km_desde_casa || 0)} km</span></li>`).join('');
  return `      <div class="lugar__respaldo env">
        <ol class="ruta" aria-label="La ruta en coche de la casa a la Playa de las Catedrales, con los sitios del camino">${li}</ol>
      </div>`;
}
const lugarPie = () => {
  const R = RUTA && RUTA.reserva_biosfera;
  return `    <p class="env fino lugar__fuente">Ruta en coche: OSRM sobre OpenStreetMap (© colaboradores de OpenStreetMap, ODbL), sin tráfico. Relieve y ortofoto: © Instituto Geográfico Nacional (CC BY 4.0). La casa: Dirección General del Catastro.${R ? ` Límite de la Reserva de la Biosfera Río Eo, Oscos y Terras de Burón: OpenStreetMap${R.osm ? ' (' + esc(R.osm) + ')' : ''}, ${esc(R.licencia)}.` : ''}</p>`;
};

/* ---------- 6. ¿monte o mar? ---------- */
function sitiosPlan(lado) {
  if (!PLAN) return [];
  return PLAN.sitios.filter((s) => s.lado === lado && s.coche).map((s) => {
    const coche = s.id === 'catedrales' && CAT ? { km: CAT.km, minutos: CAT.min } : s.coche;
    return { ...s, coche };
  }).sort((a, b) => a.coche.minutos - b.coche.minutos);
}
function filaPlan(s) {
  const q = s.lat ? `${s.lat},${s.lon}` : s.nombre;
  const pie = s.pie && s.pie.minutos <= 30 ? `<small>a pie, ${tiempoTxt(s.pie.minutos)}</small>` : '';
  const reserva = s.reserva ? `<a class="plan__reserva" href="${s.reserva}" target="_blank" rel="noopener">Reserva oficial de visitas<span class="vh"> a la Playa de las Catedrales (se abre en otra pestaña)</span></a>` : '';
  return `<tr data-sitio="${s.id}"><th scope="row">${ico(s.icono, 22)}<span><a href="${maps(q)}" target="_blank" rel="noopener">${esc(s.nombre)}<span class="vh"> en Google Maps (se abre en otra pestaña)</span></a><small>${esc(s.que)}</small>${reserva}</span></th><td><span class="cifra">${tiempoTxt(s.coche.minutos)}</span><small class="cifra">${kmTxt(s.coche.km)} km</small>${pie}</td></tr>`;
}
function plan() {
  if (!PLAN) return `    <div class="env"><h2 class="sec-tit" id="t-plan">¿Monte o mar?</h2><p>Las distancias, ${PC}.</p></div>`;
  const monte = sitiosPlan('monte'), mar = sitiosPlan('mar');
  const minMar = Math.min(...mar.map((s) => s.coche.minutos)), maxMar = Math.max(...mar.map((s) => s.coche.minutos));
  const sinOsm = (PLAN.sin_osm || []).map((s) => `<p class="plan__sin">${ico(s.icono, 22)}<span><b>${esc(s.nombre)}</b>. ${esc(s.que)}</span></p>`).join('');
  const fecha = new Date(PLAN.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  const tabla = (lista, lado, t) => `<table class="plan__tabla"><caption class="vh">${t}: minutos y kilómetros en coche desde la casa</caption><thead class="vh"><tr><th scope="col">Sitio</th><th scope="col">En coche</th></tr></thead><tbody>${lista.map(filaPlan).join('')}</tbody></table>`;
  return `    <div class="env">
      <h2 class="sec-tit" id="t-plan">¿Monte o mar?</h2>
      <p class="sec-sub">Para decidir el plan del día: lo de Los Oscos, a minutos de casa, o las playas de la costa, a entre ${minMar} y ${maxMar} minutos en coche. Con el tiempo de los próximos días en los dos sitios.</p>
      <div class="plan" data-modulo="plan">
        <div class="plan__tiempo" hidden></div>
        <div class="plan__lados">
          <section class="plan__lado plan__lado--monte" aria-labelledby="t-monte" data-lado="monte">
            <h3 class="plan__t" id="t-monte">${ico('monte', 30)}<span>El monte</span><small>Los Oscos, desde la puerta</small></h3>
            <div class="plan__dia" data-dia-de="monte"></div>
            ${tabla(monte, 'monte', 'El monte')}
            ${sinOsm}
          </section>
          <section class="plan__lado plan__lado--mar" aria-labelledby="t-mar" data-lado="mar">
            <h3 class="plan__t" id="t-mar">${ico('mar', 30)}<span>El mar</span><small>La costa entre Tapia y Ribadeo</small></h3>
            <div class="plan__dia" data-dia-de="mar"></div>
            ${tabla(mar, 'mar', 'El mar')}
          </section>
        </div>
      </div>
      <p class="fino">Medido desde la puerta el ${fecha}: OSRM sobre OpenStreetMap (© colaboradores de OpenStreetMap, ODbL), sin tráfico ni paradas; orientativo. Cada sitio abre su sitio en Google Maps. El tiempo: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> (CC BY 4.0), en Santalla y en Tapia de Casariego.</p>
    </div>`;
}

/* ---------- 7. reservar ---------- */
function reservar() {
  const txt = 'Hola. Quería preguntar por fechas en Veredas.';
  return `    <div class="env">
      <h2 class="sec-tit" id="t-reservar">Reservar</h2>
      <p class="directo-10"><b class="cifra">−${D.descuento_directo} %</b><span>reservando directamente con nosotros, por teléfono o WhatsApp.</span></p>
      <p class="demo" role="note">${ico('info', 22)}<span><b>Demostración:</b> así funcionaría su propio motor de reservas. Los días ocupados y los precios son de ejemplo; para reservar, llame o escriba.</span></p>
      <div class="reservar__in">
        <div class="sim" data-modulo="reserva">
          <div class="sim__respaldo">
            <p>Para reservar, llama o escribe: te decimos qué días quedan libres y el precio.</p>
            <ul class="sim__lista">
              <li><b>El Alpendre</b><span>hasta ${A.alpendre.personas} personas</span></li>
              <li><b>La Madriguera</b><span>hasta ${A.madriguera.personas} personas</span></li>
            </ul>
          </div>
        </div>
        <aside class="directo" aria-labelledby="t-directo">
          <h3 class="sub-tit" id="t-directo">Reservar de verdad</h3>
          <p>Directamente con la casa, con el <b>${D.descuento_directo} %</b> de descuento.</p>
          <ul class="medios">
            <li>${ico('tel', 24)}${TEL}<small>Teléfono de reservas</small></li>
            <li>${ico('whatsapp', 24)}<a href="${WA(txt)}" target="_blank" rel="noopener">WhatsApp<span class="vh"> (se abre en otra pestaña)</span></a><small>Al mismo número</small></li>
            <li>${ico('correo', 24)}${CORREO}<small>Correo</small></li>
          </ul>
          <p class="fino">Abierto todo el año. Esta página no guarda ni envía nada.</p>
        </aside>
      </div>
    </div>`;
}

/* ---------- 8. cómo llegar y contacto ---------- */
function contacto() {
  const L = PLAN ? PLAN.llegar : {};
  const t = (id) => (L[id] && L[id].km ? `<span class="cifra">${tiempoTxt(L[id].minutos)}</span> · <span class="cifra">${kmTxt(L[id].km)} km</span>` : PC);
  const q = CASA ? `${CASA.lat},${CASA.lon}` : `${D.nombre}, ${D.lugar.municipio}`;
  return `    <div class="env contacto__in">
      <div class="contacto__texto">
        <h2 class="sec-tit" id="t-contacto">Cómo llegar</h2>
        <p class="contacto__dir">${esc(D.lugar.calle)}, ${esc(D.lugar.pueblo)}<br><span class="cifra">${D.lugar.cp}</span> ${esc(D.lugar.municipio)} (${esc(D.lugar.provincia)})</p>
        <div class="rutas">
          <div class="ruta-llegar">
            <h3>Desde Oviedo <span>${t('oviedo')}</span></h3>
            <p>Por la autovía del Cantábrico (A-8) hacia Galicia hasta Vegadeo. Allí, la AS-11 hacia Los Oscos, que sube al Alto da Garganta, y de ahí la AS-27 baja hasta Santalla.</p>
          </div>
          <div class="ruta-llegar">
            <h3>Desde Lugo <span>${t('lugo')}</span></h3>
            <p>Por la LU-530 hasta A Fonsagrada; luego la LU-701 y la LU-703, y ya en Asturias la AS-27 hasta Santalla.</p>
          </div>
          <div class="ruta-llegar">
            <h3>Desde la costa (Ribadeo) <span>${t('ribadeo')}</span></h3>
            <p>Por la N-642 hasta Vegadeo y, como desde Oviedo, la AS-11 al Alto da Garganta y la AS-27 a Santalla.</p>
          </div>
        </div>
        <p class="fino">Tiempos y kilómetros de OSRM (OpenStreetMap), sin tráfico.</p>
        <ul class="medios contacto__medios">
          <li>${ico('tel', 24)}${TEL}<small>Reservas (también WhatsApp)</small></li>
          <li>${ico('llave', 24)}${LLAVES}<small>Llaves</small></li>
          <li>${ico('correo', 24)}${CORREO}<small>Correo</small></li>
        </ul>
      </div>
      <div class="mapa" id="mapa" data-q="${esc(q)}">
        <button class="mapa__btn" type="button" id="mapa-btn">${ico('mapa', 34)}<b>Ver el mapa</b><small>Se carga Google Maps, que puede poner sus cookies.</small></button>
      </div>
    </div>`;
}

function creditos() {
  return `    <div class="pie__creditos">
      <h2 class="pie__h">Fotos y datos</h2>
      <p>Fotos: las de la casa, de su web, con una gradación suave. Logotipo: el suyo. Rutas y sitios: © colaboradores de OpenStreetMap (ODbL), con OSRM. Relieve y ortofoto: © Instituto Geográfico Nacional (CC BY 4.0). La casa: Dirección General del Catastro. El tiempo: Open-Meteo (CC BY 4.0). Letras: Funnel Display y Funnel Sans (SIL OFL). Iconos: Phosphor (MIT).</p>
    </div>`;
}
const pieNoche = () => `<figure class="pie__noche"><picture><source type="image/webp" srcset="${NOCHE.anchos.map((w) => `img/noche/noche-${w}.webp ${w}w`).join(', ')}" sizes="(max-width: 860px) 92vw, 760px"><img src="img/noche/noche-640.jpg" srcset="${NOCHE.anchos.map((w) => `img/noche/noche-${w}.jpg ${w}w`).join(', ')}" sizes="(max-width: 860px) 92vw, 760px" width="${NOCHE.ancho}" height="${NOCHE.alto}" loading="lazy" decoding="async" style="--nat:${NOCHE.ancho}px" alt="La misma casa al anochecer: el cielo rosa y violeta, el monte ya negro con «Veredas» asomando detrás, el tejado de pizarra y la farola del camino encendida"></picture><figcaption>A Rúa, Santalla, al anochecer.</figcaption></figure>`;

/* ---------- los datos que leen los módulos ---------- */
function datos() {
  const json = (id, o) => `<script type="application/json" id="${id}">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;
  const fotos = {};
  for (const a of D.apartamentos) {
    const lista = [FOTOS.get(a.foto), ...fotosDe(a.id).filter((f) => f.nombre !== a.foto)];
    const nombreE = Object.fromEntries(ESTANCIAS[a.id]);
    fotos[a.id] = { nombre: a.nombre, fotos: lista.map((f) => ({ n: f.nombre, alt: f.alt, e: nombreE[f.estancia] || '', anchos: f.anchos, ancho: f.ancho, alto: f.alto })) };
  }
  const res = {
    contacto: { tel: C.reservas.tel, telTxt: C.reservas.texto, wa: C.reservas.wa, correo: C.correo },
    descuento: D.descuento_directo, cuna: D.condiciones.cuna, entrada: D.condiciones.entrada, salida: D.condiciones.salida,
    minimo_noches: 2, alta_mas: 20,
    aptos: D.apartamentos.map((a) => ({ id: a.id, nombre: a.nombre, precio: a.precio, max: a.max, dormitorios: a.dormitorios })),
  };
  const plan = PLAN ? { casa: { lat: PLAN.casa.lat, lon: PLAN.casa.lon }, costa: { lat: 43.56961, lon: -6.94392, nombre: 'Tapia de Casariego' } } : null;
  return [json('datos-fotos', fotos), json('datos-reserva', res), plan ? json('datos-plan', plan) : ''].join('\n');
}

/* ---------- partes y ausentes ---------- */
const partes = (html, prof = 0) => html.replace(/<!--parte:([^\s>]+)\s*-->/g, (m, ruta) => {
  const f = path.join(RAIZ, ruta);
  if (!fs.existsSync(f)) { console.warn('  (falta ' + ruta + ')'); return `<!-- sin ${ruta} -->`; }
  if (prof > 3) throw new Error('Partes anidadas de más: ' + ruta);
  return partes(fs.readFileSync(f, 'utf8').trim(), prof + 1);
});
const DE_LUGAR = new Set(['css/lugar.css', 'js/lugar.js']);
const quitarAusentes = (html) => html
  .replace(/[ \t]*<link rel="stylesheet" href="(css\/[^"?]+)"[^>]*>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <link>)'), '')))
  .replace(/[ \t]*<script src="(js\/[^"?]+)"[^>]*><\/script>\r?\n?/g, (m, r) => (DE_LUGAR.has(r) || existe(r) ? m : (console.warn('  (sin ' + r + ': se quita su <script>)'), '')));
for (const r of DE_LUGAR) if (!existe(r)) console.warn(`  (aún no está ${r}, de Lugar 3D: la etiqueta se queda y la página usa el respaldo)`);

const fuentes = fs.readdirSync(RAIZ).filter((f) => f.endsWith('.src.html'));
for (const src of fuentes) {
  let html = quitarAusentes(partes(fs.readFileSync(path.join(RAIZ, src), 'utf8')));
  const rep = (marca, fn) => { if (html.includes(marca)) html = html.split(marca).join(fn()); };
  rep('<!--precarga-portada-->', precargaPortada);
  rep('<!--portada-monte-->', portadaMonte);
  rep('<!--casa-->', casa);
  rep('<!--apartamentos-->', apartamentos);
  rep('<!--equipamiento-->', equipamiento);
  rep('<!--lugar-texto-->', lugarTexto);
  rep('<!--lugar-respaldo-->', lugarRespaldo);
  rep('<!--lugar-pie-->', lugarPie);
  rep('<!--plan-->', plan);
  rep('<!--reservar-->', reservar);
  rep('<!--contacto-->', contacto);
  rep('<!--creditos-->', creditos);
  rep('<!--pie-noche-->', pieNoche);
  rep('<!--menu-contacto-->', () => `${TEL}${CORREO}`);
  rep('<!--pie-donde-->', () => `${esc(D.lugar.calle)}, ${esc(D.lugar.pueblo)}<br><span class="cifra">${D.lugar.cp}</span> ${esc(D.lugar.municipio)}<br>${esc(D.lugar.provincia)}`);
  rep('<!--pie-reservas-->', () => `${TEL}<br><a href="${WA('')}" target="_blank" rel="noopener">WhatsApp<span class="vh"> (se abre en otra pestaña)</span></a><br>${CORREO}`);
  rep('<!--pie-llaves-->', () => LLAVES);
  rep('<!--pie-registro-->', () => `Registro de Turismo del Principado de Asturias <span class="cifra">${esc(D.registro)}</span>`);
  rep('<!--pie-titular-->', () => `© <span id="anno">${new Date().getFullYear()}</span> ${esc(D.titular)} · ${esc(D.nombre)}`);
  rep('<!--wa-->', () => WA(''));
  rep('<!--tel-->', () => C.reservas.tel);
  rep('<!--datos-->', datos);
  html = html.replace(/<img\b([^>]*\bdata-foto="[^"]+"[^>]*)>/g, (m, a) => picture(a.replace(/\s*\/$/, '')));
  const destino = src.replace('.src.html', '.html');
  fs.writeFileSync(path.join(RAIZ, destino), html);
  console.log(`${src} → ${destino} (${(html.length / 1024).toFixed(0)} KB)`);
}
execFileSync(process.execPath, [path.join(RAIZ, 'versionar.mjs')], { stdio: 'inherit' });
