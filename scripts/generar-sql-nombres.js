// Importar módulo nativo del sistema de archivos para leer JSON y escribir el script SQL
import fs from 'node:fs';

// Cargar el archivo JSON con las paradas candidatas a actualización de nombre
const datos = JSON.parse(
    fs.readFileSync('./scripts/revision-nombres-paradas.json', 'utf8')
);

// Generar sentencias SQL UPDATE escapando comillas simples para evitar errores de sintaxis SQL
const actualizaciones = datos.candidatas.map((parada) => {
    const nombre = parada.nombrePropuesto.replace(/'/g, "''");

    return `UPDATE stops SET name = '${nombre}' WHERE "externalId" = ${parada.objectid};`;
});

// Envolver todas las actualizaciones dentro de una transacción explícita (BEGIN / COMMIT)
const contenido = [
    'BEGIN;',
    ...actualizaciones,
    'COMMIT;',
].join('\n');

// Exportar el script SQL generado a disco en codificación UTF-8
fs.writeFileSync(
    './scripts/actualizar-nombres-paradas.sql',
    contenido,
    'utf8'
);

// Mostrar en consola la cantidad de sentencias UPDATE generadas
console.log(`SQL generado: ${actualizaciones.length} actualizaciones`);