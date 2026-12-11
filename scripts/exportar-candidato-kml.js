// Importar módulo nativo del sistema de archivos para leer GeoJSON y escribir el archivo KML
import fs from 'node:fs';

// Cargar la colección GeoJSON de geometrías candidatas de retorno para S4 y S19
const datos = JSON.parse(
  fs.readFileSync(
    './scripts/candidato-retorno-s4-s19.geojson',
    'utf8'
  )
);

// Inicializar estructura XML base del documento KML 2.2
let kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
<name>Candidato S4 S19 retorno</name>
`;

// Convertir cada feature lineal del GeoJSON en un Placemark KML con altitud 0
for (const feature of datos.features) {
  const coordenadas = feature.geometry.coordinates
    .map(punto => `${punto[0]},${punto[1]},0`)
    .join(' ');

  kml += `
<Placemark>
  <name>${feature.properties.ruta}</name>
  <LineString>
    <coordinates>${coordenadas}</coordinates>
  </LineString>
</Placemark>
`;
}

// Cerrar etiquetas del documento KML
kml += `
</Document>
</kml>`;

// Exportar el contenido KML generado a disco en UTF-8
fs.writeFileSync(
  './scripts/candidato-retorno-s4-s19.kml',
  kml,
  'utf8'
);

// Confirmar en consola la ruta del archivo KML generado
console.log(
  'Archivo generado: scripts/candidato-retorno-s4-s19.kml'
);