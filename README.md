# Apartamentos Rurales Veredas · «Detrás del monte»

Propuesta de web para **Apartamentos Rurales Veredas** (A Rúa, Santalla, 33776 Santa Eulalia de Oscos, Asturias; registro
AR0849): una casa larga de piedra con tejado de pizarra en escama, bajo un monte de bosque, que fue de la Casona de los Pruida
y que compraron hace más de 50 años «Veredas» y su mujer. Dos apartamentos: **El Alpendre** (hasta 5, 60 m²) y **La
Madriguera** (hasta 3, 40 m², balcón a las montañas). No la han encargado. Una sola página (`index.html`) más legales y 404.
**En local, sin publicar y sin commits.** `noindex, nofollow` en todas las páginas, justo detrás del `<meta charset>`. Solo
castellano.

Encargo: `ENCARGO.md`. Datos: `ref/DATOS-VEREDAS.md` → `data/veredas.json` (lo que no está ahí, en
[`PENDIENTES.md`](PENDIENTES.md)). El 3D («Del monte al mar»), la casa comprobada en el Catastro y la ruta a la costa son del
agente Lugar 3D: sus notas, en [`LUGAR.md`](LUGAR.md).

## El concepto: «Detrás del monte»

**Su foto de la casa de día, hecha portada en capas** (`ref/origen/2021_06_P1070367-scaled.jpg`, 2560 × 1920, nitidez 0,50:
se sirve como mucho a su tamaño). Todas las capas en el mismo sistema de coordenadas: el de la foto con el cielo alargado
760 px hacia arriba (un lienzo de 2560 × 2680).

1. **El cielo**, en su capa: la foto lo traía QUEMADO (255, 255, 255 casi entero). Lo pinta el CSS: un degradado de día
   creíble (azul pálido arriba, casi blanco en el horizonte), en las mismas coordenadas. Así se alarga hacia arriba lo que
   pida el encuadre del móvil sin ampliar ni inventar foto.
