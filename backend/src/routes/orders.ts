import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { requireAuth, AuthedRequest } from '../middleware/auth';

const router = Router();

const ESTADOS = ['pendiente', 'confirmado', 'preparando', 'listo', 'en_camino', 'entregado', 'cancelado'] as const;

// A qué estados se puede pasar desde cada estado (evita saltos raros, ej. de "pendiente" a "entregado").
const TRANSICIONES_VALIDAS: Record<string, string[]> = {
  pendiente: ['confirmado', 'cancelado'],
  confirmado: ['preparando', 'cancelado'],
  preparando: ['listo', 'cancelado'],
  listo: ['en_camino', 'entregado', 'cancelado'],
  en_camino: ['entregado', 'cancelado'],
  entregado: [],
  cancelado: [],
};

const createOrderSchema = z.object({
  vendorId: z.string().uuid(),
  items: z.array(z.object({ productId: z.string().uuid(), cantidad: z.number().int().positive() })).min(1),
  puntoEntrega: z.string().trim().min(1),
  metodoPago: z.enum(['efectivo', 'transferencia']),
  notas: z.string().trim().optional(),
});

router.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' });
  }
  const input = parsed.data;

  const { rows: vendorRows } = await pool.query(`SELECT estado_aprobacion FROM vendors WHERE id = $1`, [input.vendorId]);
  if (vendorRows.length === 0 || vendorRows[0].estado_aprobacion !== 'aprobado') {
    return res.status(409).json({ error: 'Este negocio no está disponible por ahora.' });
  }

  const productIds = input.items.map((i) => i.productId);
  const { rows: products } = await pool.query(
    `SELECT * FROM products WHERE id = ANY($1::uuid[]) AND vendor_id = $2`,
    [productIds, input.vendorId]
  );

  if (products.length !== input.items.length) {
    return res.status(400).json({ error: 'Alguno de los productos ya no existe o no pertenece a este vendedor.' });
  }
  const noDisponible = products.find((p) => !p.disponible);
  if (noDisponible) {
    return res.status(409).json({ error: `"${noDisponible.nombre}" ya no está disponible.` });
  }

  const productById = new Map(products.map((p) => [p.id, p]));
  let total = 0;
  for (const item of input.items) {
    const product = productById.get(item.productId)!;
    total += Number(product.precio) * item.cantidad;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows: orderRows } = await client.query(
      `INSERT INTO orders (vendor_id, buyer_id, total, punto_entrega, metodo_pago, notas)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING *`,
      [input.vendorId, req.userId, total, input.puntoEntrega, input.metodoPago, input.notas ?? null]
    );
    const order = orderRows[0];

    for (const item of input.items) {
      const product = productById.get(item.productId)!;
      await client.query(
        `INSERT INTO order_items (order_id, product_id, nombre, precio, cantidad) VALUES ($1,$2,$3,$4,$5)`,
        [order.id, product.id, product.nombre, product.precio, item.cantidad]
      );
    }

    await client.query('COMMIT');

    const items = input.items.map((item) => {
      const product = productById.get(item.productId)!;
      return { productId: product.id, nombre: product.nombre, precio: Number(product.precio), cantidad: item.cantidad };
    });

    res.status(201).json({ order: toPublicOrder(order, items) });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Error creando el pedido:', err);
    res.status(500).json({ error: 'No se pudo crear el pedido, intenta de nuevo.' });
  } finally {
    client.release();
  }
});

router.get('/mine', requireAuth, async (req: AuthedRequest, res) => {
  const orders = await fetchOrdersWithItems(`o.buyer_id = $1`, [req.userId]);
  res.json({ orders });
});

router.get('/vendor', requireAuth, async (req: AuthedRequest, res) => {
  const { rows: vendorRows } = await pool.query(`SELECT id FROM vendors WHERE owner_user_id = $1`, [req.userId]);
  if (vendorRows.length === 0) return res.status(404).json({ error: 'No tienes un negocio registrado.' });

  const orders = await fetchOrdersWithItems(`o.vendor_id = $1`, [vendorRows[0].id]);
  res.json({ orders });
});

