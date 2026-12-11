// Importar módulos nativos de sistema de archivos, rutas, URL de ES modules, cliente PostgreSQL y Turf.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from 'pg';
import * as turf from '@turf/turf';

// Resolver rutas base del script y del directorio de trabajo actual
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = process.cwd();

// Determinar si el script se ejecuta en modo escritura real (--apply) o solo simulación
const aplicar = process.argv.includes('--apply');

// Umbral máximo de proximidad (en metros) para asociar una parada a una ruta
const RADIO_MAXIMO_METROS = 50;

// Cargar variables de entorno desde el archivo .env si existe y aún no están definidas en el proceso
function cargarEnv() {
  const envPath = path.join(projectRoot, '.env');
  if (!fs.existsSync(envPath)) return;

  for (const linea of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const limpia = linea.trim();
    if (!limpia || limpia.startsWith('#')) continue;
    const separador = limpia.indexOf('=');
    if (separador < 1) continue;

    const clave = limpia.slice(0, separador).trim();
    let valor = limpia.slice(separador + 1).trim();

    // Remover comillas envolventes simples o dobles si están presentes
    if ((valor.startsWith('"') && valor.endsWith('"')) ||
        (valor.startsWith("'") && valor.endsWith("'"))) {
      valor = valor.slice(1, -1);
    }
    if (process.env[clave] === undefined) process.env[clave] = valor;
  }
}

// Leer y parsear un archivo GeoJSON relativo a la raíz del proyecto
function leerGeoJson(ruta) {
  const archivo = path.join(projectRoot, ruta);
  if (!fs.existsSync(archivo)) {
    throw new Error(`No se encontró el archivo: ${archivo}`);
  }
  return JSON.parse(fs.readFileSync(archivo, 'utf8'));
}

// Filtrar geometrías duplicadas o excluidas del catálogo de rutas
function prepararRutas(rutasGeoJson) {
  return rutasGeoJson.features.filter((ruta) => {
    const p = ruta.properties ?? {};
    // Se conservan los mismos filtros de duplicados del análisis GIS existente.
    return !(p.base_id === 'S19' && [316, 317].includes(Number(p.objectid)));
  });
}

// Calcular la distancia mínima en metros y la posición kilométrica acumulada de un punto sobre una ruta
function calcularPosicionSobreRuta(ruta, punto) {
  let distanciaMinima = Infinity;
  let posicionKm = Infinity;
  let desplazamientoKm = 0;

  // Recorrer cada segmento simple para acumular distancia a lo largo de geometrías compuestas
  turf.flattenEach(turf.feature(ruta.geometry), (segmento) => {
    const longitudSegmento = turf.length(segmento, { units: 'kilometers' });
    const cercano = turf.nearestPointOnLine(segmento, punto, { units: 'kilometers' });
    const distanciaMetros = Number(cercano.properties.dist) * 1000;

    if (distanciaMetros < distanciaMinima) {
      distanciaMinima = distanciaMetros;
      posicionKm = desplazamientoKm + Number(cercano.properties.location ?? 0);
    }

    desplazamientoKm += longitudSegmento;
  });

  return { distanciaMetros: distanciaMinima, posicionKm };
}

