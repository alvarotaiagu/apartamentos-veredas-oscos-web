# Lugar 3D · «Del monte al mar»

## Avance (agente Lugar 3D)

Actualizado: 2026-11-30, al terminar. Todo el encargo de Lugar 3D está hecho; sin commit (lo hace el chat principal).

**Hecho**
- La casa → `data/lugar-casa.json` (script `scripts/lugar-casa.py`; prueba a ojo `ref/raw/lugar-casa-orto.jpg`).
- La ruta y la Reserva → `data/lugar-ruta.json` y `data/lugar-reserva.json` (script `scripts/lugar-ruta.py`).
- Escena → `scripts/lugar-datos.py` (→ `data/lugar-escena.json`, `data/lugar-mapa.json`, `img/lugar/`, 65 ficheros, 7,5 MB).
- Módulo `js/lugar.js`, `css/lugar.css`, `vendor/three-0.160.0.module.min.js`, página `scripts/lugar-prueba.html`.
- Prueba `scripts/lugar-prueba.mjs`: última pasada **89 bien, 0 mal** (sin pintar WebGL).

**A medias**: nada.

**Siguiente paso**: que Álvaro mire el 3D pintado en su Chrome («Qué mirar», abajo) y corregir lo que vea.

**Procesos en marcha**: ninguno mío (el navegador de la prueba se cierra en `finally`; puerto 9022 libre).

## Para Web: las cifras (ya están; úsalas tal cual)

| Qué | Cifra | Campo |
|---|---|---|
| La casa | 43,259379, −7,025242 · **522 m** (MDT05) · A Rúa, Santalla | `lugar-casa.json` |
| Catastro | tres parcelas seguidas bajo el mismo tejado: `A04310200PH69A · A04300200PH69A · A04310100PH69A` | `catastro` |
| Fachada de las puertas | **29° (nordeste)**, al camino; la de detrás mira al valle (209°, suroeste) y tiene dos plantas | `rumbo_fachada`, `rumbo_valle` |
| A Las Catedrales | **51,0 km · 53 min** (OSRM, sin tráfico: decir «unos 53 min» o «menos de una hora») | `lugar-ruta.json` `km`, `minutos` |
| Carreteras | AS-27 → AS-11 (por el alto de A Garganta) → Vegadeo → N-640/N-642 por la orilla gallega de la ría → N-634 → LU-P-0610 | `carreteras` |
| Lo más alto | **903 m** en el km 12,7 (junto al alto de A Garganta) | `cotaMax`, `kmCotaMax` |
| La Reserva de la Biosfera | **toda la ruta va por dentro**: la casa, la ría y Las Catedrales están en ella | `reserva_biosfera.rutaDentro` |

Hitos (`hitos[]`, con `km_desde_casa`): La casa 0 · Millarado 2,6 · Salgueiras 9,2 · A Garganta 13,4 (cruce AS-27 → AS-11)
· A Espía 20,1 · A Veiga del Vilar 27,7 · Vegadeo 31,3 · Puente sobre el Eo 32,5 (Ponte de Porto: se entra en Galicia)
· Os Guildeiros 38,2 (orilla de la ría; enfrente, Castropol) · Os Malatos 41,3 (Ribadeo, cruce a la N-634) · A Rochela
49,3 · **Playa de las Catedrales 51,0**.

## La casa (`data/lugar-casa.json`)

1. **Las dos coordenadas de DATOS no son la casa.** La de Turismo Asturias (43,259790 −7,022435) cae en la rotonda de la
   entrada del pueblo (la escultura «Aos Ferreiros»), a 232 m. La del mapa de su web (43,259232 −7,027422) es el centro del
   mapa incrustado, no el alfiler: un prado al oeste, a 177 m.
2. **OSM tiene el lugar «A Rúa»** (su dirección) en 43,259442 −7,025976: el barrio de la **Casona** (Catastro `A04300100`,
   1890, 2.054 m², la casona grande), a 60 m de la casa.
