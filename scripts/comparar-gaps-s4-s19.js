// Importar módulo del sistema de archivos y librería geoespacial Turf.js
import fs from 'node:fs';
import * as turf from '@turf/turf';

// Cargar GeoJSON de comparación y catálogo municipal de rutas
const comparacion = JSON.parse(
  fs.readFileSync('./scripts/comparacion-s4-s19.geojson', 'utf8')
);

const rutas = JSON.parse(
  fs.readFileSync('./public/data/rutas_udla_uce.geojson', 'utf8')
);

// Obtener geometrías de referencia de S4 y S19 (objectid 314) en sentido "ida"
const s4 = rutas.features.find(
  r => r.properties.base_id === 'S4' &&
       r.properties.sentido === 'ida'
);

const s19 = rutas.features.find(
  r => r.properties.base_id === 'S19' &&
       r.properties.sentido === 'ida' &&
       r.properties.objectid === 314
);

// Filtrar tramos compartidos del GeoJSON de comparación
const segmentos = comparacion.features.filter(
  f => f.properties.tipo === 'tramo_compartido'
);

// Extraer y aplanar coordenadas de un feature lineal o multi-lineal
function obtenerLinea(feature) {
  const c = feature.geometry.coordinates;
  return Array.isArray(c[0][0]) ? c.flat() : c;
}

// Calcular la distancia acumulada en kilómetros a lo largo de una ruta hasta la proyección más cercana
function posicion(ruta, coordenada) {
  return turf.nearestPointOnLine(
    ruta,
    turf.point(coordenada),
    { units: 'kilometers' }
  ).properties.location;
}

// Proyectar extremos de cada tramo compartido sobre S4 y S19, ordenando por avance en S4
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

// Almacenar métricas tabulares y features GeoJSON de los tramos no compartidos (gaps)
const resultados = [];
const features = [];

// Recorrer pares consecutivos de tramos compartidos para extraer y medir las brechas en S4 y S19
for (let i = 0; i < compartidos.length - 1; i++) {
  const actual = compartidos[i];
  const siguiente = compartidos[i + 1];

  // Definir límites kilométricos en S4 entre el fin del tramo actual y el inicio del siguiente
  const s4Inicio = actual.fin.s4;
  const s4Fin = siguiente.inicio.s4;

  // Normalizar límites en S19 (min/max) por si el sentido geométrico o avance difiere
  const s19Inicio = Math.min(actual.fin.s19, siguiente.inicio.s19);
  const s19Fin = Math.max(actual.fin.s19, siguiente.inicio.s19);

  // Recortar sub-líneas correspondientes al gap en cada ruta
  const gapS4 = turf.lineSliceAlong(
    s4, s4Inicio, s4Fin, { units: 'kilometers' }
  );

  const gapS19 = turf.lineSliceAlong(
    s19, s19Inicio, s19Fin, { units: 'kilometers' }
  );

  // Calcular longitudes en kilómetros y convertir a metros para el resumen
  const kmS4 = turf.length(gapS4, { units: 'kilometers' });
  const kmS19 = turf.length(gapS19, { units: 'kilometers' });

  resultados.push({
    interrupcion: `${actual.numero}-${siguiente.numero}`,
    recorridoS4_m: Number((kmS4 * 1000).toFixed(2)),
    recorridoS19_m: Number((kmS19 * 1000).toFixed(2))
  });

  // Etiquetar propiedades de cada segmento de gap para su exportación GeoJSON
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

// Exportar la colección GeoJSON con las brechas recortadas de ambas rutas
fs.writeFileSync(
  './scripts/gaps-reales-s4-s19.geojson',
  JSON.stringify(turf.featureCollection(features), null, 2)
);

// Mostrar tabla de recorridos por interrupción y confirmar ruta de salida
console.table(resultados);
console.log('Archivo generado: scripts/gaps-reales-s4-s19.geojson');