2. **«Veredas»**, enorme, trazado en SVG (Funnel Display 800, `scripts/portada-titular.py`): entre el cielo y la cresta del
   monte. La cresta no es recta (es una loma: el pico a la izquierda y las laderas bajando), así que **cada letra va de pie y
   asoma lo mismo por detrás de los árboles que tiene delante**: su base sigue la cresta suavizada y las puntas de los pinos le
   tapan el pie (entre un 15 y un 30 % de cada letra, medido). El nombre queda en un arco suave, como la loma: una vereda que
   baja la ladera. Verde del rótulo del logo (#1F4A2C sobre el cielo: de 5,4 a 9,1:1). Se sirve como trazado: no espera a la
   letra. Dos composiciones: «ancho» (a lo ancho de la loma) y «alto» (más pequeño, sobre el pico, para el móvil).
3. **El monte y la casa**, recortados con canal alfa (`scripts/portada-preparar.py`): el cielo se separa por luz y
   saturación unido al borde de arriba; el borde (las puntas de los pinos, los cables) se afina con un filtro guiado y se
   «descontamina» (se le quita el blanco del cielo de detrás): sin halo sobre el cielo nuevo. Es el LCP: AVIF y WebP con alfa
   (y JPG ya puesto sobre el cielo) a cuatro anchos, y un recorte para el móvil (x de 200 a 1560) que pesa cuatro veces menos.

**La foto, preparada antes** (`portada-preparar.py`): niveles comunes, la dominante amarilla de la tarde un 25 % hacia el
neutro, una S muy floja y la saturación al 93 %. **La matrícula del coche gris, pixelada** (bloques de 9 px y un desenfoque).
El coche se queda: quitarlo deja la calle y el muro rehechos a mano a 2560 px y no queda limpio; en el móvil queda fuera del
encuadre y en las pantallas apaisadas, pequeño en la esquina de la casa.

**El gesto** (`js/portada.js`): con el ratón, las capas se mueven a distinta profundidad con muelle (el monte y la casa ±14 px,
están cerca; las letras ±6 px, están detrás; el cielo, nada): las letras parecen asomar por detrás del monte. Con el dedo,
arrastrar en horizontal; al soltar, vuelven (`touch-action: pan-y`: el scroll vertical sigue siendo de la página; nunca
giroscopio). **Al llegar**, «Veredas» sube desde detrás del monte en cuanto el monte está pintado (animación CSS con un retraso
de seguridad de 2,6 s por si el JS no llega). **Al bajar**, las letras se hunden detrás del monte (en el primer 55 % de
pantalla) y aparece la casa entera.
**Sin JS o con movimiento reducido**: la foto compuesta quieta, el titular legible y nada oculto.

**Del día a la noche a lo largo de la página** (densidad «Anochecer»): cada sección pinta su tramo de cielo, del día
(#EDF3F3) a la tarde, el ocaso, el rosa y el lila de su foto del anochecer (medidos: rosa #C272A2, violeta #926696), muy
pálidos y siempre con la tinta oscura; y la **cabecera** (la capa que cambia) toma el tono del tramo que tiene debajo. Con
mesura: la web no se oscurece a la mitad; solo el pie es de noche. Contraste comprobado en cada tramo (`scripts/paleta.mjs`).

**El objeto se completa en el pie** (PLIEGO §5 bis): **la misma casa al anochecer** (su foto `2025_10_contacto_veredas_santalla1`,
blanda: a 1020 px como mucho y vista a 760 o menos, nunca a pantalla completa), con la farola encendida, el cielo rosa y
violeta y **«Veredas» asomando detrás del monte ya negro**, en claro (`scripts/pie-noche.py`). Lo que la portada abrió de día,
el pie lo cierra de noche.

Lectura de diseño (`design-taste-frontend`): web de alojamiento rural para parejas, familias y amigos que deciden y reservan,
con el lenguaje de su casa (piedra, pizarra en escama, madera) y de su logo, portada fotográfica en capas y el día que se hace
noche. Diales **7 / 5 / 4**. Tema claro de principio a fin (cambian los tonos del cielo, no la tinta) y el pie de noche. Una
escala de esquinas: 8 px. Sin GSAP ni Lenis.

### La pizarra en escama

El detalle propio, sin abusar: **el foco del teclado tiene la forma de una escama del tejado** (recta arriba, redonda abajo:
`#foco-escama`, lo coloca `main.js`; el contorno de 2 px queda debajo por si acaso), una fila de escamas como separador antes de
«Lo que tienen» y el alero de escamas en el borde de arriba del pie de noche.

### Las letras (autoalojadas en `fuentes/`, SIL OFL; `scripts/fuentes.py`)

- **Funnel Display** (300–800): «Veredas», títulos y cifras grandes. Grotesca de 2024 con cortes rectos en las curvas.
- **Funnel Sans** (300–800, redonda y cursiva): el texto, botones y datos. La misma familia: una sola voz.

Las dos tienen €, ñ, tildes, ¡ ¿ « », el signo menos y cifras tabulares. Ninguna estaba en la cartera (2026-11-30).

### Los colores (`css/base.css`; `node scripts/paleta.mjs`: 96 parejas, todas llegan)

| Uso | Color |
|---|---|
| Verde del rótulo del logo (medido): botones, «−10 %», marca | `#175427` |
| Marrón de la ardilla (medido): cifras grandes | `#412A17` |
| Tinta / secundario | `#16201B` · `#48534D` |
| Tramos del cielo: día · mediodía · tarde · ocaso · rosa · lila · anochecer | `#EDF3F3` · `#F0F2EF` · `#F5EFEC` · `#F5EAEC` · `#F2E7EE` · `#ECE5F1` · `#E5DEEE` |
| La noche (pie): fondo / texto / enlaces | `#151227` · `#F3EEF8` · `#F4BCDB` |
| Pizarra del tejado (filetes, escamas, iconos de normas) · piedra · madera | `#46505E` · `#7E7164` · `#6B4A2E` |
| Amarillo de sus interiores: solo la raya de temporada alta del calendario | `#E3A33A` |
| Violeta del anochecer, oscurecido para texto (avisos del simulador, el lado del mar) | `#6E4A86` |
| «Veredas» de la portada / del pie | `#1F4A2C` / `#F6E4EF` |

Ningún texto se apaga con opacidad.

## Las secciones

1. **Portada** «Detrás del monte». Debajo, corto: «Dos apartamentos rurales en Santalla, Los Oscos», la Reserva de la
   Biosfera y «Ver fechas» y «Llamar».
2. **La casa de Veredas**: la Casona de los Pruida, Veredas y su mujer hace más de 50 años, tres generaciones; cifras grandes
   (2 apartamentos, 8 plazas, +50 años); la recepción con el letrero tallado; Santalla Capital del Turismo Rural 2024 y Los
   Oscos Pueblo Ejemplar 2016 con su «selfie real» (sin foto). Sin nota de opiniones.
3. **El Alpendre y La Madriguera**, cada uno con su carácter: su placa tallada como foto, cifras grandes, lo propio
   (Alpendre: patio y barbacoa, dos dormitorios, pared de pizarra; Madriguera: balcón, ventanal en esquina, lavadora), galería
   por estancias (índice que marca la que se ve, fotos sin marco a la misma altura, visor por nombre) y «Ver fechas» con ese
   apartamento elegido. El Alpendre con la foto a la derecha; La Madriguera al revés, con el ventanal más ancho, el texto en
   columna estrecha y las cifras en dos por dos. Luego **«¿Cuál es el vuestro?»**: pareja, familia, amigos, de 6 a 8.
4. **Lo que tienen** (diez fichas con icono y detalle; la cocina y la calefacción, más grandes; la lavadora, «solo en La
   Madriguera») y **las condiciones, claras**: entrada 17:00 a 0:00 avisando 30 min antes, salida 8:00 a 12:00 y el teléfono
   de llaves aparte; documento, menores, parque cuna desde 10 €, no fumar, sin fiestas, silencio de 23:00 a 9:00 y sin
   mascotas. Nunca tira de viñetas.
5. **Del monte al mar** (`#lugar`, Lugar 3D). Texto de la Web con las cifras de `data/lugar-ruta.json` (mientras no esté, las
   de OSRM de «¿Monte o mar?»: una sola cifra en toda la web). Respaldo: la ruta con sus hitos (si los hay) o una frase.
6. **¿Monte o mar?** (`js/plan.js`): dos lados, **el monte** (Los Oscos: piscina, casa natal de Sargadelos, Mazonovo, La
   Seimeira, La Coba, Ferreira, Villanueva, Palacio de Mon, Salime, Grandas, A Fonsagrada; la Ruta con Arte, «por confirmar»:
   no está en OSM) y **el mar** (Anguileiro en Tapia, La Mexota, Penarronda, Las Catedrales con su reserva oficial). Cada sitio
   con minutos y km **medidos** (OSRM desde la casa) y su enlace a Google Maps. Encima, el **pronóstico real** de 4 días en
   Santalla y en Tapia (Open-Meteo, CC BY 4.0, citado): eliges el día y cada lado dice su cielo, máxima, mínima y lluvia, con una
   frase que sale de los datos («Mañana: en Santalla, 90 % de lluvia; en la costa, 10 %. Día de mar.»). Sin red: solo
   distancias. Sin JS: las dos tablas.
7. **Reservar** (`js/reserva.js`): el **−10 % por reservar directo** bien grande, y el **simulador**, marcado con la frase del
   encargo: los dos apartamentos, calendario de dos meses con ocupados de ejemplo, personas (Madriguera 1–3, Alpendre 1–5),
   precios de ejemplo (75 y 110 €), temporada alta +20 % (julio, agosto, Semana Santa y puentes; supuesto), mínimo 2 noches
   (supuesto), parque cuna desde 10 € y el total con el −10 % frente al precio sin él. Al terminar: llamar, WhatsApp y correo
   con todo escrito. No pide ni guarda nada.
8. **Cómo llegar**: desde Oviedo, Lugo y la costa (Ribadeo), con los tiempos y carreteras de OSRM; teléfonos, correo, y el mapa
   de Google solo al pulsar. **Pie de noche**: la casa al anochecer, dónde, reservas, llaves, redes (Facebook, Instagram,
   TikTok), el logo blanco tal cual, AR0849 y «[titular por confirmar]».

Legales (`scripts/legales.mjs`) con «[titular por confirmar]». 404 de noche: «Esta vereda no lleva a ningún sitio».

## Datos (cómo se rehacen)

```
python -I -X utf8 scripts/portada-preparar.py   # 1. gradar, pixelar la matrícula, separar el cielo → ref/raw/portada/monte.png (--ver)
python -I -X utf8 scripts/portada-titular.py    # 2. «Veredas» trazado → partes/portada-titular.html, data/portada.json (--ver)
node scripts/portada-exportar.mjs               # 3. tamaños AVIF/WebP/JPG → img/portada/ (sharp)
python -I -X utf8 scripts/pie-noche.py          # la casa de noche con «Veredas» → img/noche/ (--ver)
python -I -X utf8 scripts/fuentes.py            # letras → fuentes/ y css/fuentes.css
python -I -X utf8 scripts/fotos.py              # fotos → img/fotos/ (WebP y JPG a su ancho, 1600 como mucho) + fotos.json
python -I -X utf8 scripts/marca.py              # logos (tal cual, sin margen), favicons, manifest, img/og.jpg
node scripts/iconos.mjs                         # Phosphor «light» (MIT) → partes/iconos.html
node scripts/plan-buscar.mjs                    # búsqueda de los sitios en OSM (solo para fijar sus ids)
node scripts/plan-rutas.mjs                     # OSRM desde data/lugar-casa.json → data/plan.json
node scripts/legales.mjs                        # *.src.html de las legales y el 404
node scripts/paleta.mjs                         # contraste WCAG + APCA en cada tramo (sale con 1 si algo no llega)
node construir.mjs                              # partes + datos → *.html; versionar.mjs pone ?v=<huella>
node verificar.mjs                              # Playwright, puerto 9021 (PUERTO=… si está ocupado)
```

Los másteres de la portada (PNG de 2560 px) van en `ref/raw/portada/` (al `.gitignore`). Si se cambia un parámetro de la
preparación: 1 → 2 → 3, y `marca.py` (la og sale de los mismos másteres). Si cambia la letra o el encuadre del móvil
(`ALTO_X0`, `ALTO_W` en `portada-titular.py`), hay que tocar también `--l-x` del móvil en `css/estilos.css`.

- **Las fotos**, cada una mirada antes de asignarla (las notas, dentro de `scripts/fotos.py`): el álbum viejo de su web
  (`EL-ALPENDRE-1…20`, `La-Madriguera-21…29`) dice de qué apartamento es cada una; los duplicados (con y sin `-1`, y las de
  2560 de La Madriguera, que son las mismas que las de 1600 pero más blandas) se quitan. Ninguna se ve por encima de su tamaño:
  cada `<img>` lleva su ancho real en `--nat`. Gradación común: un 28 % del naranja fuera, sin enfriarlas.
- **Distancias: solo OSRM y OSM**, desde la casa de `data/lugar-casa.json`. Si Lugar la cambia o escribe
  `data/lugar-ruta.json`: `node scripts/plan-rutas.mjs && node construir.mjs` (Las Catedrales toma entonces sus cifras).

## Módulos y contrato con Lugar 3D

| Módulo | Agente | Hueco | Ficheros |
|---|---|---|---|
| `portada` | Web | `.portada__escena[data-modulo="portada"]` (respaldo: la foto compuesta) | `js/portada.js` |
| `lugar` | Lugar 3D | `#lugar [data-modulo="lugar"]` (respaldo de la Web) | `js/lugar.js`, `js/lugar/`, `css/lugar.css`, `img/lugar/`, `data/lugar*.json` |
| `plan` | Web | `[data-modulo="plan"]` (respaldo: las dos tablas) | `js/plan.js` |
| `reserva` | Web | `[data-modulo="reserva"]` (respaldo: los dos apartamentos y los teléfonos) | `js/reserva.js` |

`Veredas.<mod>.montar(el, { movimiento, densidad, webgl })` → `{ destruir() }`. `main.js` monta la portada al cargar y el resto
al acercarse (900 px); si un módulo falla, vuelve su respaldo. `js/ahora.js` va el primero: `Veredas.ahora()` con `?fecha=` y
`?hora=`. Eventos: `veredas:resize` (resizes de verdad, no la barra del móvil) y `veredas:densidad`. La Web no carga Three.js.
`#lugar` es clara (el ocaso): Lugar lee las mismas variables de texto que el resto. Puerto de la Web: **9021**.

## Mando de densidades (solo con `?revision`)

`index.html?revision` enseña «Versión: **Anochecer** / **Pizarra**» abajo a la izquierda (se aparta mientras está el aviso de
cookies). Sin `?revision` no existe. No guarda nada en el navegador (va en la dirección: `&densidad=sobria`).

- **Anochecer** (cargada): el paso del día a la noche en los fondos y la cabecera, y las escamas.
- **Pizarra** (sobria): un solo tono de pizarra clara en toda la página, sin escamas sueltas, y **añade** la tabla «Los dos, de
  un vistazo». La portada en capas, el gesto y el pie de noche se quedan.

### Receta de borrado (antes de enseñársela al cliente como web suya)

1. `partes/cabeza.html`: borrar desde `// MANDO DE MAQUETA` hasta `// fin del MANDO DE MAQUETA`.
2. `partes/pie.html`: borrar desde `<!-- MANDO DE MAQUETA` hasta `<!-- fin del MANDO DE MAQUETA -->`.
3. `js/main.js`: borrar el bloque `/* ============ 11. MANDO DE MAQUETA` … `/* fin del MANDO DE MAQUETA */`.
4. `css/estilos.css`: borrar desde `/* ============ MANDO DE MAQUETA` hasta `/* fin del MANDO DE MAQUETA */`.
5. `node construir.mjs && node verificar.mjs` (el bloque 1 comprueba esta receta sobre copias en memoria).

## Nivel (§5 bis) y «no repetir» (§3 bis)

- **Fórmula rota**: sin cortina, sin pila sticky, sin marquesina, sin cursor propio, sin letra a letra, sin botones
  magnéticos, sin GSAP ni Lenis. **Pieza propia**: el nombre de la casa detrás de SU monte, letra a letra sobre la cresta, que
  asoma al llegar y se hunde al bajar; y «¿Monte o mar?» con el tiempo real de los dos lados.
- **Gesto táctil del hero**: arrastrar en horizontal mueve las capas con muelle; en vertical, la página baja.
- **El objeto se completa en el pie**: la misma casa y el mismo nombre detrás del monte, de noche.
- **Foco con la forma del motivo**: la escama de pizarra.
- **Menú §5 bis**: el rótulo del hero servido como trazado SVG, y un dato real en vivo (el tiempo de Open-Meteo; si falla, se
  oculta).
- **No repetir** (Casa Freixe, Ahío y las asturianas): ni logo hecho árbol ni ardilla animada, ni estaciones, ni rutas de
  senderismo dibujadas, ni lista que mueve un mapa, ni perfil de desnivel, ni niebla, ni linterna, ni río de oro, ni regla de
  km, bandas de color, horizonte-brújula, ventanas que se abren, fachada por plantas, reflejos, placas como rótulo de índice,
  360° ni marea.

`node ../plantillas-negocios-web/scripts/repeticion.mjs ../apartamentos-veredas-oscos-web` (2026-11-30): en las últimas diez
webs no domina ninguna pieza; «apartamentos-veredas-oscos-web usa: ninguna del kit» → **Repite 0 de las dominantes (tope 2).**
Apunta el fondo `#EDF3F3` en la columna «crema + acento chillón», pero es el azul verdoso muy pálido del cielo de día, no crema,
y no hay acento chillón (el acento es el verde oscuro del logo).

## Rendimiento

Medido el 2026-11-30 en `verificar.mjs` (bloque 11: 412×915, DPR 2,6, CPU ×4, 4G lenta 1,6 Mb/s y 150 ms, el texto servido
con gzip como en GitHub Pages, 3D vacío, con movimiento):

- **LCP 2,17 s** (en otra pasada, 1,95 s): el LCP es el monte con la casa (`alto-1360.avif`, 119 KB), pintado a la vez.
  **CLS 0.** Tareas largas al cargar: 191 y 90 ms (con la CPU ×4). **INP sin medir.**
- Al bajar por la portada, con la CPU ×4: mediana 33,7 ms y p90 39,9 ms por paso de scroll (dos fotogramas).

- El monte (el LCP) no espera a letras ni a JS: `<picture>` con AVIF/WebP/JPG, `fetchpriority="high"` y precarga con las mismas
  condiciones (`max-aspect-ratio: 62/100` para el móvil, solo `vw` en `sizes`). En el móvil baja el recorte «alto».
- El cielo es CSS (0 bytes) y el titular, un trazado SVG en el HTML.
- Al bajar, solo `transform` de dos capas, con un rAF por fotograma de scroll. Sin canvas en la portada.

## Verificación

`node verificar.mjs` (puerto 9021): doce bloques (archivos, textos, fotos y contrato; la portada quieta a seis tamaños con las
capas alineadas; casa, apartamentos, galería y visor; mapa y cookies; el hueco del 3D sin pintar WebGL; «¿Monte o mar?» con un
pronóstico falso y sin red; el simulador; móvil; sin JS, legales y 404; foco y mando; rendimiento; y, con movimiento, las letras
que asoman, el gesto con ratón y dedo, el hundirse al bajar, los tonos de la cabecera y la recarga).

**Resultado (2026-11-30, una pasada completa): 180 bien, 0 mal** (`ref/raw/verificar-final.log`). Antes, por bloques, salieron y
se arreglaron: «Ver fechas» no cabía en la primera pantalla a 360×640 (la escena del móvil ahora se recorta por abajo en
pantallas bajas), el puente del 1 de mayo caía en el 1 de abril (meses mal contados) y dos comprobaciones mal escritas.

## Qué mirar en Chrome

**Nadie ha visto la web pintada**: las pruebas miden comportamiento, no aspecto (sin capturas, por las reglas del PC). Lo único
mirado a ojo: la gradación y el recorte del cielo a tamaño completo (recortes 1:1), la composición de «Veredas» sobre los
másteres (apaisada y móvil), la foto de noche con el nombre y la imagen og.

1. **La portada** a 1280×800, 1440×900 y en el móvil: que «Veredas» se lea entero y que el arco sobre la loma guste (si no,
   `portada-titular.py` admite la base recta); que no haya halo en las puntas de los pinos; el bloque de texto blanco sobre el
   bosque (el velo de abajo a la izquierda).
2. **El gesto y el asomar**: mover el ratón; al cargar, las letras suben desde detrás del monte; al bajar, se hunden.
3. **Del día a la noche**: bajar despacio y ver si el cambio de tono es de verdad «con mesura» (los colores, en `base.css`).
4. **Los apartamentos**: las dos composiciones, las placas, la galería y el visor.
5. **¿Monte o mar?**: el tiempo real (hoy no se ha probado contra Open-Meteo de verdad, solo con datos falsos).
6. **Reservar**: elegir fechas en los dos, la cuna y los botones de WhatsApp y correo.
7. `?revision` → **Pizarra**. Y el **foco** con Tab (la escama).

## Decisiones tomadas (y por qué)

- **El arco de «Veredas»**: la cresta es una loma; con la base recta las letras del centro se hundían la mitad y las de los
  lados flotaban. Ver «Qué mirar».
- **El cielo en CSS**: el de la foto está quemado; uno nuevo y suave es más creíble que el blanco y deja alargar el encuadre.
- **El coche se queda** (con la matrícula pixelada): quitarlo no queda limpio a tamaño completo.
- **Sin la bañera** en las fotos de El Alpendre (su ficha dice ducha), ni el baño de techo inclinado, ni el reformado de 2022:
  a PENDIENTES.
- **Las fotos de paisaje**: solo una suya (el río, `Oscos-82`), en reserva; el paisaje lo ponen la portada, el pie y el 3D. Las
  de otras fuentes y las de origen sin confirmar (bellotas de la Ruta con Arte, Seimeira, senderista), fuera.
- **Sin control de paleta ni modo oscuro del sistema**: la marca es su logo y su casa (el PLIEGO lo pide en plantillas
  ficticias); el día y la noche ya son el tema de la página.
- **Los tiempos de Las Catedrales**: los de Lugar si están (`data/lugar-ruta.json`); si no, los de OSRM de «¿Monte o mar?».
