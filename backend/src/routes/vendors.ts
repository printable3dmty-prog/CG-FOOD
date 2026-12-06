import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { requireAuth, AuthedRequest } from '../middleware/auth';

const router = Router();

router.get('/', async (_req, res) => {
  const { rows } = await pool.query(`SELECT * FROM vendors ORDER BY created_at DESC`);
  res.json({ vendors: rows.map(toPublicVendor) });
});

router.get('/mine', requireAuth, async (req: AuthedRequest, res) => {
  const { rows } = await pool.query(`SELECT * FROM vendors WHERE owner_user_id = $1 LIMIT 1`, [req.userId]);
  if (rows.length === 0) return res.status(404).json({ error: 'Aún no tienes un negocio registrado.' });
  res.json({ vendor: toPublicVendor(rows[0]) });
});

router.get('/:id', async (req, res) => {
  const { rows } = await pool.query(`SELECT * FROM vendors WHERE id = $1`, [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: 'Vendedor no encontrado.' });
  res.json({ vendor: toPublicVendor(rows[0]) });
});

const createVendorSchema = z.object({
  nombre: z.string().trim().min(1),
  tipo: z.enum(['estudiante', 'negocio']).default('estudiante'),
  categoria: z.string().trim().min(1),
  ubicacion: z.string().trim().min(1),
  emoji: z.string().trim().min(1).default('🍽️'),
  colorFondo: z.string().trim().min(1).default('#FFE8DE'),
  // Declaración del vendedor de que es responsable de la higiene y salubridad de sus alimentos.
  // Opcional para no romper versiones anteriores de la app; las nuevas siempre la mandan en true.
  aceptaResponsabilidad: z.boolean().optional(),
});

// Crea el negocio del usuario autenticado (un usuario = un negocio, para esta primera versión).
router.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = createVendorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' });
  }

  const existing = await pool.query(`SELECT id FROM vendors WHERE owner_user_id = $1`, [req.userId]);
  if (existing.rows.length > 0) {
    return res.status(409).json({ error: 'Ya tienes un negocio registrado.' });
  }

  const v = parsed.data;
  const { rows } = await pool.query(
    `INSERT INTO vendors (owner_user_id, nombre, tipo, categoria, ubicacion, emoji, color_fondo, responsabilidad_aceptada_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [req.userId, v.nombre, v.tipo, v.categoria, v.ubicacion, v.emoji, v.colorFondo, v.aceptaResponsabilidad ? new Date() : null]
  );

  await pool.query(`UPDATE users SET rol = 'vendedor' WHERE id = $1`, [req.userId]);

  res.status(201).json({ vendor: toPublicVendor(rows[0]) });
});

const updateVendorSchema = z.object({
  nombre: z.string().trim().min(1).optional(),
  categoria: z.string().trim().min(1).optional(),
  ubicacion: z.string().trim().min(1).optional(),
  abierto: z.boolean().optional(),
});

router.patch('/:id', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = updateVendorSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos.' });

  const owned = await pool.query(`SELECT id FROM vendors WHERE id = $1 AND owner_user_id = $2`, [req.params.id, req.userId]);
  if (owned.rows.length === 0) return res.status(403).json({ error: 'No puedes editar este negocio.' });

  const fields = parsed.data;
  const sets: string[] = [];
  const values: any[] = [];
  let i = 1;
  for (const [key, value] of Object.entries(fields)) {
    const column = key === 'abierto' ? 'abierto' : key;
    sets.push(`${column} = $${i++}`);
    values.push(value);
  }
  if (sets.length === 0) return res.status(400).json({ error: 'Nada que actualizar.' });

  values.push(req.params.id);
  const { rows } = await pool.query(`UPDATE vendors SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`, values);
  res.json({ vendor: toPublicVendor(rows[0]) });
});

function toPublicVendor(row: any) {
  return {
    id: row.id,
    ownerUserId: row.owner_user_id,
    nombre: row.nombre,
    tipo: row.tipo,
    categoria: row.categoria,
    calificacion: Number(row.calificacion),
    tiempoEntregaMin: row.tiempo_entrega_min,
    tiempoEntregaMax: row.tiempo_entrega_max,
    ubicacion: row.ubicacion,
    emoji: row.emoji,
    colorFondo: row.color_fondo,
    abierto: row.abierto,
  };
}

export default router;
