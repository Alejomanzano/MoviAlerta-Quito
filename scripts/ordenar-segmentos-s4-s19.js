// Importar módulo nativo del sistema de archivos y librería geoespacial Turf.js
import fs from 'node:fs';
import * as turf from '@turf/turf';

// Cargar el GeoJSON de comparación entre S4 y S19 y el catálogo municipal de rutas
const comparacion = JSON.parse(
  fs.readFileSync('./scripts/comparacion-s4-s19.geojson', 'utf8')
);

const rutas = JSON.parse(
  fs.readFileSync('./public/data/rutas_udla_uce.geojson', 'utf8')
);

// Localizar la geometría de referencia de la ruta S4 en sentido "ida"
const s4 = rutas.features.find(
  (r) => r.properties.base_id === 'S4' &&
         r.properties.sentido === 'ida'
);

// Localizar la geometría de referencia de la ruta S19 (objectid 314) en sentido "ida"
const s19 = rutas.features.find(
  (r) => r.properties.base_id === 'S19' &&
         r.properties.sentido === 'ida' &&
         r.properties.objectid === 314
);

// Validar que ambas rutas de referencia existan antes de proyectar coordenadas
if (!s4 || !s19) {
  throw new Error('No se encontraron las rutas S4 y S19');
}

// Filtrar únicamente los elementos clasificados como tramos compartidos
const segmentos = comparacion.features.filter(
  (f) => f.properties.tipo === 'tramo_compartido'
);

// Obtener la distancia acumulada en kilómetros desde el inicio de la ruta hasta el punto proyectado
const obtenerPosicion = (ruta, punto) => {
  const resultado = turf.nearestPointOnLine(
    ruta,
    punto,
    { units: 'kilometers' }
  );

  return resultado.properties.location;
};

// Calcular las posiciones kilométricas de inicio y fin de cada segmento sobre S4 y S19
const resultados = segmentos.map((segmento, i) => {
  const coords = segmento.geometry.coordinates;

  // Aplanar coordenadas si el segmento viene como MultiLineString
  const linea = Array.isArray(coords[0][0])
    ? coords.flat()
    : coords;

  const inicio = turf.point(linea[0]);
  const fin = turf.point(linea[linea.length - 1]);

  return {
    segmento: i + 1,
    inicioS4: Number(obtenerPosicion(s4, inicio).toFixed(3)),
    finS4: Number(obtenerPosicion(s4, fin).toFixed(3)),
    inicioS19: Number(obtenerPosicion(s19, inicio).toFixed(3)),
    finS19: Number(obtenerPosicion(s19, fin).toFixed(3))
  };
});

// Ordenar los segmentos de forma ascendente según su punto de inicio en la ruta S4
resultados.sort((a, b) => a.inicioS4 - b.inicioS4);

// Imprimir encabezado y tabla de posiciones kilométricas en consola
console.log('POSICIÓN DE LOS SEGMENTOS SOBRE LAS RUTAS');
console.table(resultados);