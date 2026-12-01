
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as turf from '@turf/turf';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rutasData = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../public/data/rutas_udla_uce.geojson'),
    'utf8'
  )
);

// Eliminar duplicados conocidos de S19
const rutas = rutasData.features.filter((ruta) => {
  const { base_id, objectid } = ruta.properties;
  return !(base_id === 'S19' && [316, 317].includes(objectid));
});

function obtenerLongitud(geometria) {
  let longitud = 0;

  turf.flattenEach(turf.feature(geometria), (segmento) => {
    longitud += turf.length(segmento, { units: 'kilometers' });
  });

  return longitud;
}

// Calcular longitud de los segmentos compartidos
function obtenerLongitudCompartida(geometriaA, geometriaB) {
  const compartidos = turf.lineOverlap(
    turf.feature(geometriaA),
    turf.feature(geometriaB),
    { tolerance: 0 }
  );

  let longitud = 0;

  for (const segmento of compartidos.features) {
    longitud += turf.length(segmento, { units: 'kilometers' });
  }

  return longitud;
}

console.log('RUTAS CARGADAS:', rutas.length);

const resultados = [];

for (let i = 0; i < rutas.length; i++) {
  for (let j = i + 1; j < rutas.length; j++) {
    const rutaA = rutas[i];
    const rutaB = rutas[j];

    const longitudA = obtenerLongitud(rutaA.geometry);
    const longitudB = obtenerLongitud(rutaB.geometry);

    const compartida = obtenerLongitudCompartida(
      rutaA.geometry,
      rutaB.geometry
    );

    if (compartida > 0) {
      resultados.push({
        ruta_a: rutaA.properties.base_id,
        sentido_a: rutaA.properties.sentido,
        ruta_b: rutaB.properties.base_id,
        sentido_b: rutaB.properties.sentido,
        kilometros_compartidos: Number(compartida.toFixed(3)),
        porcentaje_ruta_corta: Number(
          (compartida / Math.min(longitudA, longitudB) * 100).toFixed(2)
        ),
      });
    }
  }
}

resultados.sort(
  (a, b) => b.kilometros_compartidos - a.kilometros_compartidos
);

const salida = path.join(
  __dirname,
  'tramos-compartidos.json'
);

fs.writeFileSync(
  salida,
  JSON.stringify(resultados, null, 2),
  'utf8'
);

console.log('PAREJAS CON TRAMOS COMPARTIDOS:', resultados.length);
console.table(resultados.slice(0, 20));
console.log('Archivo generado:', salida);