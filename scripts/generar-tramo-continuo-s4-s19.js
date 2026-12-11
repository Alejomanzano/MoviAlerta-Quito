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

// Localizar las geometrías de referencia de S4 y S19 (objectid 314) en sentido "ida"
const s4 = rutas.features.find(
  r => r.properties.base_id === 'S4' &&
       r.properties.sentido === 'ida'
);

const s19 = rutas.features.find(
  r => r.properties.base_id === 'S19' &&
       r.properties.sentido === 'ida' &&
       r.properties.objectid === 314
);

// Filtrar únicamente los elementos clasificados como tramos compartidos
const segmentos = comparacion.features.filter(
  f => f.properties.tipo === 'tramo_compartido'
);

// Calcular la posición kilométrica mínima y máxima proyectada de todos los extremos compartidos sobre una ruta
function obtenerExtremos(ruta) {
  const posiciones = [];

  for (const segmento of segmentos) {
    // Aplanar coordenadas si el segmento corresponde a un MultiLineString
    const coordenadas = segmento.geometry.type === 'MultiLineString'
      ? segmento.geometry.coordinates.flat()
      : segmento.geometry.coordinates;

    // Proyectar el primer y último punto del segmento sobre la ruta de referencia
    for (const coordenada of [coordenadas[0], coordenadas.at(-1)]) {
      const punto = turf.point(coordenada);

      const proyeccion = turf.nearestPointOnLine(
        ruta,
        punto,
        { units: 'kilometers' }
      );

      posiciones.push(proyeccion.properties.location);
    }
  }

  // Retornar el rango kilométrico global cubierto entre el inicio más temprano y el fin más lejano
  return {
    inicio: Math.min(...posiciones),
    fin: Math.max(...posiciones)
  };
}

// Obtener los límites kilométricos de la envolvente compartida en S4 y S19
const limitesS4 = obtenerExtremos(s4);
const limitesS19 = obtenerExtremos(s19);

// Recortar el tramo continuo equivalente en cada ruta dentro del rango calculado
const tramoS4 = turf.lineSliceAlong(
  s4,
  limitesS4.inicio,
  limitesS4.fin,
  { units: 'kilometers' }
);

const tramoS19 = turf.lineSliceAlong(
  s19,
  limitesS19.inicio,
  limitesS19.fin,
  { units: 'kilometers' }
);

// Asignar metadatos de ruta y clasificación a cada geometría resultante
tramoS4.properties = {
  ruta: 'S4',
  tipo: 'tramo_compartido_continuo'
};

tramoS19.properties = {
  ruta: 'S19',
  tipo: 'tramo_compartido_continuo'
};

// Agrupar ambos tramos en una FeatureCollection y exportar a GeoJSON
const salida = turf.featureCollection([
  tramoS4,
  tramoS19
]);

fs.writeFileSync(
  './scripts/tramo-continuo-s4-s19.geojson',
  JSON.stringify(salida, null, 2)
);

// Imprimir tabla con la longitud en kilómetros de cada tramo continuo y confirmar ruta de salida
console.table([
  {
    ruta: 'S4',
    longitud_km: Number(
      turf.length(tramoS4, { units: 'kilometers' }).toFixed(3)
    )
  },
  {
    ruta: 'S19',
    longitud_km: Number(
      turf.length(tramoS19, { units: 'kilometers' }).toFixed(3)
    )
  }
]);

console.log(
  'Archivo generado: scripts/tramo-continuo-s4-s19.geojson'
);