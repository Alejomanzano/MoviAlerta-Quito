
import fs from 'node:fs';
import * as turf from '@turf/turf';

const comparacion = JSON.parse(
  fs.readFileSync('./scripts/comparacion-s4-s19.geojson', 'utf8')
);

const rutas = JSON.parse(
  fs.readFileSync('./public/data/rutas_udla_uce.geojson', 'utf8')
);

const s4 = rutas.features.find(
  (r) => r.properties.base_id === 'S4' &&
         r.properties.sentido === 'ida'
);

const s19 = rutas.features.find(
  (r) => r.properties.base_id === 'S19' &&
         r.properties.sentido === 'ida' &&
         r.properties.objectid === 314
);

if (!s4 || !s19) {
  throw new Error('No se encontraron las rutas S4 y S19');
}

const segmentos = comparacion.features.filter(
  (f) => f.properties.tipo === 'tramo_compartido'
);

const obtenerPosicion = (ruta, punto) => {
  const resultado = turf.nearestPointOnLine(
    ruta,
    punto,
    { units: 'kilometers' }
  );

  return resultado.properties.location;
};

const resultados = segmentos.map((segmento, i) => {
  const coords = segmento.geometry.coordinates;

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

resultados.sort((a, b) => a.inicioS4 - b.inicioS4);

console.log('POSICIÓN DE LOS SEGMENTOS SOBRE LAS RUTAS');
console.table(resultados);