// Normalizar rutas y paradas desde GeoJSON y calcular las asociaciones ordenadas por secuencia en cada ruta
function construirImportacion(paradasGeoJson, rutasGeoJson) {
  const rutas = prepararRutas(rutasGeoJson);
  const paradas = paradasGeoJson.features;
  const rutasPreparadas = [];
  const paradasPreparadas = [];
  const asociacionesPorRuta = new Map();

  // Validar y transformar cada feature de parada al formato esperado por la tabla stops
  for (const parada of paradas) {
    const p = parada.properties ?? {};
    const externalId = Number(p.objectid);
    const [longitude, latitude] = parada.geometry?.coordinates ?? [];

    if (!Number.isInteger(externalId) || !Number.isFinite(latitude) || !Number.isFinite(longitude)) {
      continue;
    }

    paradasPreparadas.push({
      externalId,
      // El GeoJSON municipal no contiene nombre ni dirección de parada.
      name: `Parada municipal ${externalId}`,
      address: 'Quito, Ecuador',
      latitude: String(latitude),
      longitude: String(longitude),
      description: `Parada importada de la capa municipal. Código: ${p.fcode ?? 'No disponible'}.`,
    });
  }

  // Normalizar cada feature de ruta y determinar las paradas cercanas dentro del radio configurado
  for (const ruta of rutas) {
    const p = ruta.properties ?? {};
    const externalId = Number(p.objectid);
    const baseCode = String(p.base_id ?? '').trim();
    const direction = String(p.sentido ?? '').trim().toLowerCase();
    if (!Number.isInteger(externalId) || !baseCode || !direction) continue;

    const code = `${baseCode}-${direction.toUpperCase()}`;
    const nombreBase = String(p.nom_ruta ?? baseCode).trim();
    const sufijo = direction === 'retorno' ? 'Retorno' : 'Ida';
    const name = `${nombreBase} - ${sufijo}`.slice(0, 150);

    rutasPreparadas.push({
      externalId,
      code: code.slice(0, 20),
      name,
      baseCode: baseCode.slice(0, 20),
      direction,
      description: [p.programa, `Sentido: ${direction}`].filter(Boolean).join(' | '),
    });

    // Evaluar proximidad de todas las paradas respecto al trazado de la ruta actual
    const puntosDeRuta = [];
    for (const parada of paradas) {
      const stopProps = parada.properties ?? {};
      const stopExternalId = Number(stopProps.objectid);
      if (!Number.isInteger(stopExternalId)) continue;

      const punto = turf.point(parada.geometry.coordinates);
      const posicion = calcularPosicionSobreRuta(ruta, punto);
      if (posicion.distanciaMetros <= RADIO_MAXIMO_METROS) {
        puntosDeRuta.push({
          stopExternalId,
          posicionKm: posicion.posicionKm,
          distanciaMetros: posicion.distanciaMetros,
        });
      }
    }

    // Ordenar paradas a lo largo de la ruta según su avance kilométrico (y externalId como desempate)
    puntosDeRuta.sort((a, b) =>
      a.posicionKm - b.posicionKm || a.stopExternalId - b.stopExternalId
    );

    // Una parada no debe aparecer dos veces dentro de la misma ruta.
    const unicos = [...new Map(puntosDeRuta.map((item) => [item.stopExternalId, item])).values()];
    asociacionesPorRuta.set(externalId, unicos.map((item, index) => ({
      stopExternalId: item.stopExternalId,
      sequence: index + 1,
      distanciaMetros: Number(item.distanciaMetros.toFixed(2)),
    })));
  }

  return { rutas: rutasPreparadas, paradas: paradasPreparadas, asociacionesPorRuta };
}

// Validar variables de conexión y construir la instancia de cliente PostgreSQL
function crearClientePostgres() {
  const requeridas = ['DB_HOST', 'DB_USERNAME', 'DB_PASSWORD', 'DB_DATABASE'];
  const faltantes = requeridas.filter((key) => !process.env[key]);
  if (faltantes.length) {
    throw new Error(`Faltan variables de conexión en .env: ${faltantes.join(', ')}`);
  }

  return new Client({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 5432),
    user: process.env.DB_USERNAME,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_DATABASE,
    ssl: process.env.DB_SSL?.toLowerCase() === 'true'
      ? { rejectUnauthorized: false }
      : false,
  });
}

