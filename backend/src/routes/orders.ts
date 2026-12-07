import { Router } from 'express';
import { notificarDuenoDeNegocio, notificarUsuarios } from '../lib/push';
import { z } from 'zod';
import { pool } from '../db/pool';
import { requireAuth, AuthedRequest } from '../middleware/auth';
import { crearPreferencia, mercadoPagoConfigurado } from '../lib/mercadopago';
import { sincronizarPagoPendiente } from '../lib/pagos';
import { congelarDesglose } from '../lib/liquidaciones';
import { DIAS_PARA_CALIFICAR, recalcularCalificacion } from '../lib/calificaciones';
import { estadoPreorden } from './vendors';
import { horaLocal } from '../lib/horas';
import { CAMPUS, dentroDelCampus } from '../lib/campus';
import { chatAbierto, chatDisponible, MAX_TEXTO_CHAT } from '../lib/chat';
import { nombreCorto } from '../lib/calificaciones';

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
  // Para "recoger" se usa el punto del vendedor; para "domicilio", dónde lo entregan dentro de CU.
  puntoEntrega: z.string().trim().max(160).optional(),
  modoEntrega: z.enum(['recoger', 'domicilio']).optional(),
  entregaCoordenadas: z.object({ lat: z.number(), lng: z.number() }).nullable().optional(),
  metodoPago: z.enum(['efectivo', 'transferencia', 'mercadopago']),
  notas: z.string().trim().optional(),
});