3. **La casa de la foto `2021_06_P1070367`**: pegada a la Casona por el sureste hay una casa larga con tejado de pizarra **a
   cuatro aguas** (los dos faldones cortos se ven en la ortofoto PNOA z20), con el **camino de hormigón** a lo largo de su
   lado nordeste, que baja hacia la Casona, y la **terraza de baldosa roja** en su punta sureste. La foto está tomada desde el
   camino, en la punta sureste, **mirando al noroeste** (el camino a la derecha baja; al fondo a la derecha, los muros de la
   Casona). Cuadra con su web: «integrada en las propiedades de la Casona de los Pruida».
4. **Catastro (INSPIRE BuildingPart + Consulta_DNPRC)**: ese tejado son **tres parcelas seguidas**, de noroeste a sureste
   `A04310200` (1940, 267 m²), `A04300200` (1890, 213 m²) y `A04310100` (1950, 174 m²), todas «Residencial». Cada una tiene
   una parte de **una planta** del lado del camino y otra de **dos plantas** del lado del valle: el terreno cae (MDT05: 523,9 m
   en el camino, 518,8 a 6 m por detrás). Por eso desde el camino es de una planta y La Madriguera tiene balcón «a las
   montañas». El cuerpo mide **38,6 × 11,7 m**. **No se sabe cuál de las tres guarda los apartamentos** (el cartel «ATe» está
   en la punta sureste): no hace falta para la web.
5. Ninguna de las tres está como «Ocio y Hostelería» en el Catastro (la única hotelera cerca, `A04301600`, es otra casa, junto
   a la rotonda, con un tejado distinto).

## La ruta (`data/lugar-ruta.json`)

- **OSRM** (perfil de coche, sobre OSM): **50,990 km, 53,4 min**; enganche a 9 m de la casa y a 7 m del destino. Hay una
  alternativa de 60,6 km / 58 min que no se usa. La suma de la geometría completa da 50,954 km (−36 m); la ruta adelgazada (773
  puntos, ningún tramo de más de 200 m) 50,851 km (−0,20 %). El `km` de cada punto es el de la geometría completa.
- **Destino**: el punto de información «Praia das Catedrais» de OSM (`node/702278473`), en la bajada a la playa, junto al
  aparcamiento gratuito. La reserva oficial de visitas va en `destinoDetalle.reservaVisitas`.
- **Cotas**: MDT05 en la casa y en Las Catedrales, MDT25 en el resto; suavizadas ±50 m (el MDT es el suelo desnudo).
- **Hitos**: nombres de OSM (el oficial; `name:es` solo si es doble: «A Veiga / Vegadeo» → Vegadeo), colocados por
  proyección sobre la carretera (todos a menos de 120 m). **Barcia (km 4,5) se deja fuera a propósito**: es el pueblo de Casa
  Freixe, la web vecina. El **cruce del Eo** sale de cortar la carretera con OSM: en Ponte de Porto, OSM ya lo llama «Ría de
  Ribadeo» (`way/511488650`).

## La Reserva de la Biosfera (`data/lugar-reserva.json`)

- **Fuente**: OpenStreetMap, relación `9714945` «Reserva da Biosfera Río Eo, Oscos e Terras de Burón» (versión 48,
  2026-03-27), **ODbL**. Su etiqueta `source`: Instituto de Estudos do Territorio (Xunta) y MITECO.
- **Comprobada**: 4 anillos exteriores, **1.585 km²**, frente a las **159.379 ha** oficiales del MITECO (−0,5 %); dentro, la
  casa, Vegadeo, Ribadeo, Taramundi, A Fonsagrada y Las Catedrales; fuera, Tapia, Navia, Foz y Lugo. **La ruta entera va por
  dentro** (los 773 puntos).
- El WMS oficial del MITECO (`wms.mapama.gob.es/sig/Biodiversidad/MAB/wms.aspx`) devolvía un error de servidor el 2026-11-30.
- Para la web, simplificado con Douglas-Peucker a 25 m (1.015 puntos), `[lon, lat]`.

## Qué hace el 3D

