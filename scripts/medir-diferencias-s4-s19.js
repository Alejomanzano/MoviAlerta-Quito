
import fs from 'node:fs';
import * as turf from '@turf/turf';

const data = JSON.parse(
  fs.readFileSync('./scripts/gaps-reales-s4-s19.geojson', 'utf8')
);

const interrupciones = [
  ...new Set(data.features.map(f => f.properties.interrupcion))
];

const resultados = [];

function medirDistancias(origen, destino) {
  const longitud = turf.length(origen, { units: 'kilometers' });
  const cantidad = Math.max(1, Math.ceil(longitud * 1000 / 10));
  const distancias = [];

  for (let i = 0; i <= cantidad; i++) {
    const punto = turf.along(
      origen,
      longitud * i / cantidad,
      { units: 'kilometers' }
    );

    const distancia = turf.pointToLineDistance(
      punto,
      destino,
      { units: 'meters' }
    );

    distancias.push(distancia);
  }

  return distancias;
}

for (const id of interrupciones) {
  const s4 = data.features.find(
    f => f.properties.interrupcion === id &&
         f.properties.ruta === 'S4'
  );

  const s19 = data.features.find(
    f => f.properties.interrupcion === id &&
         f.properties.ruta === 'S19'
  );

  if (!s4 || !s19) continue;

  const distancias = [
    ...medirDistancias(s4, s19),
    ...medirDistancias(s19, s4)
  ];

  resultados.push({
    interrupcion: id,
    distanciaPromedio_m: Number(
      (distancias.reduce((a, b) => a + b, 0) / distancias.length).toFixed(2)
    ),
    distanciaMaxima_m: Number(
      Math.max(...distancias).toFixed(2)
    )
  });
}

console.table(resultados);
