// Busca en OpenStreetMap (Overpass, con espejos) los sitios de «¿Monte o mar?» para fijar sus ids en
// scripts/plan-rutas.mjs. Solo se usa para eso: imprime candidatos (tipo/id, nombre, etiquetas, coordenadas).
//   node scripts/plan-buscar.mjs
import { overpass } from './plan-util.mjs';
const BB = '(43.05,-7.40,43.60,-6.70)';
const q = `[out:json][timeout:150];(
  nwr["name"~"Ruta con Arte|Coba|Seimeira|Pumares|Ferreira|Sargadelos|Mazonovo|Mazo|Monasterio|Palacio de Mon|Salime|Anguileiro|Mexota|Penarronda|Catedrales|Augasantas|Piscina",i]${BB};
  nwr["ref"~"PR-AS ?(153|116)"]${BB};
  nwr["leisure"="swimming_pool"]["access"!="private"](43.23,-7.06,43.29,-6.99);
  node["place"~"town|village"]["name"~"^(Santa Eulalia de Oscos|Santalla|Villanueva de Oscos|San Martín de Oscos|Grandas de Salime|A Fonsagrada|Fonsagrada|Tapia de Casariego|Ribadeo|Castropol|Vegadeo|Oviedo|Lugo)$"]${BB};
);out center tags;`;
const j = await overpass(q);
for (const e of j.elements) {
  const t = e.tags || {};
  const c = e.lat ? [e.lat, e.lon] : e.center ? [e.center.lat, e.center.lon] : [];
  console.log(`${e.type}/${e.id}`.padEnd(20), (t.name || '').slice(0, 50).padEnd(52), [t.place, t.tourism, t.amenity, t.leisure, t.natural, t.historic, t.route, t.ref, t.waterway, t.building].filter(Boolean).join(',').slice(0, 40).padEnd(42), c.map((v) => v.toFixed(5)).join(','));
}
