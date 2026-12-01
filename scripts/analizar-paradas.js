import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as turf from '@turf/turf';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Cargar datos municipales
const paradas = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../public/data/paradas_udla_uce.geojson'),
    'utf8'
  )
);

const rutas = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../public/data/rutas_udla_uce.geojson'),
    'utf8'
  )
);

// Eliminar geometrías duplicadas de S19
const rutasUnicas = rutas.features.filter((ruta) => {
  const { base_id, sentido, objectid } = ruta.properties;

  if (base_id === 'S19' && [316, 317].includes(objectid)) {
    return false;
  }

  return true;
});

// Convertir paradas a puntos Turf
const puntosParadas = paradas.features.map((parada) => ({
  feature: parada,
  punto: turf.point(parada.geometry.coordinates),
}));

// Analizar proximidad de cada parada a cada ruta
const resultados = [];

for (const parada of puntosParadas) {
  for (const ruta of rutasUnicas) {
    const geometria = turf.feature(ruta.geometry);

let distancia = Infinity;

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

// Guardar resultados
const salida = path.join(
  __dirname,
  'asociaciones-paradas-rutas.json'
);

fs.writeFileSync(
  salida,
  JSON.stringify(resultados, null, 2),
  'utf8'
);

console.log('ANÁLISIS ESPACIAL COMPLETADO');
console.log('Paradas analizadas:', puntosParadas.length);
console.log('Geometrías analizadas:', rutasUnicas.length);
console.log('Asociaciones encontradas:', resultados.length);
console.log('Archivo generado:', salida);
