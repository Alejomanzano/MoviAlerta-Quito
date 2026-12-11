// Importar módulo nativo del sistema de archivos y librería geoespacial Turf.js
import fs from 'node:fs';
import * as turf from '@turf/turf';

// Cargar el GeoJSON de comparación entre rutas S4 y S19
const comparacion = JSON.parse(
  fs.readFileSync('./scripts/comparacion-s4-s19.geojson', 'utf8')
);

// Filtrar únicamente los elementos clasificados como tramos compartidos
const segmentos = comparacion.features.filter(
  (f) => f.properties.tipo === 'tramo_compartido'
);

// Cargar el catálogo GeoJSON de rutas municipales
const rutas = JSON.parse(
  fs.readFileSync('./public/data/rutas_udla_uce.geojson', 'utf8')
);

// Localizar la geometría de referencia de la ruta S4 en sentido "ida"
const s4 = rutas.features.find(
  (f) => f.properties.base_id === 'S4' &&
         f.properties.sentido === 'ida'
);

// Localizar la geometría de referencia de la ruta S19 (objectid 314) en sentido "ida"
const s19 = rutas.features.find(
  (f) => f.properties.base_id === 'S19' &&
         f.properties.sentido === 'ida' &&
         f.properties.objectid === 314
);

// Evaluar la distancia perpendicular en metros desde el inicio y el fin de cada segmento hacia S4 y S19
for (let i = 0; i < segmentos.length; i++) {
  const coordinates = segmentos[i].geometry.coordinates;

  // Aplanar coordenadas si el segmento viene estructurado como MultiLineString
  const line = Array.isArray(coordinates[0][0])
    ? coordinates.flat()
    : coordinates;

  for (const [nombre, coordenada] of [
    ['Inicio', line[0]],
    ['Fin', line[line.length - 1]]
  ]) {
    const punto = turf.point(coordenada);

    // Calcular distancia mínima en metros desde el extremo proyectado hacia la geometría de S4
    const distanciaS4 = turf.pointToLineDistance(
      punto, s4, { units: 'meters' }
    );

    // Calcular distancia mínima en metros desde el extremo proyectado hacia la geometría de S19
    const distanciaS19 = turf.pointToLineDistance(
      punto, s19, { units: 'meters' }
    );

    // Imprimir en consola la desviación en metros de cada extremo respecto a ambas rutas
    console.log({
      segmento: i + 1,
      extremo: nombre,
      distanciaS4: Number(distanciaS4.toFixed(2)),
      distanciaS19: Number(distanciaS19.toFixed(2))
    });
  }
}