Un vuelo que avanza con el scroll (escenario `position: sticky` en una pista de 860 vh, 720 en pantallas ≤ 820 px; sin
GSAP ni secuestro del scroll: se sale bajando o subiendo, y con **«Saltar el vuelo»**, lo primero que encuentra el teclado).
**Nadie lo ha visto pintado** (no se prueba con WebGL en Playwright).

| Scroll (p) | Fase | Cámara |
|---|---|---|
| 0 – 0,07 | **La casa** | empieza en el camino, junto a la punta sureste, a 7 m, mirando al noroeste a lo largo del tejado (el encuadre de su foto `P1070367`); se retira y sube sobre A Rúa y Santalla |
| 0,07 – 0,17 | **Desde lo alto** | sube hasta ~17 km sobre Los Oscos, al sur de la casa, mirando al norte: el relieve de toda la comarca, la ría y el Cantábrico |
| 0,17 – 0,27 | (sigue) | **el límite de la Reserva se dibuja** sobre el relieve, desde el punto más cercano a la casa y alrededor; rótulos de Santalla, Taramundi, Vegadeo, Castropol, Ribadeo, la ría, el mar y «Límite de la Reserva» |
| 0,27 – 0,34 | (sigue) | baja a la carretera, detrás de la casa |
| 0,34 – 0,93 | **La ruta**, por tramos: 1 El monte (km 0–13,4) · 2 Bajando al Eo (13,4–31,3) · 3 La ría (31,3–41,3) · 4 La costa (41,3–51,0) | sigue la carretera real ~760 m por detrás y 360–490 m sobre ella, mirando 600 m por delante; trayectoria suavizada (las revueltas no marean); sube si el relieve tapa el punto de la carretera en el que se está |
| 0,93 – 1 | **Las Catedrales** | baja hacia el mar por el oeste de la playa hasta ~95 m y mira los acantilados a lo largo de la costa; al final, «51,0 km y unos 53 min de la casa a la playa, sin salir de la Reserva» |

- **Relieve** a escala real: MDT25 del IGN remuestreado a 30 m en el corredor (18,7 × 39,8 km; 60 m en ligera/móvil), MDT05
  a 4 m alrededor de la casa (±420 m) y a 6 m en Las Catedrales (1,8 × 1,2 km), y un anillo lejano de 77 × 93 km a 250 m
  (toda la Reserva, las sierras y el mar). Malla en teselas de 480 m: 30 m a menos de 550 m de la carretera, 60 y 120 m al alejarse,
  240 m lejos; dos parches finos (la casa a 2,5 m; Las Catedrales a 8 m).
- **Ortofoto PNOA**: base del corredor y anillo lejano pedidos al **WMS a 10 m/px** y reducidos (ver «Trampas»: por
  debajo de z14 el IGN sirve un mosaico de satélite con nubes); 25 bloques de 3,7 × 4 km a ~3,7 m/px (z16) que se cargan
  según se acerca la cámara; 0,29 m/px en la casa (con los tejados borrados: los edificios van en 3D) y ~0,9 m/px en Las
  Catedrales.
- **La carretera**: cinta apoyada en la malla, lo andado en el color de acento y lo que queda en claro; una marca en el km.
- **El límite de la Reserva**: cinta clara sobre el relieve, ancho según la altura de la cámara; se dibuja en lo alto y se
  queda tenue durante la ruta (junto a Las Catedrales va por la orilla: la playa está dentro, en el borde).
- **La casa**: su planta del Catastro (38,6 × 11,7 m), muros de piedra parda (una planta al camino, dos al valle), franja
  clara bajo el alero, **tejado de pizarra en escama a cuatro aguas**, puertas y ventanas de madera a lo largo del camino,
  ventanal y puerta en la punta sureste, la terraza de baldosa roja, ventanas y un balcón de madera al valle, las chimeneas
  y la farola de la esquina (de noche, encendida con tres ventanas). **Alturas, huecos, balcón, chimeneas y terraza, a ojo
  de sus fotos.** Los vecinos de A Rúa (con la Casona), del Catastro, en volúmenes sencillos.
