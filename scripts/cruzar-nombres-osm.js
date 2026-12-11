// Importar módulos nativos de sistema de archivos, rutas y conversión de URL de ES modules
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Resolver __filename y __dirname en entorno ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Definir rutas de entrada (paradas GIS y exportación OSM) y archivo JSON de salida
const archivoGIS = path.join(
    __dirname,
    "../public/data/paradas_udla_uce.geojson"
);

const archivoOSM = path.join(
    __dirname,
    "../public/data/export.geojson"
);

const salida = path.join(
    __dirname,
    "resultado-cruce-osm.json"
);

// Calcular la distancia en metros entre dos coordenadas [lon, lat] usando la fórmula de Haversine
function distanciaMetros(a, b) {
    const R = 6371000;
    const rad = valor => valor * Math.PI / 180;

    const lat1 = rad(a[1]);
    const lat2 = rad(b[1]);
    const deltaLat = rad(b[1] - a[1]);
    const deltaLon = rad(b[0] - a[0]);

    const h =
        Math.sin(deltaLat / 2) ** 2 +
        Math.cos(lat1) * Math.cos(lat2) *
        Math.sin(deltaLon / 2) ** 2;

    return 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

// Cargar y parsear los archivos GeoJSON de paradas GIS y OpenStreetMap
const gis = JSON.parse(fs.readFileSync(archivoGIS, "utf8"));
const osm = JSON.parse(fs.readFileSync(archivoOSM, "utf8"));

// Filtrar features OSM con nombre y coordenadas válidas y normalizar su estructura
const paradasOSM = osm.features
    .filter(f => f.properties?.name && f.geometry?.coordinates)
    .map(f => ({
        id: f.id,
        nombre: f.properties.name,
        coordenadas: f.geometry.coordinates
    }));

// Buscar la parada OSM más cercana para cada parada GIS y clasificar el nivel de coincidencia
const resultados = gis.features.map(parada => {
    const coordenadas = parada.geometry.coordinates;
    const objectid = parada.properties.objectid;

    // Calcular distancias a todas las paradas OSM válidas y ordenar de menor a mayor
    const cercanas = paradasOSM
        .map(osmParada => ({
            id: osmParada.id,
            nombre: osmParada.nombre,
            distancia: distanciaMetros(
                coordenadas,
                osmParada.coordenadas
            )
        }))
        .sort((a, b) => a.distancia - b.distancia);

    const mejor = cercanas[0];

    // Evaluar umbrales de proximidad: hasta 20 m (ALTA), hasta 50 m (REVISAR) o mayor (SIN_COINCIDENCIA)
    return {
        objectid,
        osmId: mejor?.id ?? null,
        nombreActual: `Parada GIS #${objectid}`,
        nombreOSM: mejor?.nombre ?? null,
        distanciaMetros: mejor
            ? Number(mejor.distancia.toFixed(2))
            : null,
        coincidencia: !mejor
            ? "SIN_RESULTADO"
            : mejor.distancia <= 20
                ? "ALTA"
                : mejor.distancia <= 50
                    ? "REVISAR"
                    : "SIN_COINCIDENCIA"
    };
});

// Exportar el arreglo de resultados del cruce espacial a JSON
fs.writeFileSync(
    salida,
    JSON.stringify(resultados, null, 2),
    "utf8"
);

// Imprimir resumen estadístico del cruce y la ruta del archivo generado
console.log("\n===== CRUCE DE PARADAS GIS Y OSM =====");
console.log("Paradas GIS:", gis.features.length);
console.log("Paradas OSM con nombre:", paradasOSM.length);
console.log(
    "Coincidencias altas:",
    resultados.filter(r => r.coincidencia === "ALTA").length
);
console.log(
    "Coincidencias por revisar:",
    resultados.filter(r => r.coincidencia === "REVISAR").length
);
console.log(
    "Sin coincidencia:",
    resultados.filter(r => r.coincidencia === "SIN_COINCIDENCIA").length
);
console.log("\nArchivo generado:", salida);