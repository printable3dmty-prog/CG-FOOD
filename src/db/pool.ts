import { Pool } from 'pg';

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error('Falta la variable de entorno DATABASE_URL.');
}

// Railway (y la mayoría de proveedores en la nube) requieren SSL para conectarse
// a la base de datos desde fuera de su propia red, pero en desarrollo local
// (localhost) no se usa SSL. Detectamos el caso local automáticamente.
const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

export const pool = new Pool({
  connectionString,
  ssl: isLocal ? false : { rejectUnauthorized: false },
});

pool.on('error', (err) => {
  // Errores en clientes inactivos del pool no deben tumbar el servidor.
  console.error('Error inesperado en el pool de PostgreSQL:', err);
});
