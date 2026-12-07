
import fs from 'node:fs';

const datos = JSON.parse(
  fs.readFileSync(
    './scripts/candidato-retorno-s4-s19.geojson',
    'utf8'
  )
);

let kml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
<Document>
<name>Candidato S4 S19 retorno</name>
`;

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

kml += `
</Document>
</kml>`;

fs.writeFileSync(
  './scripts/candidato-retorno-s4-s19.kml',
  kml,
  'utf8'
);

console.log(
  'Archivo generado: scripts/candidato-retorno-s4-s19.kml'
);
