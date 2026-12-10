
import fs from 'node:fs';

const datos = JSON.parse(
    fs.readFileSync('./scripts/revision-nombres-paradas.json', 'utf8')
);

const actualizaciones = datos.candidatas.map((parada) => {
    const nombre = parada.nombrePropuesto.replace(/'/g, "''");

    return `UPDATE stops SET name = '${nombre}' WHERE "externalId" = ${parada.objectid};`;
});

const contenido = [
    'BEGIN;',
    ...actualizaciones,
    'COMMIT;',
].join('\n');

fs.writeFileSync(
    './scripts/actualizar-nombres-paradas.sql',
    contenido,
    'utf8'
);

console.log(`SQL generado: ${actualizaciones.length} actualizaciones`);
