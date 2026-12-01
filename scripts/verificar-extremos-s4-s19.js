import fs from 'node:fs';
import * as turf from '@turf/turf';

const comparacion = JSON.parse(
  fs.readFileSync('./scripts/comparacion-s4-s19.geojson', 'utf8')
);

const segmentos = comparacion.features.filter(
  (f) => f.properties.tipo === 'tramo_compartido'
);

const rutas = JSON.parse(
  fs.readFileSync('./public/data/rutas_udla_uce.geojson', 'utf8')
);

const s4 = rutas.features.find(
  (f) => f.properties.base_id === 'S4' &&
         f.properties.sentido === 'ida'
);

const s19 = rutas.features.find(
  (f) => f.properties.base_id === 'S19' &&
         f.properties.sentido === 'ida' &&
         f.properties.objectid === 314
);

for (let i = 0; i < segmentos.length; i++) {
  const coordinates = segmentos[i].geometry.coordinates;
  const line = Array.isArray(coordinates[0][0])
    ? coordinates.flat()
    : coordinates;

  for (const [nombre, coordenada] of [
    ['Inicio', line[0]],
    ['Fin', line[line.length - 1]]
  ]) {
    const punto = turf.point(coordenada);

    const distanciaS4 = turf.pointToLineDistance(
      punto, s4, { units: 'meters' }
    );

    const distanciaS19 = turf.pointToLineDistance(
      punto, s19, { units: 'meters' }
    );

    console.log({
      segmento: i + 1,
      extremo: nombre,
      distanciaS4: Number(distanciaS4.toFixed(2)),
      distanciaS19: Number(distanciaS19.toFixed(2))
    });
  }
}
