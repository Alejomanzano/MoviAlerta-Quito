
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

function obtenerLinea(feature) {
  const c = feature.geometry.coordinates;
  return Array.isArray(c[0][0]) ? c.flat() : c;
}

function posicion(ruta, coordenada) {
  return turf.nearestPointOnLine(
    ruta,
    turf.point(coordenada),
    { units: 'kilometers' }
  ).properties.location;
}

const compartidos = segmentos.map((segmento, index) => {
  const linea = obtenerLinea(segmento);

  const extremos = [linea[0], linea.at(-1)]
    .map(coordenada => ({
      coordenada,
      s4: posicion(s4, coordenada),
      s19: posicion(s19, coordenada)
    }))
    .sort((a, b) => a.s4 - b.s4);

  return {
    numero: index + 1,
    inicio: extremos[0],
    fin: extremos[1]
  };
}).sort((a, b) => a.inicio.s4 - b.inicio.s4);

const resultados = [];
const features = [];

for (let i = 0; i < compartidos.length - 1; i++) {
  const actual = compartidos[i];
  const siguiente = compartidos[i + 1];

  const s4Inicio = actual.fin.s4;
  const s4Fin = siguiente.inicio.s4;

  const s19Inicio = Math.min(actual.fin.s19, siguiente.inicio.s19);
  const s19Fin = Math.max(actual.fin.s19, siguiente.inicio.s19);

  const gapS4 = turf.lineSliceAlong(
    s4, s4Inicio, s4Fin, { units: 'kilometers' }
  );

  const gapS19 = turf.lineSliceAlong(
    s19, s19Inicio, s19Fin, { units: 'kilometers' }
  );

  const kmS4 = turf.length(gapS4, { units: 'kilometers' });
  const kmS19 = turf.length(gapS19, { units: 'kilometers' });

  resultados.push({
    interrupcion: `${actual.numero}-${siguiente.numero}`,
    recorridoS4_m: Number((kmS4 * 1000).toFixed(2)),
    recorridoS19_m: Number((kmS19 * 1000).toFixed(2))
  });

  gapS4.properties = {
    interrupcion: `${actual.numero}-${siguiente.numero}`,
    ruta: 'S4'
  };

  gapS19.properties = {
    interrupcion: `${actual.numero}-${siguiente.numero}`,
    ruta: 'S19'
  };

  features.push(gapS4, gapS19);
}

fs.writeFileSync(
  './scripts/gaps-reales-s4-s19.geojson',
  JSON.stringify(turf.featureCollection(features), null, 2)
);

console.table(resultados);
console.log('Archivo generado: scripts/gaps-reales-s4-s19.geojson');
