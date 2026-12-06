import { Router } from 'express';
import { notificarDuenoDeNegocio, notificarUsuarios } from '../lib/push';
import { z } from 'zod';
import { pool } from '../db/pool';
import { requireAuth, AuthedRequest } from '../middleware/auth';
import { crearPreferencia, mercadoPagoConfigurado } from '../lib/mercadopago';
import { sincronizarPagoPendiente } from '../lib/pagos';
import { congelarDesglose } from '../lib/liquidaciones';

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
  metodoPago: z.enum(['efectivo', 'transferencia', 'mercadopago']),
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
  if (input.metodoPago === 'mercadopago' && !mercadoPagoConfigurado()) {
    return res.status(503).json({ error: 'El pago en línea no está disponible por ahora. Elige otro método.' });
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
      `INSERT INTO orders (vendor_id, buyer_id, total, punto_entrega, metodo_pago, notas, pago_estado)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
      [input.vendorId, req.userId, total, input.puntoEntrega, input.metodoPago, input.notas ?? null,
       input.metodoPago === 'mercadopago' ? 'pendiente' : 'no_aplica']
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

    // Pago en línea: se crea el cobro en Mercado Pago con el total calculado aquí.
    let orderRow = order;
    if (input.metodoPago === 'mercadopago') {
      try {
        const { rows: buyer } = await pool.query(`SELECT correo FROM users WHERE id = $1`, [req.userId]);
        const { rows: vend } = await pool.query(`SELECT nombre FROM vendors WHERE id = $1`, [input.vendorId]);
        const pref = await crearPreferencia({
          orderId: order.id,
          titulo: `Pedido CG-FOOD - ${vend[0]?.nombre ?? 'Comida'}`,
          total,
          correoComprador: buyer[0].correo,
        });
        const { rows: upd } = await pool.query(
          `UPDATE orders SET mp_preference_id = $1, mp_checkout_url = $2 WHERE id = $3 RETURNING *`,
          [pref.id, pref.checkoutUrl, order.id]
        );
        orderRow = upd[0];
      } catch (err) {
        console.error('Error creando el cobro en Mercado Pago:', err);
        await pool.query(`UPDATE orders SET pago_estado = 'rechazado', estado = 'cancelado' WHERE id = $1`, [order.id]);
        return res.status(502).json({ error: 'No se pudo iniciar el pago con Mercado Pago. Intenta de nuevo.' });
      }
    }

    const items = input.items.map((item) => {
      const product = productById.get(item.productId)!;
      return { productId: product.id, nombre: product.nombre, precio: Number(product.precio), cantidad: item.cantidad };
    });

    res.status(201).json({ order: toPublicOrder(orderRow, items) });

    // Efectivo/transferencia: el vendedor ve el pedido ya. En línea: se le avisa cuando se pague.
    if (input.metodoPago !== 'mercadopago') {
      notificarDuenoDeNegocio(input.vendorId, avisoPedidoNuevo(orderRow)).catch(() => {});
    }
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

  // Los pedidos en línea solo le llegan al vendedor cuando ya están pagados.
  const orders = await fetchOrdersWithItems(`o.vendor_id = $1 AND o.pago_estado NOT IN ('pendiente', 'rechazado')`, [
    vendorRows[0].id,
  ]);
  res.json({ orders });
});

router.get('/:id', requireAuth, async (req: AuthedRequest, res) => {
  let orders = await fetchOrdersWithItems(`o.id = $1`, [req.params.id]);
  if (orders.length === 0) return res.status(404).json({ error: 'Pedido no encontrado.' });
  if (orders[0].pagoEstado === 'pendiente' && orders[0].buyerId === req.userId) {
    await sincronizarPagoPendiente(orders[0].id);
    orders = await fetchOrdersWithItems(`o.id = $1`, [req.params.id]);
  }

  const order = orders[0];
  const { rows: vendorRows } = await pool.query(`SELECT owner_user_id FROM vendors WHERE id = $1`, [order.vendorId]);
  const esComprador = order.buyerId === req.userId;
  const esVendedor = vendorRows[0]?.owner_user_id === req.userId;
  if (!esComprador && !esVendedor) return res.status(403).json({ error: 'No puedes ver este pedido.' });
  if (!esComprador && (order.pagoEstado === 'pendiente' || order.pagoEstado === 'rechazado')) {
    return res.status(404).json({ error: 'Pedido no encontrado.' });
  }

  res.json({ order: esComprador ? order : { ...order, checkoutUrl: undefined } });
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

  if (order.pago_estado === 'pendiente' || order.pago_estado === 'rechazado') {
    return res.status(409).json({ error: 'Este pedido todavía no está pagado.' });
  }

  const permitidos = TRANSICIONES_VALIDAS[order.estado] ?? [];
  if (!permitidos.includes(parsed.data.estado)) {
    return res.status(409).json({ error: `No puedes pasar de "${order.estado}" a "${parsed.data.estado}".` });
  }

  const nuevo = parsed.data.estado;
  const client = await pool.connect();
  let updated;
  try {
    await client.query('BEGIN');
    updated = await client.query(
      `UPDATE orders SET estado = $1,
         entregado_at = CASE WHEN $1 = 'entregado' THEN now() ELSE entregado_at END,
         pago_estado = CASE WHEN $1 = 'cancelado' AND pago_estado = 'aprobado' THEN 'reembolso_pendiente' ELSE pago_estado END
       WHERE id = $2 AND estado = $3 RETURNING *`,
      [nuevo, req.params.id, order.estado]
    );
    if (updated.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'El pedido cambió mientras tanto. Actualiza e intenta de nuevo.' });
    }
    // Pedido pagado en línea y entregado: se calcula lo que le toca al vendedor.
    if (nuevo === 'entregado') await congelarDesglose(client, String(req.params.id));
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
  const { rows: items } = await pool.query(`SELECT * FROM order_items WHERE order_id = $1`, [req.params.id]);
  res.json({ order: toPublicOrder(updated.rows[0], items.map(toPublicOrderItem)) });

  const aviso = AVISO_ESTADO[nuevo];
  if (aviso) {
    const { rows: v } = await pool.query(`SELECT nombre FROM vendors WHERE id = $1`, [order.vendor_id]);
    notificarUsuarios([order.buyer_id], {
      titulo: aviso.titulo(v[0]?.nombre ?? 'Tu vendedor'),
      cuerpo: aviso.cuerpo(order.punto_entrega),
      data: { tipo: 'pedido', orderId: String(order.id) },
    }).catch(() => {});
  }
});

// Avisos al comprador cuando el vendedor cambia el estado de su pedido.
const AVISO_ESTADO: Record<string, { titulo: (vendedor: string) => string; cuerpo: (punto: string) => string }> = {
  confirmado: { titulo: (v) => `${v} aceptó tu pedido`, cuerpo: () => 'Te avisamos cuando esté listo.' },
  preparando: { titulo: (v) => `${v} está preparando tu pedido`, cuerpo: () => 'Ya casi.' },
  listo: { titulo: () => '¡Tu pedido está listo! 🍽️', cuerpo: (p) => `Pasa por él en ${p}.` },
  en_camino: { titulo: () => 'Tu pedido va en camino', cuerpo: (p) => `Te lo entregan en ${p}.` },
  entregado: { titulo: () => 'Pedido entregado', cuerpo: () => '¡Buen provecho!' },
  cancelado: { titulo: (v) => `${v} canceló tu pedido`, cuerpo: () => 'Si pagaste en línea, te devolvemos tu dinero.' },
};

export function avisoPedidoNuevo(order: { id: string; total: string | number; punto_entrega: string }) {
  return {
    titulo: `Nuevo pedido por ${'$'}${Number(order.total).toLocaleString('es-MX', { maximumFractionDigits: 2 })}`,
    cuerpo: `Entrega en ${order.punto_entrega}. Tócalo para verlo.`,
    data: { tipo: 'pedido_vendedor', orderId: String(order.id) },
  };
}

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
    pagoEstado: row.pago_estado,
    checkoutUrl: row.pago_estado === 'pendiente' ? row.mp_checkout_url ?? undefined : undefined,
  };
}

export default router;