- **La luz de ahora** (`Veredas.ahora()`, con `?fecha=` y `?hora=`): sol y luna (las fórmulas de Camín de Muniellos,
  validadas allí contra JPL Horizons), cielo según la altura del sol (al ocaso tira a rosa y violeta), estrellas, y la
  **sombra del relieve** calculada en el navegador para el sol o la luna, por tandas, solo cuando cambia.
- **El texto del vuelo** (arriba a la izquierda): la fase o el tramo, el sitio y «km 31,3 de 51,0 · siguiente: …». Arriba a
  la derecha, **el mapa pequeño** con la ruta, el límite y dónde va la cámara. Sin perfil de desnivel ni regla de km (son de
  Casa Freixe y de Camín) y sin rutas de senderismo.

### Plan B (en el mismo hueco)

**El mapa del camino**: ortofoto PNOA con el relieve sombreado (17,8 × 37,8 km, norte arriba), lo que queda fuera de la
Reserva en sombra y su límite en discontinuo, la ruta, los sitios (botones sobre el mapa) y los rótulos de los pueblos, la
ría y el mar. Al lado: cuatro cifras (51,0 km · 53 min · 903 m lo más alto · 100 % del camino dentro de la Reserva), **los
cuatro tramos** (botones que resaltan su trozo de ruta en el mapa y dicen de qué va), la lista de sitios (texto) y la frase
del cielo de ahora. El mapa no se mueve.

| Caso | Qué se ve |
|---|---|
| Escritorio con WebGL2 | el 3D desde el principio (mientras carga, un velo con el título) |
| Móvil (≤ 820 px o puntero grueso) o ahorro de datos | plan B + botón **«Ver el vuelo en 3D · descarga unos N MB»** (nada del 3D se pide hasta pulsar); al pulsar, versión ligera |
| `?ligera` | el 3D en versión ligera también en escritorio |
| `prefers-reduced-motion`, `movimiento: false`, `densidad: 'sobria'`, sin WebGL2, `?sin-webgl` | plan B, sin botón |
| `navigator.webdriver` (Playwright) | plan B; `?lugar=3d` lo fuerza (solo para pruebas) |
| Falla la carga o se pierde el contexto | vuelve solo al plan B |
| Fallan los datos | se repone el respaldo de Web |

### Calidad y rendimiento

DPR ≤ 1,5 (1,25 en el móvil); si la media de 50 fotogramas con movimiento pasa de 30 ms, baja a DPR 1 y después quita el
mapa de sombras y baja a 0,8. Se pinta solo cuando algo cambia; fuera de pantalla no pinta. `?fps` enseña fps, calidad,
fase, altura de la cámara, triángulos, llamadas, bloques cargados y el sol. Sin `transmission`, sin `RectAreaLight`, sin
bloom (sol y halos dibujados), **sin `ShaderMaterial` propio** (el cielo es una cúpula con el degradado en los vértices; el
único GLSL añadido son unas líneas en el Lambert de Three.js, las de Camín), colores en sRGB (`'#hex'`).

## Para Web (cómo montarlo)

1. **Cargar** (ya está en `index.src.html`): `css/lugar.css` en el `<head>` y `js/lugar.js` con `defer`, después de
   `js/ahora.js`. **Three.js no lo cargas tú**: `lugar.js` hace `import()` de `vendor/three-0.160.0.module.min.js` (copia
   propia de Three.js r160, MIT, 655 KB) solo cuando va a enseñar el 3D. Sin CDN ni import map.
2. **Montar**: `Veredas.lugar.montar(el, { movimiento, densidad, webgl })` → `{ destruir(), estado(), ver3d(), verPlano(),
   irA(tramo) }`. `irA(0…3)` lleva el vuelo al tramo (en el plan B, lo resalta). El HTML de `el` se guarda y se repone al
   destruir. `densidad: 'sobria'` → plan B.
3. **A sangre**: el 3D ocupa todo el ancho de `[data-modulo="lugar"]` (móntalo con `padding: 0`). El plan B y las fuentes se
   alinean con `max-width: var(--ancho)` y `padding-inline: var(--gutter)`: si tus variables se llaman distinto, dímelo.
