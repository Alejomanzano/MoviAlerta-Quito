import fs from 'node:fs';
import * as turf from '@turf/turf';

const comparacion = JSON.parse(
  fs.readFileSync('./scripts/comparacion-s4-s19.geojson', 'utf8')
);

const rutas = JSON.parse(
  fs.readFileSync('./public/data/rutas_udla_uce.geojson', 'utf8')
);

const s4 = rutas.features.find(
  r => r.properties.base_id === 'S4' &&
       r.properties.sentido === 'ida'
);

const s19 = rutas.features.find(
  r => r.properties.base_id === 'S19' &&
       r.properties.sentido === 'ida' &&
       r.properties.objectid === 314
);

const segmentos = comparacion.features.filter(
  f => f.properties.tipo === 'tramo_compartido'
);

function obtenerExtremos(ruta) {
  const posiciones = [];

  for (const segmento of segmentos) {
    const coordenadas = segmento.geometry.type === 'MultiLineString'
      ? segmento.geometry.coordinates.flat()
      : segmento.geometry.coordinates;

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

  return {
    inicio: Math.min(...posiciones),
    fin: Math.max(...posiciones)
  };
}

const limitesS4 = obtenerExtremos(s4);
const limitesS19 = obtenerExtremos(s19);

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

tramoS4.properties = {
  ruta: 'S4',
  tipo: 'tramo_compartido_continuo'
};

tramoS19.properties = {
  ruta: 'S19',
  tipo: 'tramo_compartido_continuo'
};

const salida = turf.featureCollection([
  tramoS4,
  tramoS19
]);

fs.writeFileSync(
  './scripts/tramo-continuo-s4-s19.geojson',
  JSON.stringify(salida, null, 2)
);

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
