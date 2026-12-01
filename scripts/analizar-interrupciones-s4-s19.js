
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

const obtenerPunto = (coordenadas) => turf.point(coordenadas);

const resultados = segmentos.map((segmento, index) => {
  const coordenadas = segmento.geometry.coordinates;
  const linea = Array.isArray(coordenadas[0][0])
    ? coordenadas.flat()
    : coordenadas;

  const extremos = [linea[0], linea.at(-1)].map(coordenada => {
    const punto = obtenerPunto(coordenada);

    const proyeccion = turf.nearestPointOnLine(
      s4,
      punto,
      { units: 'kilometers' }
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
});

resultados.sort((a, b) => a.inicio.posicion - b.inicio.posicion);

console.log('INTERRUPCIONES ORDENADAS SOBRE S4');

for (let i = 0; i < resultados.length - 1; i++) {
  const actual = resultados[i];
  const siguiente = resultados[i + 1];

  const distancia = turf.distance(
    obtenerPunto(actual.fin.coordenada),
    obtenerPunto(siguiente.inicio.coordenada),
    { units: 'meters' }
  );

  console.log({
    segmentos: `${actual.segmento}-${siguiente.segmento}`,
    finActualKm: Number(actual.fin.posicion.toFixed(3)),
    inicioSiguienteKm: Number(siguiente.inicio.posicion.toFixed(3)),
    separacionMetros: Number(distancia.toFixed(2))
  });
}
