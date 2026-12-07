import { Router } from 'express';
import { MENSAJE_FILTRO, sinPalabrasProhibidas } from '../lib/filtro';
import { z } from 'zod';
import { pool } from '../db/pool';
import { requireAuth, optionalAuth, AuthedRequest } from '../middleware/auth';
import { EstadoRevision, leerImagen, mandarARevision, revisiones } from '../lib/imagenes';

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
  // Al dueño también se le dice qué fotos siguen en revisión o fueron rechazadas.
  const esDueno = !!req.userId && vendor[0].owner_user_id === req.userId;
  const rev = esDueno ? await revisiones('producto', rows.map((r) => r.id)) : new Map();
  res.json({ products: rows.map((r) => toPublicProduct(r, esDueno ? rev.get(r.id) ?? null : undefined)) });
});

const nombreProducto = z.string().trim().min(1, 'Escribe el nombre del producto.').max(60, 'El nombre es muy largo (máximo 60).').refine(sinPalabrasProhibidas, MENSAJE_FILTRO);
const descripcionProducto = z.string().trim().max(300, 'La descripción es muy larga (máximo 300).').refine(sinPalabrasProhibidas, MENSAJE_FILTRO);

const createProductSchema = z.object({
  vendorId: z.string().uuid(),
  nombre: nombreProducto,
  descripcion: descripcionProducto.default(''),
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
  res.status(201).json({ product: toPublicProduct(rows[0], null) });
});

const updateProductSchema = z.object({
  nombre: nombreProducto.optional(),
  descripcion: descripcionProducto.optional(),
  precio: z.number().positive().max(100000).optional(),
  categoria: z.string().trim().min(1).optional(),
  disponible: z.boolean().optional(),
  emoji: z.string().trim().min(1).max(16).optional(),
});

router.patch('/:id', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = updateProductSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' });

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
  res.json({ product: toPublicProduct(rows[0], null) });
});

// ===== Foto del producto =====

const fotoSchema = z.object({
  base64: z.string().min(100),
  mime: z.enum(['image/jpeg', 'image/png', 'image/webp']).default('image/jpeg'),
});

async function productoDelUsuario(productId: string, userId: string) {
  const { rows } = await pool.query(
    `SELECT p.id, p.vendor_id, v.owner_user_id FROM products p JOIN vendors v ON v.id = p.vendor_id WHERE p.id = $1`,
    [productId]
  );
  if (rows.length === 0) return 'no_existe';
  return rows[0].owner_user_id === userId ? { vendorId: rows[0].vendor_id as string } : 'ajeno';
}

router.put('/:id/foto', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = fotoSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Foto inválida.' });
  const id = String(req.params.id);
  const dueno = await productoDelUsuario(id, req.userId!);
  if (dueno === 'no_existe') return res.status(404).json({ error: 'Producto no encontrado.' });
  if (dueno === 'ajeno') return res.status(403).json({ error: 'No puedes editar este producto.' });

  const img = leerImagen(parsed.data.base64);
  if ('error' in img) return res.status(img.status).json({ error: img.error });

  // No se publica al momento: el equipo la revisa (24 a 48 h). Mientras, se sigue viendo la anterior.
  await mandarARevision('producto', id, dueno.vendorId, img);
  const { rows } = await pool.query(`SELECT * FROM products WHERE id = $1`, [id]);
  const rev = await revisiones('producto', [id]);
  res.json({ product: toPublicProduct(rows[0], rev.get(id) ?? null) });
});

router.delete('/:id/foto', requireAuth, async (req: AuthedRequest, res) => {
  const id = String(req.params.id);
  const dueno = await productoDelUsuario(id, req.userId!);
  if (dueno === 'no_existe') return res.status(404).json({ error: 'Producto no encontrado.' });
  if (dueno === 'ajeno') return res.status(403).json({ error: 'No puedes editar este producto.' });
  await pool.query(`DELETE FROM product_fotos WHERE product_id = $1`, [id]);
  await pool.query(`DELETE FROM imagenes_revision WHERE tipo = 'producto' AND ref_id = $1 AND estado = 'pendiente'`, [id]);
  const { rows } = await pool.query(`UPDATE products SET foto_actualizada_at = NULL WHERE id = $1 RETURNING *`, [id]);
  res.json({ product: toPublicProduct(rows[0], null) });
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

// revision: solo para el dueño (undefined = no se manda).
function toPublicProduct(row: any, revision?: EstadoRevision | null) {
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
    ...(revision !== undefined ? { fotoRevision: revision } : {}),
  };
}

export default router;