router.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' });
  }
  const input = parsed.data;

  const { rows: vendorRows } = await pool.query(
    `SELECT estado_aprobacion, abierto, llegada_at, ubicacion, acepta_recoger, acepta_domicilio FROM vendors WHERE id = $1`,
    [input.vendorId]
  );
  if (vendorRows.length === 0 || vendorRows[0].estado_aprobacion !== 'aprobado') {
    return res.status(409).json({ error: 'Este negocio no está disponible por ahora.' });
  }
  const vend = vendorRows[0];

  // Entrega. Las apps anteriores no mandan modoEntrega: se usa lo que acepte el vendedor.
  const modoEntrega = input.modoEntrega ?? (vend.acepta_domicilio && input.puntoEntrega ? 'domicilio' : 'recoger');
  let puntoEntrega: string;
  let entregaCoords: { lat: number; lng: number } | null = null;
  if (modoEntrega === 'recoger') {
    if (!vend.acepta_recoger) return res.status(409).json({ error: 'Este vendedor solo entrega llevándote el pedido.' });
    puntoEntrega = vend.ubicacion;
  } else {
    if (!vend.acepta_domicilio) return res.status(409).json({ error: 'Este vendedor solo entrega en su punto.' });
    if (!input.puntoEntrega) return res.status(400).json({ error: 'Escribe dónde te lo entregan dentro de Ciudad Universitaria.' });
    puntoEntrega = input.puntoEntrega;
    if (input.entregaCoordenadas) {
      if (!dentroDelCampus(input.entregaCoordenadas)) {
        return res.status(400).json({ error: `Solo hay entregas dentro de Ciudad Universitaria (a menos de ${CAMPUS.radioKm} km).` });
      }
      entregaCoords = input.entregaCoordenadas;
    }
  }
  // Con pre-orden activa el pedido se aparta para cuando el negocio llegue al campus.
  const preorden = estadoPreorden(vend);
  if (!vend.abierto && !preorden.preorden) {
    return res.status(409).json({ error: 'Este negocio está cerrado en este momento.' });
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
      `INSERT INTO orders (vendor_id, buyer_id, total, punto_entrega, metodo_pago, notas, pago_estado, es_preorden, llegada_at,
                           modo_entrega, entrega_lat, entrega_lng)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
      [input.vendorId, req.userId, total, puntoEntrega, input.metodoPago, input.notas ?? null,
       input.metodoPago === 'mercadopago' ? 'pendiente' : 'no_aplica',
       preorden.preorden, preorden.llegadaEn ? new Date(preorden.llegadaEn) : null,
       modoEntrega, entregaCoords?.lat ?? null, entregaCoords?.lng ?? null]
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
  const orders = await fetchOrdersWithItems(`o.buyer_id = $1`, [req.userId], req.userId);
  res.json({ orders });
});

router.get('/vendor', requireAuth, async (req: AuthedRequest, res) => {
  const { rows: vendorRows } = await pool.query(`SELECT id FROM vendors WHERE owner_user_id = $1`, [req.userId]);
  if (vendorRows.length === 0) return res.status(404).json({ error: 'No tienes un negocio registrado.' });

  // Los pedidos en línea solo le llegan al vendedor cuando ya están pagados.
  const orders = await fetchOrdersWithItems(
    `o.vendor_id = $1 AND o.pago_estado NOT IN ('pendiente', 'rechazado')`,
    [vendorRows[0].id],
    req.userId
  );
  res.json({ orders });
});

router.get('/:id', requireAuth, async (req: AuthedRequest, res) => {
  let orders = await fetchOrdersWithItems(`o.id = $1`, [req.params.id], req.userId);
  if (orders.length === 0) return res.status(404).json({ error: 'Pedido no encontrado.' });
  if (orders[0].pagoEstado === 'pendiente' && orders[0].buyerId === req.userId) {
    await sincronizarPagoPendiente(orders[0].id);
    orders = await fetchOrdersWithItems(`o.id = $1`, [req.params.id], req.userId);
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

// ---------- Chat del pedido ----------

// Devuelve el pedido si el usuario es el comprador o el dueño del negocio.
async function pedidoParaChat(orderId: string, userId: string) {
  const { rows } = await pool.query(
    `SELECT o.*, v.owner_user_id, v.nombre AS vendor_nombre, u.nombre AS buyer_nombre
     FROM orders o JOIN vendors v ON v.id = o.vendor_id JOIN users u ON u.id = o.buyer_id
     WHERE o.id = $1`,
    [orderId]
  );
  const o = rows[0];
  if (!o) return null;
  const esComprador = o.buyer_id === userId;
  const esVendedor = o.owner_user_id === userId;
  if (!esComprador && !esVendedor) return null;
  // El vendedor no ve pedidos en línea sin pagar.
  if (!esComprador && !chatDisponible(o)) return null;
  return { o, esComprador };
}

function toPublicMensaje(m: any, userId: string) {
  return { id: m.id, texto: m.texto, mio: m.autor_id === userId, creadoEn: new Date(m.created_at).getTime() };
}

// Mensajes del chat (opcional ?despues=<ms> para traer solo los nuevos). Los marca como leídos.
router.get('/:id/mensajes', requireAuth, async (req: AuthedRequest, res) => {
  const p = await pedidoParaChat(String(req.params.id), req.userId!);
  if (!p) return res.status(404).json({ error: 'Pedido no encontrado.' });
  const despues = Number(req.query.despues);
  const { rows } = await pool.query(
    `SELECT * FROM order_mensajes WHERE order_id = $1 ${Number.isFinite(despues) && despues > 0 ? "AND date_trunc('milliseconds', created_at) > $2" : ''}
     ORDER BY created_at ASC LIMIT 500`,
    Number.isFinite(despues) && despues > 0 ? [p.o.id, new Date(despues)] : [p.o.id]
  );
  await pool.query(
    `UPDATE orders SET ${p.esComprador ? 'chat_leido_comprador_at' : 'chat_leido_vendedor_at'} = now() WHERE id = $1`,
    [p.o.id]
  );
  res.json({
    mensajes: rows.map((m) => toPublicMensaje(m, req.userId!)),
    chat: {
      disponible: chatDisponible(p.o),
      abierto: chatAbierto(p.o),
      con: p.esComprador ? p.o.vendor_nombre : nombreCorto(p.o.buyer_nombre),
    },
  });
});

const mensajeSchema = z.object({
  texto: z.string().trim().min(1, 'Escribe un mensaje.').max(MAX_TEXTO_CHAT, `Máximo ${MAX_TEXTO_CHAT} caracteres.`),
});

router.post('/:id/mensajes', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = mensajeSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Mensaje inválido.' });
  const p = await pedidoParaChat(String(req.params.id), req.userId!);
  if (!p) return res.status(404).json({ error: 'Pedido no encontrado.' });
  if (!chatDisponible(p.o)) return res.status(409).json({ error: 'El chat se abre cuando se confirme tu pago.' });
  if (!chatAbierto(p.o)) return res.status(409).json({ error: 'Este chat ya se cerró.' });

  const { rows } = await pool.query(
    `INSERT INTO order_mensajes (order_id, autor_id, texto) VALUES ($1,$2,$3) RETURNING *`,
    [p.o.id, req.userId, parsed.data.texto]
  );
  await pool.query(
    `UPDATE orders SET ${p.esComprador ? 'chat_leido_comprador_at' : 'chat_leido_vendedor_at'} = now() WHERE id = $1`,
    [p.o.id]
  );
  res.status(201).json({ mensaje: toPublicMensaje(rows[0], req.userId!) });

  const texto = parsed.data.texto;
  notificarUsuarios([p.esComprador ? p.o.owner_user_id : p.o.buyer_id], {
    titulo: p.esComprador ? `💬 ${nombreCorto(p.o.buyer_nombre)} (pedido)` : `💬 ${p.o.vendor_nombre}`,
    cuerpo: texto.length > 120 ? texto.slice(0, 117) + '…' : texto,
    data: { tipo: 'chat', orderId: String(p.o.id), para: p.esComprador ? 'vendedor' : 'comprador' },
  }).catch(() => {});
});

const calificacionSchema = z.object({
  estrellas: z.number().int().min(1, 'Elige de 1 a 5 estrellas.').max(5, 'Elige de 1 a 5 estrellas.'),
  comentario: z.string().trim().max(300, 'El comentario puede tener hasta 300 caracteres.').optional(),
});

// El comprador califica su pedido entregado. Puede cambiar su calificación durante unos días.
router.post('/:id/calificacion', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = calificacionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' });

  const { rows } = await pool.query(`SELECT id, vendor_id, buyer_id, estado, entregado_at FROM orders WHERE id = $1`, [req.params.id]);
  const order = rows[0];
  if (!order || order.buyer_id !== req.userId) return res.status(404).json({ error: 'Pedido no encontrado.' });
  if (order.estado !== 'entregado') return res.status(409).json({ error: 'Podrás calificar cuando recibas tu pedido.' });
  const entregado = order.entregado_at ? new Date(order.entregado_at).getTime() : Date.now();
  if (Date.now() - entregado > DIAS_PARA_CALIFICAR * 86400_000) {
    return res.status(409).json({ error: `Solo puedes calificar durante ${DIAS_PARA_CALIFICAR} días después de la entrega.` });
  }

  const comentario = parsed.data.comentario || null;
  const { rows: cal } = await pool.query(
    `INSERT INTO calificaciones (order_id, vendor_id, buyer_id, estrellas, comentario)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (order_id) DO UPDATE SET estrellas = EXCLUDED.estrellas, comentario = EXCLUDED.comentario, updated_at = now()
     RETURNING estrellas, comentario`,
    [order.id, order.vendor_id, req.userId, parsed.data.estrellas, comentario]
  );
  await recalcularCalificacion(order.vendor_id);
  res.json({ calificacion: { estrellas: cal[0].estrellas, comentario: cal[0].comentario } });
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
         cancelado_at = CASE WHEN $1 = 'cancelado' THEN now() ELSE cancelado_at END,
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
      cuerpo: aviso.cuerpo(order.punto_entrega, order.modo_entrega === 'domicilio'),
      data: { tipo: 'pedido', orderId: String(order.id) },
    }).catch(() => {});
  }
});

// Avisos al comprador cuando el vendedor cambia el estado de su pedido.
const AVISO_ESTADO: Record<string, { titulo: (vendedor: string) => string; cuerpo: (punto: string, domicilio: boolean) => string }> = {
  confirmado: { titulo: (v) => `${v} aceptó tu pedido`, cuerpo: () => 'Te avisamos cuando esté listo.' },
  preparando: { titulo: (v) => `${v} está preparando tu pedido`, cuerpo: () => 'Ya casi.' },
  listo: { titulo: () => '¡Tu pedido está listo! 🍽️', cuerpo: (p, dom) => (dom ? `Pronto te lo llevan a ${p}.` : `Pasa por él en ${p}.`) },
  en_camino: { titulo: () => 'Tu pedido va en camino', cuerpo: (p) => `Te lo entregan en ${p}.` },
  entregado: { titulo: () => 'Pedido entregado', cuerpo: () => '¡Buen provecho! Tócalo para calificarlo con estrellas ⭐' },
  cancelado: { titulo: (v) => `${v} canceló tu pedido`, cuerpo: () => 'Si pagaste en línea, te devolvemos tu dinero.' },
};

export function avisoPedidoNuevo(order: {
  id: string;
  total: string | number;
  punto_entrega: string;
  modo_entrega?: string;
  es_preorden?: boolean;
  llegada_at?: Date | string | null;
}) {
  const monto = `${'$'}${Number(order.total).toLocaleString('es-MX', { maximumFractionDigits: 2 })}`;
  const preorden = order.es_preorden && order.llegada_at;
  const donde = order.modo_entrega === 'domicilio' ? `llévalo a ${order.punto_entrega}` : `entrega en ${order.punto_entrega}`;
  return {
    titulo: preorden ? `Nueva pre-orden por ${monto}` : `Nuevo pedido por ${monto}`,
    cuerpo: preorden
      ? `Para cuando llegues (${horaLocal(order.llegada_at!)}) · ${donde}`
      : `${donde[0].toUpperCase()}${donde.slice(1)}. Tócalo para verlo.`,
    data: { tipo: 'pedido_vendedor', orderId: String(order.id) },
  };
}

// viewerId: quién pide la lista, para contar sus mensajes sin leer del chat.
async function fetchOrdersWithItems(whereClause: string, params: any[], viewerId?: string) {
  const v = `$${params.length + 1}`;
  const { rows: orderRows } = await pool.query(
    `SELECT o.*, v.nombre AS vendor_nombre, u.nombre AS buyer_nombre,
            c.estrellas AS cal_estrellas, c.comentario AS cal_comentario,
            (SELECT COUNT(*)::int FROM order_mensajes m
              WHERE m.order_id = o.id AND m.autor_id <> ${v}::uuid
                AND m.created_at > COALESCE(CASE WHEN o.buyer_id = ${v}::uuid THEN o.chat_leido_comprador_at
                                                 ELSE o.chat_leido_vendedor_at END, 'epoch')) AS sin_leer
     FROM orders o
     JOIN vendors v ON v.id = o.vendor_id
     JOIN users u ON u.id = o.buyer_id
     LEFT JOIN calificaciones c ON c.order_id = o.id
     WHERE ${whereClause}
     ORDER BY o.created_at DESC`,
    [...params, viewerId ?? null]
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
    esPreorden: !!row.es_preorden,
    llegadaEn: row.llegada_at ? new Date(row.llegada_at).getTime() : null,
    calificacion: row.cal_estrellas ? { estrellas: row.cal_estrellas, comentario: row.cal_comentario ?? null } : null,
    entregadoEn: row.entregado_at ? new Date(row.entregado_at).getTime() : null,
    modoEntrega: row.modo_entrega ?? 'recoger',
    entregaCoordenadas: row.entrega_lat != null && row.entrega_lng != null ? { lat: Number(row.entrega_lat), lng: Number(row.entrega_lng) } : null,
    chatAbierto: chatAbierto(row),
    chatDisponible: chatDisponible(row),
    mensajesSinLeer: Number(row.sin_leer ?? 0),
  };
}

export default router;
