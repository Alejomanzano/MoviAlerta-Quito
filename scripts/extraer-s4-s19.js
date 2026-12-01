
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as turf from '@turf/turf';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const data = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../public/data/rutas_udla_uce.geojson'),
    'utf8'
  )
);

const rutaS4 = data.features.find(
  (r) => r.properties.base_id === 'S4' &&
         r.properties.sentido === 'ida'
);

const rutaS19 = data.features.find(
  (r) => r.properties.base_id === 'S19' &&
         r.properties.sentido === 'ida' &&
         r.properties.objectid === 314
);

if (!rutaS4 || !rutaS19) {
  throw new Error('No se encontraron las geometrías solicitadas');
}

const compartidos = turf.lineOverlap(
  rutaS4,
  rutaS19,
  { tolerance: 0 }
);

const resultado = turf.featureCollection([
  turf.feature(
    rutaS4.geometry,
    { ruta: 'S4', sentido: 'ida', tipo: 'recorrido_completo' }
  ),
  turf.feature(
    rutaS19.geometry,
    { ruta: 'S19', sentido: 'ida', tipo: 'recorrido_completo' }
  ),
  ...compartidos.features.map((segmento) =>
    turf.feature(
      segmento.geometry,
      { tipo: 'tramo_compartido', rutas: 'S4-S19' }
    )
  )
]);

const salida = path.join(
  __dirname,
  'comparacion-s4-s19.geojson'
);

fs.writeFileSync(
  salida,
  JSON.stringify(resultado, null, 2),
  'utf8'
);

console.log('Archivo generado:', salida);
console.log('Segmentos compartidos:', compartidos.features.length);
