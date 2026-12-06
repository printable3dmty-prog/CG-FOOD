import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import { pool } from './pool';

async function migrate() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  const sql = fs.readFileSync(schemaPath, 'utf-8');

  console.log('Aplicando esquema de base de datos...');
  await pool.query(sql);
  console.log('Listo. Tablas creadas o ya existentes.');
  await pool.end();
}

migrate().catch((err) => {
  console.error('Error al migrar la base de datos:', err);
  process.exit(1);
});
