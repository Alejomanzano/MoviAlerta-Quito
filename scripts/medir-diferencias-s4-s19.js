// Importar módulo nativo del sistema de archivos y librería geoespacial Turf.js
import fs from 'node:fs';
import * as turf from '@turf/turf';

// Cargar la colección GeoJSON de brechas (gaps) recortadas para las rutas S4 y S19
const data = JSON.parse(
  fs.readFileSync('./scripts/gaps-reales-s4-s19.geojson', 'utf8')
);

// Extraer los identificadores únicos de interrupción presentes en el GeoJSON
const interrupciones = [
  ...new Set(data.features.map(f => f.properties.interrupcion))
];

// Almacenar las métricas de separación promedio y máxima por cada interrupción
const resultados = [];

// Muestrear puntos cada ~10 m a lo largo de "origen" y calcular su distancia mínima a "destino"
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

// Evaluar la separación bidireccional (S4 -> S19 y S19 -> S4) para cada interrupción completa
for (const id of interrupciones) {
  const s4 = data.features.find(
    f => f.properties.interrupcion === id &&
         f.properties.ruta === 'S4'
  );

  const s19 = data.features.find(
    f => f.properties.interrupcion === id &&
         f.properties.ruta === 'S19'
  );

  // Omitir interrupciones que no cuenten con ambos segmentos (S4 y S19)
  if (!s4 || !s19) continue;

  const distancias = [
    ...medirDistancias(s4, s19),
    ...medirDistancias(s19, s4)
  ];

  // Calcular distancia promedio y máxima en metros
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

// Mostrar resumen tabular de distancias por interrupción en consola
console.table(resultados);