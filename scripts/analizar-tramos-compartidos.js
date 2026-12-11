// Importar módulos nativos de sistema de archivos, rutas, URL de ES modules y librería geoespacial Turf.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as turf from '@turf/turf';

// Resolver __filename y __dirname en entorno ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cargar el catálogo GeoJSON de rutas municipales
const rutasData = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../public/data/rutas_udla_uce.geojson'),
    'utf8'
  )
);

// Eliminar geometrías duplicadas conocidas de la ruta S19 por objectid
const rutas = rutasData.features.filter((ruta) => {
  const { base_id, objectid } = ruta.properties;
  return !(base_id === 'S19' && [316, 317].includes(objectid));
});

// Calcular la longitud total en kilómetros sumando cada geometría simple aplanada
function obtenerLongitud(geometria) {
  let longitud = 0;

  turf.flattenEach(turf.feature(geometria), (segmento) => {
    longitud += turf.length(segmento, { units: 'kilometers' });
  });

  return longitud;
}

// Calcular la longitud en kilómetros de los tramos superpuestos entre dos geometrías
function obtenerLongitudCompartida(geometriaA, geometriaB) {
  const compartidos = turf.lineOverlap(
    turf.feature(geometriaA),
    turf.feature(geometriaB),
    { tolerance: 0 }
  );

  let longitud = 0;

  for (const segmento of compartidos.features) {
    longitud += turf.length(segmento, { units: 'kilometers' });
  }

  return longitud;
}

console.log('RUTAS CARGADAS:', rutas.length);

// Almacenar parejas de rutas que comparten al menos un tramo geométrico
const resultados = [];

// Comparar cada par único de rutas sin repetir combinaciones inversas
for (let i = 0; i < rutas.length; i++) {
  for (let j = i + 1; j < rutas.length; j++) {
    const rutaA = rutas[i];
    const rutaB = rutas[j];

    const longitudA = obtenerLongitud(rutaA.geometry);
    const longitudB = obtenerLongitud(rutaB.geometry);

    const compartida = obtenerLongitudCompartida(
      rutaA.geometry,
      rutaB.geometry
    );

    // Registrar la pareja y calcular el porcentaje cubierto respecto a la ruta más corta
    if (compartida > 0) {
      resultados.push({
        ruta_a: rutaA.properties.base_id,
        sentido_a: rutaA.properties.sentido,
        ruta_b: rutaB.properties.base_id,
        sentido_b: rutaB.properties.sentido,
        kilometros_compartidos: Number(compartida.toFixed(3)),
        porcentaje_ruta_corta: Number(
          (compartida / Math.min(longitudA, longitudB) * 100).toFixed(2)
        ),
      });
    }
  }
}

// Ordenar las parejas de mayor a menor extensión compartida en kilómetros
resultados.sort(
  (a, b) => b.kilometros_compartidos - a.kilometros_compartidos
);

// Definir ruta de salida y exportar los resultados en formato JSON
const salida = path.join(
  __dirname,
  'tramos-compartidos.json'
);

fs.writeFileSync(
  salida,
  JSON.stringify(resultados, null, 2),
  'utf8'
);

// Imprimir resumen, top 20 en tabla y ruta del archivo generado
console.log('PAREJAS CON TRAMOS COMPARTIDOS:', resultados.length);
console.table(resultados.slice(0, 20));
console.log('Archivo generado:', salida);