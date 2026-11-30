// «¿Monte o mar?» y «Cómo llegar»: kilómetros y minutos REALES desde la casa. Nada a ojo ni copiado de su web.
//   node scripts/plan-rutas.mjs   → data/plan.json (y la respuesta entera en ref/raw/plan-rutas.json)
// - La casa: data/lugar-casa.json (Lugar 3D, comprobada en el Catastro y la ortofoto). Sin ese fichero, no se mide.
// - Coche: OSRM (router.project-osrm.org). A pie, solo lo que está a menos de 4 km en línea recta: OSRM de
//   routing.openstreetmap.de (perfil foot). User-Agent genérico, sin datos personales. © colaboradores de OpenStreetMap (ODbL).
// - Los sitios son los que anuncia su web, buscados en OSM (scripts/plan-buscar.mjs y consultas a mano, 2026-11-30) y fijados
//   aquí por su id. Lo que no está en OSM no se mide: la Ruta con Arte (no hay nada con ese nombre) va «por confirmar».
//   El Anguileiro no tiene nombre en OSM: se mide hasta Tapia de Casariego (la playa está en el pueblo) y se dice así.
//   La Seimeira (PR-AS 116) sale de Pumares: se mide hasta Pumares. La Coba (PR-AS 153): hasta su panel de salida.
// - Las Catedrales: si Lugar 3D ya ha escrito data/lugar-ruta.json, sus km y minutos mandan (las mismas cifras en toda la web).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { overpass, dormir, hav, UA } from './plan-util.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const L = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/lugar-casa.json'), 'utf8'));
const CASA = { lat: L.lat, lon: L.lon, fuente: 'data/lugar-casa.json (Lugar 3D: Catastro ' + (L.catastro || '') + ')' };

// lado: monte | mar | llegar ; maps: búsqueda de Google Maps del sitio (enlace en la web)
const SITIOS = [
  { id: 'piscina', lado: 'monte', nombre: 'Piscina municipal', que: 'La de Santa Eulalia, en el pueblo', osm: 'way/98634712', icono: 'piscina' },
  { id: 'sargadelos', lado: 'monte', nombre: 'Casa natal del Marqués de Sargadelos', que: 'Museo en Ferreirela de Baxo, la casa donde nació Antonio Raimundo Ibáñez', osm: 'way/509506861', icono: 'museo' },
  { id: 'mazonovo', lado: 'monte', nombre: 'Mazonovo', que: 'El mazo de agua que aún golpea el hierro: conjunto etnográfico', osm: 'node/9168136537', icono: 'mazo' },
  { id: 'seimeira', lado: 'monte', nombre: 'La Seimeira (PR-AS 116)', que: 'La ruta sale de Pumares y sube por el río Agüeira hasta la cascada', osm: 'node/1137818573', destino: 'Pumares', icono: 'cascada' },
  { id: 'coba', lado: 'monte', nombre: 'Ruta de La Coba (PR-AS 153)', que: 'El pasado minero del concejo y la roca de A Coba; sale de su panel, junto a Ferreira', osm: 'node/11007751505', icono: 'ruta' },
  { id: 'ferreira', lado: 'monte', nombre: 'Área recreativa de Ferreira', que: 'Zona de baño y canoas en el río', osm: 'relation/6699114', icono: 'rio' },
  { id: 'villanueva', lado: 'monte', nombre: 'Monasterio de Villanueva de Oscos', que: 'Santa María de Villanueva, monasterio del siglo XII', osm: 'relation/13642290', icono: 'iglesia' },
  { id: 'mon', lado: 'monte', nombre: 'Palacio de Mon (San Martín de Oscos)', que: 'Casa señorial de San Martín de Oscos', osm: 'way/1436720740', icono: 'palacio' },
  { id: 'salime', lado: 'monte', nombre: 'Presa de Salime', que: 'El embalse del Navia y su presa, camino de Grandas', osm: 'way/89754799', icono: 'presa' },
  { id: 'grandas', lado: 'monte', nombre: 'Grandas de Salime', que: 'La villa y su Museo Etnográfico', osm: 'node/209249537', icono: 'pueblo' },
  { id: 'fonsagrada', lado: 'monte', nombre: 'A Fonsagrada', que: 'Ya en Lugo, la villa más alta del Camino Primitivo', osm: 'node/828410655', icono: 'pueblo' },
  { id: 'tapia', lado: 'mar', nombre: 'Anguileiro, en Tapia de Casariego', que: 'La playa del pueblo (medido hasta Tapia: OSM no le pone nombre)', osm: 'node/534368588', icono: 'ola' },
  { id: 'mexota', lado: 'mar', nombre: 'Playa de La Mexota', que: 'Entre Tapia y Castropol', osm: 'way/1219684703', icono: 'ola' },
  { id: 'penarronda', lado: 'mar', nombre: 'Playa de Penarronda', que: 'Castropol: arenal largo con dunas', osm: 'way/42731080', icono: 'ola' },
  { id: 'catedrales', lado: 'mar', nombre: 'Playa de las Catedrales', que: 'Ribadeo: los arcos se ven con la marea baja; en verano y Semana Santa, con reserva oficial', osm: 'relation/5484102', icono: 'arco', reserva: 'https://ascatedrais.xunta.gal/monatr/inicio?lang=es' },
];
const SIN_OSM = [{ id: 'rutaconarte', lado: 'monte', nombre: 'Ruta con Arte', que: 'Esculturas en el bosque, como las bellotas gigantes. El punto de salida, por confirmar (no está en OpenStreetMap).', icono: 'ruta' }];
const LLEGAR = [
  { id: 'oviedo', nombre: 'Oviedo', osm: 'node/493395619' },
  { id: 'lugo', nombre: 'Lugo', q: 'node["place"="city"]["name"="Lugo"](42.95,-7.6,43.05,-7.5);' },
  { id: 'ribadeo', nombre: 'Ribadeo', osm: 'node/127766530' },
];

