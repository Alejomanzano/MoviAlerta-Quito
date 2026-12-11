// Importar módulos nativos de sistema de archivos, rutas, URL de ES modules y librería geoespacial Turf.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as turf from '@turf/turf';

// Resolver __filename y __dirname en entorno ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cargar el catálogo GeoJSON de rutas municipales
const data = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../public/data/rutas_udla_uce.geojson'),
    'utf8'
  )
);

// Localizar la geometría de la ruta S4 en sentido "ida"
const rutaS4 = data.features.find(
  (r) => r.properties.base_id === 'S4' &&
         r.properties.sentido === 'ida'
);

// Localizar la geometría de la ruta S19 (objectid 314) en sentido "ida"
const rutaS19 = data.features.find(
  (r) => r.properties.base_id === 'S19' &&
         r.properties.sentido === 'ida' &&
         r.properties.objectid === 314
);

// Validar que ambas geometrías existan antes de ejecutar el análisis espacial
if (!rutaS4 || !rutaS19) {
  throw new Error('No se encontraron las geometrías solicitadas');
}

// Calcular los segmentos lineales superpuestos entre las rutas S4 y S19
const compartidos = turf.lineOverlap(
  rutaS4,
  rutaS19,
  { tolerance: 0 }
);

// Construir una FeatureCollection combinando ambos recorridos completos y los tramos compartidos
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

// Definir la ruta de salida y exportar el GeoJSON resultante
const salida = path.join(
  __dirname,
  'comparacion-s4-s19.geojson'
);

fs.writeFileSync(
  salida,
  JSON.stringify(resultado, null, 2),
  'utf8'
);

// Mostrar en consola la ruta del archivo generado y la cantidad de segmentos compartidos
console.log('Archivo generado:', salida);
console.log('Segmentos compartidos:', compartidos.features.length);