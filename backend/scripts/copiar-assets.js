// Copia a dist/ los archivos que tsc no compila: el esquema SQL y el panel web.
const fs = require('fs');
fs.copyFileSync('src/db/schema.sql', 'dist/db/schema.sql');
fs.cpSync('src/panel', 'dist/panel', { recursive: true });
