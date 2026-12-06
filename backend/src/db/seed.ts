import 'dotenv/config';
import { pool } from './pool';

// Los mismos datos de ejemplo que traía la app cuando todo era mock,
// para que al conectar el backend real la app no se vea vacía.
const VENDORS = [
  { nombre: 'Cocina de Vale', tipo: 'estudiante', categoria: 'Comida corrida', calificacion: 4.8, tiempo_entrega_min: 15, tiempo_entrega_max: 25, ubicacion: 'Explanada Central', emoji: '🍲', color_fondo: '#FFE8DE', abierto: true },
  { nombre: 'Tacos El Ingeniero', tipo: 'estudiante', categoria: 'Comida corrida', calificacion: 4.6, tiempo_entrega_min: 10, tiempo_entrega_max: 20, ubicacion: 'Facultad de Ingeniería', emoji: '🌮', color_fondo: '#FFF3D6', abierto: true },
  { nombre: 'Postres Nena', tipo: 'estudiante', categoria: 'Postres', calificacion: 4.9, tiempo_entrega_min: 10, tiempo_entrega_max: 15, ubicacion: 'Edificio de Humanidades', emoji: '🍰', color_fondo: '#FDE2F3', abierto: true },
  { nombre: 'Café Central', tipo: 'negocio', categoria: 'Bebidas', calificacion: 4.5, tiempo_entrega_min: 5, tiempo_entrega_max: 15, ubicacion: 'Biblioteca Central', emoji: '☕', color_fondo: '#E4E9FF', abierto: true },
];

const PRODUCTS_BY_VENDOR_INDEX: Record<number, { nombre: string; descripcion: string; precio: number; categoria: string; emoji: string }[]> = {
  0: [
    { nombre: 'Plato del día: Milanesa', descripcion: 'Milanesa, arroz, frijoles y ensalada', precio: 65, categoria: 'Comida corrida', emoji: '🍛' },
    { nombre: 'Guisado de pollo', descripcion: 'Con arroz y tortillas hechas a mano', precio: 55, categoria: 'Comida corrida', emoji: '🍗' },
    { nombre: 'Agua fresca', descripcion: 'Jamaica, horchata o limón', precio: 15, categoria: 'Bebidas', emoji: '🥤' },
  ],
  1: [
    { nombre: 'Orden de tacos (5pz)', descripcion: 'Al pastor, bistec o suadero', precio: 45, categoria: 'Comida corrida', emoji: '🌮' },
    { nombre: 'Quesadilla especial', descripcion: 'Con queso y guisado a elegir', precio: 30, categoria: 'Comida corrida', emoji: '🧀' },
  ],
  2: [
    { nombre: 'Rebanada de pastel', descripcion: 'Chocolate, zanahoria o tres leches', precio: 35, categoria: 'Postres', emoji: '🍰' },
    { nombre: 'Galletas artesanales (3pz)', descripcion: 'Avena, chispas o nuez', precio: 25, categoria: 'Postres', emoji: '🍪' },
  ],
  3: [
    { nombre: 'Café americano', descripcion: 'Grano 100% arábica', precio: 28, categoria: 'Bebidas', emoji: '☕' },
    { nombre: 'Capuchino', descripcion: 'Con leche vaporizada', precio: 38, categoria: 'Bebidas', emoji: '☕' },
  ],
};

async function seed() {
  const { rows: existing } = await pool.query('SELECT COUNT(*)::int AS count FROM vendors');
  if (existing[0].count > 0) {
    console.log('Ya hay vendedores en la base de datos, no se vuelve a sembrar. (Borra la tabla "vendors" si quieres reiniciar los datos de ejemplo.)');
    await pool.end();
    return;
  }

  console.log('Insertando vendedores y productos de ejemplo...');
  for (let i = 0; i < VENDORS.length; i++) {
    const v = VENDORS[i];
    const { rows } = await pool.query(
      `INSERT INTO vendors (nombre, tipo, categoria, calificacion, tiempo_entrega_min, tiempo_entrega_max, ubicacion, emoji, color_fondo, abierto)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [v.nombre, v.tipo, v.categoria, v.calificacion, v.tiempo_entrega_min, v.tiempo_entrega_max, v.ubicacion, v.emoji, v.color_fondo, v.abierto]
    );
    const vendorId = rows[0].id;

    const productos = PRODUCTS_BY_VENDOR_INDEX[i] ?? [];
    for (const p of productos) {
      await pool.query(
        `INSERT INTO products (vendor_id, nombre, descripcion, precio, categoria, emoji) VALUES ($1,$2,$3,$4,$5,$6)`,
        [vendorId, p.nombre, p.descripcion, p.precio, p.categoria, p.emoji]
      );
    }
  }

  console.log('Listo. Datos de ejemplo insertados.');
  await pool.end();
}

seed().catch((err) => {
  console.error('Error al insertar datos de ejemplo:', err);
  process.exit(1);
});
