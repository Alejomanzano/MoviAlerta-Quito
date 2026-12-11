// Importar módulo nativo del sistema de archivos y librería geoespacial Turf.js
import fs from 'node:fs';
import * as turf from '@turf/turf';

// Cargar el GeoJSON de comparación entre rutas S4 y S19
const data = JSON.parse(
  fs.readFileSync('./scripts/comparacion-s4-s19.geojson', 'utf8')
);

// Cargar el catálogo de rutas geoespaciales del proyecto
const rutas = JSON.parse(
  fs.readFileSync('./public/data/rutas_udla_uce.geojson', 'utf8')
);

// Localizar la geometría de referencia correspondiente a la ruta S4 en sentido "ida"
const s4 = rutas.features.find(
  r => r.properties.base_id === 'S4' &&
       r.properties.sentido === 'ida'
);

// Filtrar únicamente los elementos clasificados como tramos compartidos
const segmentos = data.features.filter(
  f => f.properties.tipo === 'tramo_compartido'
);

// Convertir un par [longitud, latitud] en un objeto GeoJSON Point de Turf
const obtenerPunto = (coordenadas) => turf.point(coordenadas);

// Proyectar los extremos de cada tramo compartido sobre la ruta S4 y ordenar por distancia acumulada
const resultados = segmentos.map((segmento, index) => {
  const coordenadas = segmento.geometry.coordinates;

  // Aplanar MultiLineString a un arreglo simple de coordenadas si aplica
  const linea = Array.isArray(coordenadas[0][0])
    ? coordenadas.flat()
    : coordenadas;

  // Calcular la posición kilométrica proyectada sobre S4 para el inicio y el fin del tramo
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

  // Garantizar que inicio tenga menor posición kilométrica que fin sobre la ruta
  extremos.sort((a, b) => a.posicion - b.posicion);

  return {
    segmento: index + 1,
    inicio: extremos[0],
    fin: extremos[1]
  };
});

// Ordenar todos los segmentos de menor a mayor posición inicial a lo largo de S4
resultados.sort((a, b) => a.inicio.posicion - b.inicio.posicion);

console.log('INTERRUPCIONES ORDENADAS SOBRE S4');

// Calcular la separación en metros entre el final de un tramo compartido y el inicio del siguiente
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