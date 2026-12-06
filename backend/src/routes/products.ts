import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { requireAuth, optionalAuth, AuthedRequest } from '../middleware/auth';

const router = Router();

// Productos de un negocio. Si el negocio aún no está aprobado, solo su dueño los ve.
router.get('/vendor/:vendorId', optionalAuth, async (req: AuthedRequest, res) => {
  const { rows: vendor } = await pool.query(`SELECT estado_aprobacion, owner_user_id FROM vendors WHERE id = $1`, [req.params.vendorId]);
  if (vendor.length === 0) return res.status(404).json({ error: 'Vendedor no encontrado.' });
  if (vendor[0].estado_aprobacion !== 'aprobado' && vendor[0].owner_user_id !== req.userId) {
    return res.status(404).json({ error: 'Vendedor no encontrado.' });
  }

  const { rows } = await pool.query(
    `SELECT * FROM products WHERE vendor_id = $1 ORDER BY created_at ASC`,
    [req.params.vendorId]
  );
  res.json({ products: rows.map(toPublicProduct) });
});

const createProductSchema = z.object({
  vendorId: z.string().uuid(),
  nombre: z.string().trim().min(1),
  descripcion: z.string().trim().default(''),
  precio: z.number().positive(),
  categoria: z.string().trim().min(1),
  emoji: z.string().trim().min(1).default('🍽️'),
});

async function assertOwnsVendor(userId: string, vendorId: string) {
  const { rows } = await pool.query(`SELECT id FROM vendors WHERE id = $1 AND owner_user_id = $2`, [vendorId, userId]);
  return rows.length > 0;
}

router.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = createProductSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' });
  }
  const p = parsed.data;

  const owns = await assertOwnsVendor(req.userId!, p.vendorId);
  if (!owns) return res.status(403).json({ error: 'No puedes agregar productos a este negocio.' });

  const { rows } = await pool.query(
    `INSERT INTO products (vendor_id, nombre, descripcion, precio, categoria, emoji)
     VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
    [p.vendorId, p.nombre, p.descripcion, p.precio, p.categoria, p.emoji]
  );
  res.status(201).json({ product: toPublicProduct(rows[0]) });
});

const updateProductSchema = z.object({
  nombre: z.string().trim().min(1).optional(),
  descripcion: z.string().trim().optional(),
  precio: z.number().positive().optional(),
  categoria: z.string().trim().min(1).optional(),
  disponible: z.boolean().optional(),
});

router.patch('/:id', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = updateProductSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos.' });

  const existing = await pool.query(
    `SELECT p.*, v.owner_user_id FROM products p JOIN vendors v ON v.id = p.vendor_id WHERE p.id = $1`,
    [req.params.id]
  );
  if (existing.rows.length === 0) return res.status(404).json({ error: 'Producto no encontrado.' });
  if (existing.rows[0].owner_user_id !== req.userId) return res.status(403).json({ error: 'No puedes editar este producto.' });

  const fields = parsed.data;
  const sets: string[] = [];
  const values: any[] = [];
  let i = 1;
  for (const [key, value] of Object.entries(fields)) {
    sets.push(`${key} = $${i++}`);
    values.push(value);
  }
  if (sets.length === 0) return res.status(400).json({ error: 'Nada que actualizar.' });

  values.push(req.params.id);
  const { rows } = await pool.query(`UPDATE products SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`, values);
  res.json({ product: toPublicProduct(rows[0]) });
});

router.delete('/:id', requireAuth, async (req: AuthedRequest, res) => {
  const existing = await pool.query(
    `SELECT p.id, v.owner_user_id FROM products p JOIN vendors v ON v.id = p.vendor_id WHERE p.id = $1`,
    [req.params.id]
  );
  if (existing.rows.length === 0) return res.status(404).json({ error: 'Producto no encontrado.' });
  if (existing.rows[0].owner_user_id !== req.userId) return res.status(403).json({ error: 'No puedes borrar este producto.' });

  await pool.query(`DELETE FROM products WHERE id = $1`, [req.params.id]);
  res.json({ ok: true });
});

function toPublicProduct(row: any) {
  return {
    id: row.id,
    vendorId: row.vendor_id,
    nombre: row.nombre,
    descripcion: row.descripcion,
    precio: Number(row.precio),
    categoria: row.categoria,
    disponible: row.disponible,
    emoji: row.emoji,
  };
}

export default router;