async function ruta(a, b, modo, intentos = 5) {
  const base = modo === 'pie' ? 'https://routing.openstreetmap.de/routed-foot/route/v1/driving/' : 'https://router.project-osrm.org/route/v1/driving/';
  const url = `${base}${a.lon},${a.lat};${b.lon},${b.lat}?overview=false&steps=true&alternatives=false`;
  for (let i = 0; i < intentos; i++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) });
      if (r.ok) { const j = await r.json(); if (j.code === 'Ok') return j; }
    } catch (e) { /* reintenta */ }
    await dormir(2500 * (i + 1));
  }
  throw new Error('OSRM falla ' + url);
}
function resumen(j, modo) {
  const r = j.routes[0];
  const carreteras = [];
  for (const leg of r.legs) for (const s of leg.steps) {
    const ref = (s.ref || '').split(';')[0].trim();
    if (modo === 'coche' && ref && s.distance > 1500 && !carreteras.includes(ref)) carreteras.push(ref);
  }
  const o = { km: +(r.distance / 1000).toFixed(1), minutos: Math.max(1, Math.round(r.duration / 60)), snap_destino_m: Math.round(j.waypoints[1].distance) };
  if (modo === 'coche') o.carreteras = carreteras;
  return o;
}

const ids = { node: new Set(), way: new Set(), relation: new Set() };
for (const s of [...SITIOS, ...LLEGAR]) if (s.osm) { const [t, i] = s.osm.split('/'); ids[t].add(i); }
const q = '[out:json][timeout:90];(' + Object.entries(ids).filter(([, v]) => v.size).map(([t, v]) => `${t}(id:${[...v].join(',')});`).join('') + LLEGAR.filter((l) => l.q).map((l) => l.q).join('') + ');out center tags;';
const J = await overpass(q);
const porId = new Map(J.elements.map((e) => [`${e.type}/${e.id}`, e]));
const punto = (e) => (Number.isFinite(e.lat) ? { lat: e.lat, lon: e.lon } : { lat: e.center.lat, lon: e.center.lon });
const r5 = (v) => Math.round(v * 1e5) / 1e5;
let LR = null;
try { LR = JSON.parse(fs.readFileSync(path.join(RAIZ, 'data/lugar-ruta.json'), 'utf8')); } catch (e) { /* aún no está */ }

const salida = {
  fuente: 'OSRM sobre © colaboradores de OpenStreetMap (ODbL): coche en router.project-osrm.org; a pie en routing.openstreetmap.de',
  fecha: new Date().toISOString().slice(0, 10),
  nota: 'Tiempos de OSRM sin tráfico ni paradas: orientativos. snap_destino_m = distancia del sitio al camino donde acaba la ruta.',
  casa: CASA,
  sitios: [],
  sin_osm: SIN_OSM,
  llegar: {},
};
for (const s of SITIOS) {
  const d = { id: s.id, lado: s.lado, nombre: s.nombre, que: s.que, icono: s.icono, osm: s.osm };
  if (s.destino) d.destino = s.destino;
  if (s.reserva) d.reserva = s.reserva;
  try {
    const e = porId.get(s.osm);
    if (!e) throw new Error('no está en OSM: ' + s.osm);
    const pt = punto(e);
    Object.assign(d, { osm_nombre: e.tags && (e.tags['name:es'] || e.tags.name), lat: r5(pt.lat), lon: r5(pt.lon) });
    d.recta_km = +(hav(CASA, d) / 1000).toFixed(1);
    d.coche = resumen(await ruta(CASA, pt, 'coche'), 'coche');
    await dormir(1100);
    if (d.recta_km < 4) { d.pie = resumen(await ruta(CASA, pt, 'pie'), 'pie'); await dormir(1100); }
    if (s.id === 'catedrales' && LR && LR.km && LR.minutos) { d.coche_osrm_propio = d.coche; d.coche = { ...d.coche, km: LR.km, minutos: LR.minutos, de: 'data/lugar-ruta.json' }; }
  } catch (er) { d.error = er.message; }
  salida.sitios.push(d);
  console.log(s.id.padEnd(12), '| recta', d.recta_km, '| coche', d.coche && `${d.coche.km} km ${d.coche.minutos} min ${(d.coche.carreteras || []).join('>')}`, '| pie', d.pie ? `${d.pie.km} km ${d.pie.minutos} min` : '-', d.error || '');
}
for (const l of LLEGAR) {
  try {
    const e = l.osm ? porId.get(l.osm) : J.elements.find((x) => x.tags && x.tags.name === l.nombre && x.tags.place === 'city');
    if (!e) throw new Error('no está: ' + l.nombre);
    const pt = punto(e);
    const j = await ruta(pt, CASA, 'coche');
    const r = resumen(j, 'coche');
    salida.llegar[l.id] = { nombre: l.nombre, lat: r5(pt.lat), lon: r5(pt.lon), ...r };
    console.log('desde', l.nombre, r.km, 'km', r.minutos, 'min', r.carreteras.join(' > '));
    await dormir(1100);
  } catch (er) { salida.llegar[l.id] = { nombre: l.nombre, error: er.message }; console.error(l.nombre, er.message); }
}
fs.mkdirSync(path.join(RAIZ, 'ref/raw'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'ref/raw/plan-rutas.json'), JSON.stringify(salida, null, 1));
fs.writeFileSync(path.join(RAIZ, 'data/plan.json'), JSON.stringify(salida, null, 1));
console.log('→ data/plan.json · casa:', CASA.fuente);