// Orquestar lectura de GeoJSON, simulación o ejecución transaccional en PostgreSQL y cierre de conexión
async function ejecutar() {
  cargarEnv();

  const paradasGeoJson = leerGeoJson('public/data/paradas_udla_uce.geojson');
  const rutasGeoJson = leerGeoJson('public/data/rutas_udla_uce.geojson');
  const datos = construirImportacion(paradasGeoJson, rutasGeoJson);

  const totalAsociaciones = [...datos.asociacionesPorRuta.values()]
    .reduce((total, asociaciones) => total + asociaciones.length, 0);

  // Imprimir resumen previo de datos procesados y modo de ejecución
  console.log('\n===== RESUMEN DE IMPORTACIÓN GIS =====');
  console.log(`Paradas válidas: ${datos.paradas.length}`);
  console.log(`Rutas válidas (duplicados filtrados): ${datos.rutas.length}`);
  console.log(`Asociaciones ruta-parada calculadas: ${totalAsociaciones}`);
  console.log(`Distancia máxima de asociación: ${RADIO_MAXIMO_METROS} m`);
  console.log(`Modo: ${aplicar ? 'APLICAR CAMBIOS' : 'SIMULACIÓN (sin escrituras)'}\n`);

  console.log(`Base de datos destino: ${process.env.DB_HOST}:${process.env.DB_PORT || 5432}/${process.env.DB_DATABASE}`);
  const client = crearClientePostgres();
  await client.connect();

  try {
    // Consultar conteos actuales en routes, stops y route_stops antes de modificar o finalizar
    const conteos = await client.query(`
      SELECT
        (SELECT COUNT(*)::int FROM routes) AS rutas_actuales,
        (SELECT COUNT(*)::int FROM stops) AS paradas_actuales,
        (SELECT COUNT(*)::int FROM route_stops) AS asociaciones_actuales
    `);
    console.log('Registros actuales:', conteos.rows[0]);

    // Salir sin escribir si no se pasó la bandera --apply
    if (!aplicar) {
      console.log('\nSimulación terminada. No se modificó la base de datos.');
      console.log('Revisa los conteos. Para importar explícitamente, usa:');
      console.log('node scripts/importar-datos-gis.js --apply');
      return;
    }

    // Ejecutar upsert de rutas y paradas y reconstruir route_stops dentro de una transacción atómica
    await client.query('BEGIN');
    try {
      const routeIds = new Map();
      const stopIds = new Map();

      // Insertar o actualizar rutas por externalId y mapear sus id internos en PostgreSQL
      for (const ruta of datos.rutas) {
        const result = await client.query(`
          INSERT INTO routes (code, name, description, "isActive", "externalId", "baseCode", direction)
          VALUES ($1, $2, $3, TRUE, $4, $5, $6)
          ON CONFLICT ("externalId") DO UPDATE SET
            code = EXCLUDED.code,
            name = EXCLUDED.name,
            description = EXCLUDED.description,
            "baseCode" = EXCLUDED."baseCode",
            direction = EXCLUDED.direction
          RETURNING id
        `, [ruta.code, ruta.name, ruta.description, ruta.externalId, ruta.baseCode, ruta.direction]);
        routeIds.set(ruta.externalId, result.rows[0].id);
      }

      // Insertar o actualizar paradas por externalId y mapear sus id internos en PostgreSQL
      for (const parada of datos.paradas) {
        const result = await client.query(`
          INSERT INTO stops (name, address, latitude, longitude, description, "isActive", "externalId")
          VALUES ($1, $2, $3, $4, $5, TRUE, $6)
          ON CONFLICT ("externalId") DO UPDATE SET
            name = EXCLUDED.name,
            address = EXCLUDED.address,
            latitude = EXCLUDED.latitude,
            longitude = EXCLUDED.longitude,
            description = EXCLUDED.description
          RETURNING id
        `, [parada.name, parada.address, parada.latitude, parada.longitude, parada.description, parada.externalId]);
        stopIds.set(parada.externalId, result.rows[0].id);
      }

      // Reemplazar asociaciones previas únicamente para las rutas importadas en esta ejecución
      const idsRutasImportadas = [...routeIds.values()];
      if (idsRutasImportadas.length) {
        // Se reconstruyen únicamente las asociaciones de las rutas GIS importadas.
        await client.query('DELETE FROM route_stops WHERE "routeId" = ANY($1::int[])', [idsRutasImportadas]);
      }

      // Insertar las nuevas asociaciones ordenadas por secuencia en route_stops
      let asociacionesGuardadas = 0;
      for (const [routeExternalId, asociaciones] of datos.asociacionesPorRuta) {
        const routeId = routeIds.get(routeExternalId);
        if (!routeId) continue;

        for (const asociacion of asociaciones) {
          const stopId = stopIds.get(asociacion.stopExternalId);
          if (!stopId) continue;

          await client.query(`
            INSERT INTO route_stops ("routeId", "stopId", sequence)
            VALUES ($1, $2, $3)
          `, [routeId, stopId, asociacion.sequence]);
          asociacionesGuardadas++;
        }
      }

      await client.query('COMMIT');
      console.log('\n===== IMPORTACIÓN COMPLETADA =====');
      console.log(`Rutas procesadas: ${routeIds.size}`);
      console.log(`Paradas procesadas: ${stopIds.size}`);
      console.log(`Asociaciones guardadas: ${asociacionesGuardadas}`);
    } catch (error) {
      // Revertir todos los cambios si ocurre cualquier error durante la importación
      await client.query('ROLLBACK');
      throw error;
    }
  } finally {
    // Cerrar siempre la conexión del cliente PostgreSQL
    await client.end();
  }
}

// Capturar errores de nivel superior y establecer código de salida no cero
ejecutar().catch((error) => {
  console.error('\nERROR EN LA IMPORTACIÓN GIS:', error.message);
  process.exitCode = 1;
});