4. **Sticky**: `top: var(--lugar-arriba, var(--cabecera))`. Ningún antepasado de `[data-modulo="lugar"]` puede llevar
   `overflow` (salvo `overflow-x: clip` en `html`/`body`) ni `transform`/`filter`.
5. **Variables que lee** (las de `#lugar`): `--fondo`, `--superficie`, `--texto`, `--texto-suave`, `--linea`, `--acento`
   (la ruta y lo andado; se puede cambiar solo aquí con `--lugar-trazo`), `--marca`, `--foco`, `--letra-titular`,
   `--letra-texto`, `--letra-cifras`, `--cabecera`, `--ancho`, `--gutter`. No define ninguna. Dentro del escenario del 3D y
   sobre el mapa los textos son claros fijos con velos (van sobre la imagen).
6. **Clases**: todo cuelga de `.lugar-mod` con prefijo `lugar__`.
7. **Las cifras**: arriba, «Para Web: las cifras». Para el texto de la sección: 51,0 km, unos 53 min, por Vegadeo y la ría
   del Eo; **todo el camino va por dentro de la Reserva**; lo más alto, 903 m (alto de A Garganta).
8. **Privacidad**: el módulo no pide nada fuera de la web. Créditos a la vista en su pie (IGN CC BY 4.0, OSM ODbL, OSRM,
   Catastro): conviene repetirlos en el aviso legal / créditos.
9. **Caché**: los `fetch` de `lugar.js` llevan la misma `?v=` que `versionar.mjs` le ponga a su `<script>`; si se rehacen
   solo los datos o las imágenes, tocar `lugar.js`.
10. **`.gitignore`**: `ref/raw/lugar-cache/` (la caché de descargas pesa cientos de MB).

## Fuentes y licencias

| Fuente | Servicio | Uso | Licencia |
|---|---|---|---|
| Catastro | INSPIRE `wfsBU` (Building, BuildingPart), `Consulta_DNPRC` | la casa | © D. G. del Catastro |
| PNOA | WMTS `www.ign.es/wmts/pnoa-ma` | comprobar la casa; suelo del 3D | CC BY 4.0, © IGN |
| MDT05 / MDT25 IGN | WCS `servicios.idee.es/wcs-inspire/mdt` | cotas y relieve | CC BY 4.0, © IGN |
| OSRM | `router.project-osrm.org` (coche) | la carretera, km y minutos | sobre datos de OSM (ODbL) |
| OSM | API 0.6 y Overpass (`maps.mail.ru`) | nombres, ríos, el límite de la Reserva | ODbL, © colaboradores de OSM |

User-Agent genérico `datos-mapa-script/1.0 (uso puntual)`. Caché en `ref/raw/lugar-cache/` (no viaja).

## Trampas (de esta vez)

- **El centro de un mapa de Google incrustado no es el alfiler** (`!2d…!3d…` es el centro de la vista).
- **Nombres de fichero de caché que chocan**: un `mdt5-casa.tif` pequeño de la primera prueba tapó luego la caja fina buena
  (`bajar()` no vuelve a bajar si existe). Si se cambian las cajas, borrar `ref/raw/lugar-cache/mdt*.tif`.
- Overpass: `overpass-api.de` daba 502 y `private.coffee` agotaba el tiempo; respondió `maps.mail.ru`.
- **Por debajo de z14 el WMTS del PNOA no es el PNOA**: es un mosaico de satélite con **nubes** sobre toda la costa de
  Ribadeo. El WMS hace lo mismo por encima de ~15 m/px. Las ortofotos grandes (base del corredor, anillo lejano y mapa) se
  piden al WMS por trozos a 10 m/px y se reducen (`orto_wms` en `lugar-comun.py`); un trozo con 502 seguido se parte en
  cuatro. Mar adentro el WMS devuelve blanco o negro: se pinta con el color mediano de su propio mar (solo en cota 0).
- **El PNOA es un mosaico de vuelos**: se ven rectángulos de distinto tono. Se suavizan (la luminancia de tierra a gran
  escala se lleva hacia la media); algo se sigue notando en el mapa del plan B.
