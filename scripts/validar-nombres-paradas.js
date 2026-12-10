
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const archivoEntrada = path.join(__dirname, "resultado-cruce-osm.json");
const archivoSalida = path.join(__dirname, "revision-nombres-paradas.json");

const datos = JSON.parse(fs.readFileSync(archivoEntrada, "utf8"));

const nombresGenericos = /^(bus|parada|parada sin nombre|unknown|stop)$/i;

const altas = datos.filter(p => p.coincidencia === "ALTA");

// Contar cuántas veces aparece cada identificador OSM.
const frecuenciaOSM = new Map();

for (const parada of altas) {
    if (parada.osmId) {
        frecuenciaOSM.set(
            parada.osmId,
            (frecuenciaOSM.get(parada.osmId) || 0) + 1
        );
    }
}

const candidatas = [];
const revisar = [];

for (const parada of altas) {
    const motivos = [];

    if (!parada.osmId) {
        motivos.push("Sin identificador OSM");
    }

    if (!parada.nombreOSM || nombresGenericos.test(parada.nombreOSM.trim())) {
        motivos.push("Nombre genérico o vacío");
    }

    if (parada.osmId && frecuenciaOSM.get(parada.osmId) > 1) {
        motivos.push("Identificador OSM repetido");
    }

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

    if (motivos.length === 0) {
        candidatas.push(registro);
    } else {
        revisar.push(registro);
    }
}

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

fs.writeFileSync(
    archivoSalida,
    JSON.stringify(resultado, null, 2),
    "utf8"
);

console.log("\n===== VALIDACIÓN DE NOMBRES =====");
console.log("Coincidencias altas:", altas.length);
console.log("Candidatas:", candidatas.length);
console.log("Requieren revisión:", revisar.length);
console.log("\nArchivo generado:", archivoSalida);
