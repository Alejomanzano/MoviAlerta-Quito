import fs from 'node:fs';
import * as turf from '@turf/turf';

const data = JSON.parse(
  fs.readFileSync('./scripts/comparacion-s4-s19.geojson', 'utf8')
);

const rutas = JSON.parse(
  fs.readFileSync('./public/data/rutas_udla_uce.geojson', 'utf8')
);

const s4 = rutas.features.find(
  r => r.properties.base_id === 'S4' &&
       r.properties.sentido === 'ida'
);

const segmentos = data.features.filter(
  f => f.properties.tipo === 'tramo_compartido'
);

const obtenerLinea = feature => {
  const c = feature.geometry.coordinates;
  return Array.isArray(c[0][0]) ? c.flat() : c;
};

const puntos = segmentos.map((segmento, index) => {
  const linea = obtenerLinea(segmento);

  const extremos = [linea[0], linea.at(-1)].map(coordenada => {
    const punto = turf.point(coordenada);
    const proyeccion = turf.nearestPointOnLine(
      s4, punto, { units: 'kilometers' }
    );

    return {
      coordenada,
      posicion: proyeccion.properties.location
    };
  });

  extremos.sort((a, b) => a.posicion - b.posicion);

  return {
    segmento: index + 1,
    inicio: extremos[0],
    fin: extremos[1]
  };
}).sort((a, b) => a.inicio.posicion - b.inicio.posicion);

const interrupciones = [];

for (let i = 0; i < puntos.length - 1; i++) {
  const actual = puntos[i];
  const siguiente = puntos[i + 1];

  interrupciones.push({
    entre_segmentos: `${actual.segmento}-${siguiente.segmento}`,
    inicio: actual.fin.coordenada,
    fin: siguiente.inicio.coordenada,
    distancia_m: Number(
      turf.distance(
        turf.point(actual.fin.coordenada),
        turf.point(siguiente.inicio.coordenada),
        { units: 'meters' }
      ).toFixed(2)
    )
  });
}

const salida = './scripts/interrupciones-s4-s19.geojson';

fs.writeFileSync(
  salida,
  JSON.stringify(
    turf.featureCollection(
      interrupciones.map(item =>
        turf.lineString(
          [item.inicio, item.fin],
          {
            entre_segmentos: item.entre_segmentos,
            distancia_m: item.distancia_m
          }
        )
      )
    ),
    null,
    2
  )
);

console.table(interrupciones);
console.log('Archivo generado:', salida);
