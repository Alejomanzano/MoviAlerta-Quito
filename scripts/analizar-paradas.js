// Importar módulos nativos de sistema de archivos, rutas, URL de ES modules y librería geoespacial Turf.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as turf from '@turf/turf';

// Resolver __filename y __dirname en entorno ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cargar datos geoespaciales municipales de paradas
const paradas = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../public/data/paradas_udla_uce.geojson'),
    'utf8'
  )
);

// Cargar datos geoespaciales municipales de rutas
const rutas = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../public/data/rutas_udla_uce.geojson'),
    'utf8'
  )
);

// Filtrar geometrías duplicadas o no deseadas de la ruta S19 por su objectid
const rutasUnicas = rutas.features.filter((ruta) => {
  const { base_id, sentido, objectid } = ruta.properties;

  if (base_id === 'S19' && [316, 317].includes(objectid)) {
    return false;
  }

  return true;
});

// Convertir cada feature de parada en un objeto punto GeoJSON de Turf
const puntosParadas = paradas.features.map((parada) => ({
  feature: parada,
  punto: turf.point(parada.geometry.coordinates),
}));

// Acumular las asociaciones válidas entre paradas y rutas
const resultados = [];

// Evaluar la distancia mínima de cada parada hacia cada geometría de ruta
for (const parada of puntosParadas) {
  for (const ruta of rutasUnicas) {
    const geometria = turf.feature(ruta.geometry);

    let distancia = Infinity;

    // Aplanar geometrías compuestas o multi-línea y calcular la distancia mínima al segmento más cercano
    turf.flattenEach(geometria, (segmento) => {
      const distanciaSegmento = turf.pointToLineDistance(
        parada.punto,
        segmento,
        { units: 'meters' }
      );

      if (distanciaSegmento < distancia) {
        distancia = distanciaSegmento;
      }
    });

    // Registrar asociación si la parada se encuentra a 50 metros o menos de la ruta
    if (distancia <= 50) {
      resultados.push({
        parada_id: parada.feature.properties.objectid,
        ruta_id: ruta.properties.objectid,
        base_id: ruta.properties.base_id,
        nombre_ruta: ruta.properties.nom_ruta,
        sentido: ruta.properties.sentido,
        distancia_metros: Number(distancia.toFixed(2)),
      });
    }
  }
}

// Definir ruta de salida y exportar las asociaciones en formato JSON
const salida = path.join(
  __dirname,
  'asociaciones-paradas-rutas.json'
);

fs.writeFileSync(
  salida,
  JSON.stringify(resultados, null, 2),
  'utf8'
);

// Mostrar resumen de ejecución del análisis espacial en consola
console.log('ANÁLISIS ESPACIAL COMPLETADO');
console.log('Paradas analizadas:', puntosParadas.length);
console.log('Geometrías analizadas:', rutasUnicas.length);
console.log('Asociaciones encontradas:', resultados.length);
console.log('Archivo generado:', salida);