router.get('/:id', requireAuth, async (req: AuthedRequest, res) => {
  const orders = await fetchOrdersWithItems(`o.id = $1`, [req.params.id]);
  if (orders.length === 0) return res.status(404).json({ error: 'Pedido no encontrado.' });

  const order = orders[0];
  const { rows: vendorRows } = await pool.query(`SELECT owner_user_id FROM vendors WHERE id = $1`, [order.vendorId]);
  const esComprador = order.buyerId === req.userId;
  const esVendedor = vendorRows[0]?.owner_user_id === req.userId;
  if (!esComprador && !esVendedor) return res.status(403).json({ error: 'No puedes ver este pedido.' });

  res.json({ order });
});

const updateStatusSchema = z.object({
  estado: z.enum(ESTADOS),
});

router.patch('/:id/status', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = updateStatusSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Estado inválido.' });

  const { rows } = await pool.query(
    `SELECT o.*, v.owner_user_id FROM orders o JOIN vendors v ON v.id = o.vendor_id WHERE o.id = $1`,
    [req.params.id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'Pedido no encontrado.' });
  const order = rows[0];

  if (order.owner_user_id !== req.userId) {
    return res.status(403).json({ error: 'Solo el vendedor puede actualizar el estado de este pedido.' });
  }

  const permitidos = TRANSICIONES_VALIDAS[order.estado] ?? [];
  if (!permitidos.includes(parsed.data.estado)) {
    return res.status(409).json({ error: `No puedes pasar de "${order.estado}" a "${parsed.data.estado}".` });
  }

  const updated = await pool.query(`UPDATE orders SET estado = $1 WHERE id = $2 RETURNING *`, [parsed.data.estado, req.params.id]);
  const { rows: items } = await pool.query(`SELECT * FROM order_items WHERE order_id = $1`, [req.params.id]);
  res.json({ order: toPublicOrder(updated.rows[0], items.map(toPublicOrderItem)) });
});

async function fetchOrdersWithItems(whereClause: string, params: any[]) {
  const { rows: orderRows } = await pool.query(
    `SELECT o.*, v.nombre AS vendor_nombre, u.nombre AS buyer_nombre
     FROM orders o
     JOIN vendors v ON v.id = o.vendor_id
     JOIN users u ON u.id = o.buyer_id
     WHERE ${whereClause}
     ORDER BY o.created_at DESC`,
    params
  );

  if (orderRows.length === 0) return [];

  const orderIds = orderRows.map((o) => o.id);
  const { rows: itemRows } = await pool.query(`SELECT * FROM order_items WHERE order_id = ANY($1::uuid[])`, [orderIds]);
  const itemsByOrder = new Map<string, any[]>();
  for (const item of itemRows) {
    const list = itemsByOrder.get(item.order_id) ?? [];
    list.push(toPublicOrderItem(item));
    itemsByOrder.set(item.order_id, list);
  }

  return orderRows.map((o) => toPublicOrder(o, itemsByOrder.get(o.id) ?? [], o.vendor_nombre, o.buyer_nombre));
}

function toPublicOrderItem(row: any) {
  return { productId: row.product_id, nombre: row.nombre, precio: Number(row.precio), cantidad: row.cantidad };
}

function toPublicOrder(row: any, items: any[], vendorNombre?: string, buyerNombre?: string) {
  return {
    id: row.id,
    vendorId: row.vendor_id,
    vendorNombre: vendorNombre ?? undefined,
    buyerId: row.buyer_id,
    buyerNombre: buyerNombre ?? undefined,
    items,
    total: Number(row.total),
    estado: row.estado,
    puntoEntrega: row.punto_entrega,
    metodoPago: row.metodo_pago,
    notas: row.notas ?? undefined,
    creadoEn: new Date(row.created_at).getTime(),
  };
}

export default router;
