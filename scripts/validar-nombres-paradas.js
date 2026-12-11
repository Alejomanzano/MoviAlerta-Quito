// Importar módulos nativos de sistema de archivos, rutas y conversión de URL de ES modules
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Resolver el directorio del script actual en entorno ES modules
const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Definir rutas de entrada (resultado del cruce GIS-OSM) y salida (validación de nombres)
const archivoEntrada = path.join(__dirname, "resultado-cruce-osm.json");
const archivoSalida = path.join(__dirname, "revision-nombres-paradas.json");

// Cargar y parsear los registros del cruce espacial entre paradas GIS y OSM
const datos = JSON.parse(fs.readFileSync(archivoEntrada, "utf8"));

// Expresión regular para detectar nombres genéricos o sin valor descriptivo
const nombresGenericos = /^(bus|parada|parada sin nombre|unknown|stop)$/i;

// Filtrar únicamente las paradas clasificadas con coincidencia ALTA
const altas = datos.filter(p => p.coincidencia === "ALTA");

// Contar cuántas veces aparece cada identificador OSM dentro de las coincidencias altas
const frecuenciaOSM = new Map();

for (const parada of altas) {
    if (parada.osmId) {
        frecuenciaOSM.set(
            parada.osmId,
            (frecuenciaOSM.get(parada.osmId) || 0) + 1
        );
    }
}

// Separar las paradas limpias (candidatas a actualización automática) de las que requieren revisión
const candidatas = [];
const revisar = [];

for (const parada of altas) {
    const motivos = [];

    // Verificar presencia de identificador OSM válido
    if (!parada.osmId) {
        motivos.push("Sin identificador OSM");
    }

    // Detectar nombres vacíos o genéricos
    if (!parada.nombreOSM || nombresGenericos.test(parada.nombreOSM.trim())) {
        motivos.push("Nombre genérico o vacío");
    }

    // Detectar ambigüedad cuando un mismo osmId se asocia a más de una parada GIS alta
    if (parada.osmId && frecuenciaOSM.get(parada.osmId) > 1) {
        motivos.push("Identificador OSM repetido");
    }

    // Detectar marcadores de texto incompleto o marcador de posición
    if (/xxx|desconocido|sin nombre/i.test(parada.nombreOSM || "")) {
        motivos.push("Nombre posiblemente incompleto");
    }

    const registro = {
        objectid: parada.objectid,
        osmId: parada.osmId,
        nombreActual: parada.nombreActual,
        nombrePropuesto: parada.nombreOSM,
        distanciaMetros: parada.distanciaMetros,
        motivos
    };

    // Clasificar según existan o no observaciones de calidad
    if (motivos.length === 0) {
        candidatas.push(registro);
    } else {
        revisar.push(registro);
    }
}

// Construir estructura final con resumen estadístico, candidatas y registros a revisar
const resultado = {
    resumen: {
        totalAnalizadas: datos.length,
        coincidenciasAltas: altas.length,
        candidatas: candidatas.length,
        requierenRevision: revisar.length
    },
    candidatas,
    revisar
};

// Exportar el informe de validación en formato JSON
fs.writeFileSync(
    archivoSalida,
    JSON.stringify(resultado, null, 2),
    "utf8"
);

// Imprimir resumen en consola y confirmar la ruta de salida
console.log("\n===== VALIDACIÓN DE NOMBRES =====");
console.log("Coincidencias altas:", altas.length);
console.log("Candidatas:", candidatas.length);
console.log("Requieren revisión:", revisar.length);
console.log("\nArchivo generado:", archivoSalida);