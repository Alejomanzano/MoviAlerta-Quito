// Importar módulo nativo del sistema de archivos y librería geoespacial Turf.js
import fs from 'node:fs';
import * as turf from '@turf/turf';

// Cargar el GeoJSON de comparación entre rutas S4 y S19 y el catálogo de rutas
const data = JSON.parse(
  fs.readFileSync('./scripts/comparacion-s4-s19.geojson', 'utf8')
);

const rutas = JSON.parse(
  fs.readFileSync('./public/data/rutas_udla_uce.geojson', 'utf8')
);

// Localizar la geometría de referencia de la ruta S4 en sentido "ida"
const s4 = rutas.features.find(
  r => r.properties.base_id === 'S4' &&
       r.properties.sentido === 'ida'
);

// Filtrar únicamente los tramos clasificados como compartidos
const segmentos = data.features.filter(
  f => f.properties.tipo === 'tramo_compartido'
);

// Extraer y aplanar coordenadas de un feature lineal o multi-lineal
const obtenerLinea = feature => {
  const c = feature.geometry.coordinates;
  return Array.isArray(c[0][0]) ? c.flat() : c;
};

// Proyectar los extremos de cada tramo compartido sobre S4 y ordenar por posición kilométrica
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

  // Asegurar orden ascendente de inicio a fin a lo largo del trazado de S4
  extremos.sort((a, b) => a.posicion - b.posicion);

  return {
    segmento: index + 1,
    inicio: extremos[0],
    fin: extremos[1]
  };
}).sort((a, b) => a.inicio.posicion - b.inicio.posicion);

// Calcular distancia en línea recta (en metros) entre el fin de un tramo y el inicio del siguiente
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

// Exportar las interrupciones como FeatureCollection de LineString en formato GeoJSON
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

// Mostrar tabla de resultados en consola y confirmar la ruta de salida
console.table(interrupciones);
console.log('Archivo generado:', salida);