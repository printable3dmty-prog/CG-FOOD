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

// ===== Foto del producto =====

const MAX_FOTO_BYTES = 1_500_000;
const fotoSchema = z.object({
  base64: z.string().min(100),
  mime: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
});

async function productoDelUsuario(productId: string, userId: string) {
  const { rows } = await pool.query(
    `SELECT p.id, v.owner_user_id FROM products p JOIN vendors v ON v.id = p.vendor_id WHERE p.id = $1`,
    [productId]
  );
  if (rows.length === 0) return 'no_existe';
  return rows[0].owner_user_id === userId ? 'ok' : 'ajeno';
}

router.put('/:id/foto', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = fotoSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Foto inválida.' });
  const id = String(req.params.id);
  const dueno = await productoDelUsuario(id, req.userId!);
  if (dueno === 'no_existe') return res.status(404).json({ error: 'Producto no encontrado.' });
  if (dueno === 'ajeno') return res.status(403).json({ error: 'No puedes editar este producto.' });

  const datos = Buffer.from(parsed.data.base64.replace(/^data:[^,]+,/, ''), 'base64');
  if (datos.length > MAX_FOTO_BYTES) return res.status(413).json({ error: 'La foto es muy pesada (máximo 1.5 MB).' });
  const esJpeg = datos[0] === 0xff && datos[1] === 0xd8;
  const esPng = datos[0] === 0x89 && datos[1] === 0x50;
  const esWebp = datos.subarray(8, 12).toString('ascii') === 'WEBP';
  if (!esJpeg && !esPng && !esWebp) return res.status(400).json({ error: 'El archivo no es una imagen.' });
  const mime = esJpeg ? 'image/jpeg' : esPng ? 'image/png' : 'image/webp';

  await pool.query(
    `INSERT INTO product_fotos (product_id, mime, datos, updated_at) VALUES ($1, $2, $3, now())
     ON CONFLICT (product_id) DO UPDATE SET mime = EXCLUDED.mime, datos = EXCLUDED.datos, updated_at = now()`,
    [id, mime, datos]
  );
  const { rows } = await pool.query(`UPDATE products SET foto_actualizada_at = now() WHERE id = $1 RETURNING *`, [id]);
  res.json({ product: toPublicProduct(rows[0]) });
});

router.delete('/:id/foto', requireAuth, async (req: AuthedRequest, res) => {
  const id = String(req.params.id);
  const dueno = await productoDelUsuario(id, req.userId!);
  if (dueno === 'no_existe') return res.status(404).json({ error: 'Producto no encontrado.' });
  if (dueno === 'ajeno') return res.status(403).json({ error: 'No puedes editar este producto.' });
  await pool.query(`DELETE FROM product_fotos WHERE product_id = $1`, [id]);
  const { rows } = await pool.query(`UPDATE products SET foto_actualizada_at = NULL WHERE id = $1 RETURNING *`, [id]);
  res.json({ product: toPublicProduct(rows[0]) });
});

// Pública: la URL cambia (?v=) cada vez que se reemplaza la foto, así que se puede cachear para siempre.
router.get('/:id/foto', async (req, res) => {
  const { rows } = await pool.query(`SELECT mime, datos FROM product_fotos WHERE product_id = $1`, [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: 'Sin foto.' });
  res.setHeader('Content-Type', rows[0].mime);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(rows[0].datos);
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
    fotoUrl: row.foto_actualizada_at ? `/products/${row.id}/foto?v=${new Date(row.foto_actualizada_at).getTime()}` : null,
  };
}

export default router;