- **Una tesela del WMTS daba 502 siempre** (z14 7864-5987): se rehace con sus cuatro hijas de z15 (nunca con la de z13,
  que trae nubes).
- **En Ponte de Porto, OSM ya no llama «Río Eo» al Eo**: es «Ría de Ribadeo» (`way/511488650`); el corte de la carretera
  con el río se busca con los dos nombres.
- **El límite de la Reserva va por la orilla junto a Las Catedrales** (a 77 m del punto de la playa): la playa está dentro,
  en el borde; desde el aire, la cinta del límite sigue la costa.
- **Las piezas de la casa del Catastro** van de una planta (camino) y dos (valle): el lado de una planta da la fachada de
  las puertas; así se orienta la casa sin mirar las fotos.
- **La prueba y la inercia del scroll**: esperar a `|pVis − p| < 0.0002`; con 0,0015 el km leído se quedaba 0,1 atrás.

## Pruebas

`node scripts/lugar-prueba.mjs` (servidor propio en el **9022**, un solo Chromium **con WebGL desactivado**, 1280×800 y
390×844, escala 1; se cierra en `finally`; se niega a arrancar si hay otro `chrome-headless-shell` en marcha). Página de
prueba: `scripts/lugar-prueba.html` (lleva un `Veredas.ahora()` igual al del contrato, por si `js/ahora.js` de Web aún no
está). Última pasada (2026-11-30, con el código final): **89 bien, 0 mal**.

1. **Node**: sol (21-jun 70,18°; 21-dic 23,34°), luna, la frase del cielo, la interpolación, `hitoEn`, `tramoEn`, la sombra
   del relieve con un muro inventado.
2. **Datos**: el contrato de `lugar-casa.json` y `lugar-ruta.json`; la geometría contra OSRM (−0,27 %); la ruta empieza a 9 m
   de la casa y acaba a 7 m de la playa; 12 hitos en orden y a menos de 120 m de la carretera, cada uno con su elemento de
   OSM, sin Barcia; la Reserva: la casa, la playa y los 773 puntos de la ruta dentro, Tapia y Foz fuera, 1.585 km²; los 4
   tramos seguidos; el vuelo; `img/lugar` sin ficheros de más; pesos (3D escritorio 6,3 MB en total, ligero 2,6 MB, plan B
   360 KB).
3. **Plan B** (escritorio y móvil): sin pedir Three.js ni la escena; el mapa con la ruta, el límite y lo de fuera sombreado,
   12 sitios pulsables, los rótulos; cifras; los tramos (pulsar «La ría» resalta su trozo y sus sitios); pulsar un sitio;
   la frase del cielo; créditos; sin scroll horizontal; las cotas de la casa (522,3 m) y de la playa leídas de los PNG;
   `destruir()`; sin datos, vuelve el respaldo; sin errores.
4. **Escena con `WebGLRenderer` falso** (Three.js real, no pinta): 783.670 triángulos y 73 llamadas en escritorio (ligera
   ~358.000, móvil ~345.000); sin NaN; la casa (101 piezas) y 79 vecinos; p = 0: «La casa · Veredas, en A Rúa», la cámara a
   14 m de la punta sureste y 49 de la noroeste (el encuadre de su foto), a 5,7 m del suelo; lo alto a 17 km con el límite
   dibujándose (7 % → 62 % → 100 %) y los rótulos de los pueblos, la ría, el mar y el límite; cinco km de la ruta con su
   tramo, su sitio, el siguiente y su rótulo; p = 1: «Playa de las Catedrales · 51,0 km y unos 53 min…», cámara a 95 m; la
   cámara nunca baja de 5,6 m sobre el relieve en todo el vuelo; la luz (21-jun todo al sol; 21-dic 17:00, 62 % del
   corredor al sol; de noche, la luna); «Saltar el vuelo»; fuera de pantalla no pinta; «Ver el mapa»; `destruir()`;
   `?ligera`; el móvil (botón «Ver el vuelo en 3D · descarga unos 2,6 MB», nada pedido hasta pulsar; el texto y el mapa
   pequeño no se pisan).
