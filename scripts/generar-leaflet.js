// Copia Leaflet (JS y CSS) dentro de la app como texto, para que el mapa no dependa de un CDN.
// Úsalo si actualizas la versión de leaflet:  node scripts/generar-leaflet.js
const fs = require('fs');
const path = require('path');

const dist = path.join(__dirname, '..', 'node_modules', 'leaflet', 'dist');
const version = require('leaflet/package.json').version;
const js = fs.readFileSync(path.join(dist, 'leaflet.js'), 'utf8');
const css = fs.readFileSync(path.join(dist, 'leaflet.css'), 'utf8');
if (/<\/script/i.test(js) || /<\/style/i.test(css)) throw new Error('Leaflet contiene una etiqueta de cierre; no se puede incrustar.');

const salida = path.join(__dirname, '..', 'src', 'lib', 'leafletBundle.ts');
fs.writeFileSync(
  salida,
  `// ARCHIVO GENERADO por scripts/generar-leaflet.js. No lo edites a mano.\n` +
    `// Leaflet ${version} — BSD 2-Clause, © Volodymyr Agafonkin, CloudMade.\n` +
    `/* eslint-disable */\n` +
    `export const LEAFLET_VERSION = ${JSON.stringify(version)};\n` +
    `export const LEAFLET_CSS = ${JSON.stringify(css)};\n` +
    `export const LEAFLET_JS = ${JSON.stringify(js)};\n`
);
console.log(`Listo: ${path.relative(process.cwd(), salida)} (Leaflet ${version})`);