5. **Three.js de verdad contra un contexto WebGL de pega** (sin GPU, no pinta): 14 programas, 25 shaders, sin errores ni
   avisos; el texto final de los shaders (en `ref/raw/lugar-cache/shaders/`) cuadra.

**No comprobado: nada se ha pintado con WebGL.** Nadie ha visto el relieve, la casa, el límite, la carretera, los colores,
la luz, los rótulos sobre la imagen ni los fps. Los shaders están revisados como texto pero **no compilados**.

## Qué mirar (Álvaro, en su Chrome)

`python -m http.server 9022` en la carpeta de la web y abrir **`http://localhost:9022/scripts/lugar-prueba.html?fps`**
(solo el módulo) o la página de Web.

1. **Que se pinte** y la consola sin errores (un fallo de GLSL saldría como `THREE.WebGLProgram: Shader Error`). Con `?fps`:
   si la calidad baja sola a 1 o 2, va justo: probar `?ligera`.
2. **La casa** (el principio): que se parezca a su foto `P1070367` desde el camino (tejado largo de pizarra a cuatro aguas,
   piedra parda, terraza roja delante, la Casona al fondo a la derecha). La forma es a ojo: si algo sale al revés, una
   captura.
3. **Lo alto**: que se vean Los Oscos, la ría y el mar, y que **el límite de la Reserva** se dibuje limpio sobre el relieve
   (sin hundirse en las montañas ni flotar). Que la bruma no lo tape todo.
4. **La ruta**: que la cámara no maree en las revueltas de la AS-27 y la AS-11; los rótulos sobre su pueblo; las costuras
   entre trozos de malla de distinto paso; los saltos de tono entre bloques de ortofoto.
5. **Las Catedrales**: que se vean los acantilados y la playa al final, y que el límite vaya por la orilla.
6. **La luz**: `?fecha=2026-12-21&hora=16:30` (sombras largas), `?hora=09:00`, `?hora=18:30` (anochecer rosa),
   `?hora=23:00` (estrellas, luna, la farola y tres ventanas encendidas).
7. **Móvil real**: el mapa, el botón «Ver el vuelo en 3D», que el scroll no se trabe.
8. Si va a menos de 5 fps: Chrome sin aceleración por hardware (`chrome://settings/system`).

## Pendiente

- Que Álvaro vea el 3D pintado (nadie lo ha visto).
- La casa en 3D: alturas, huecos, chimeneas, el balcón de La Madriguera (su sitio en la fachada del valle) y la terraza,
  **a ojo de las fotos**. Qué parcela del Catastro guarda cada apartamento: preguntar si importa.
- Los 53 min son de OSRM, sin tráfico ni carretera de montaña lenta: en la web, «unos 53 min» o «menos de una hora».
- El límite de la Reserva es el de OSM (relación 9714945); cuadra con la superficie oficial (−0,5 %), pero no se ha podido
  comparar con el WMS del MITECO (daba error). Si se quiere el oficial: la capa «Reservas de la Biosfera» del MITECO.

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/lugar-casa.py    # la casa (Catastro + PNOA + MDT05) → data/lugar-casa.json, ref/raw/lugar-casa-orto.jpg
python -I -X utf8 scripts/lugar-ruta.py    # OSRM + OSM + la Reserva → data/lugar-ruta.json, data/lugar-reserva.json
python -I -X utf8 scripts/lugar-datos.py   # alturas, ortofotos, edificios, vuelo, mapa → img/lugar/, data/lugar-escena.json, data/lugar-mapa.json
node scripts/lugar-prueba.mjs              # pruebas; --sin-navegador: solo las de Node
```

`scripts/lugar-comun.py` es el utillaje (de Mirador del Oso y Camín, con `orto_wms` nuevo). Coordenadas de la escena en
metros desde el centro de la casa: x al este, z al sur, y = cota del MDT. Alturas en PNG RGB: `(R·256 + G) / 10 − 100`.
