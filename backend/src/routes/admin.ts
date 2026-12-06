import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { requireAuth, requireAdmin, AuthedRequest } from '../middleware/auth';
import { sendVendorReviewEmail, sendLiquidacionPagadaEmail } from '../lib/email';
import { generarLiquidaciones } from '../lib/liquidaciones';
import { notificarUsuarios } from '../lib/push';
import { toPublicVendor } from './vendors';

// Revisión de solicitudes de vendedores. Acceso: correos listados en ADMIN_EMAILS.
const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/vendors', async (req, res) => {
  const estado = z.enum(['pendiente', 'aprobado', 'rechazado']).catch('pendiente').parse(req.query.estado);
  const { rows } = await pool.query(
    `SELECT v.*, u.nombre AS owner_nombre, u.correo AS owner_correo
     FROM vendors v LEFT JOIN users u ON u.id = v.owner_user_id
     WHERE v.estado_aprobacion = $1
     ORDER BY v.solicitado_at ASC NULLS LAST, v.created_at ASC`,
    [estado]
  );
  res.json({
    vendors: rows.map((r) => ({
      ...toPublicVendor(r, true),
      ownerNombre: r.owner_nombre,
      ownerCorreo: r.owner_correo,
      responsabilidadAceptada: !!r.responsabilidad_aceptada_at,
    })),
  });
});

const revisionSchema = z.object({
  estado: z.enum(['aprobado', 'rechazado']),
  motivo: z.string().trim().max(300).optional(),
});

router.patch('/vendors/:id/revision', async (req: AuthedRequest, res) => {
  const parsed = revisionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos.' });
  const { estado, motivo } = parsed.data;
  if (estado === 'rechazado' && !motivo) {
    return res.status(400).json({ error: 'Indica el motivo del rechazo.' });
  }

  const { rows } = await pool.query(
    `UPDATE vendors SET estado_aprobacion = $1, motivo_rechazo = $2, revisado_at = now()
     WHERE id = $3 RETURNING *`,
    [estado, estado === 'rechazado' ? motivo : null, req.params.id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'Negocio no encontrado.' });
  const vendor = rows[0];

  // Aviso por correo al dueño; si falla, la revisión ya quedó guardada.
  const { rows: owner } = await pool.query(`SELECT nombre, correo FROM users WHERE id = $1`, [vendor.owner_user_id]);
  if (owner.length > 0) {
    sendVendorReviewEmail(owner[0].correo, owner[0].nombre, vendor.nombre, estado === 'aprobado', vendor.motivo_rechazo).catch(
      (err) => console.error('No se pudo enviar el aviso de revisión:', err)
    );
  }
  notificarUsuarios([vendor.owner_user_id], {
    titulo: estado === 'aprobado' ? '¡Tu negocio fue aprobado! 🎉' : 'Revisamos tu solicitud de vendedor',
    cuerpo: estado === 'aprobado' ? `${vendor.nombre} ya aparece para los compradores.` : 'Toca para ver el motivo y volver a enviarla.',
    data: { tipo: 'revision' },
  }).catch(() => {});

  res.json({ vendor: toPublicVendor(vendor, true) });
});

// ===== Liquidaciones a vendedores =====

router.get('/liquidaciones', async (req, res) => {
  const estado = z.enum(['pendiente', 'pagada', 'fallida']).catch('pendiente').parse(req.query.estado);
  const { rows } = await pool.query(
    `SELECT l.*, l.monto::float AS monto_num, v.nombre AS vendor_nombre, u.correo AS owner_correo,
            (SELECT COUNT(*)::int FROM orders o WHERE o.liquidacion_id = l.id) AS pedidos
     FROM liquidaciones l JOIN vendors v ON v.id = l.vendor_id LEFT JOIN users u ON u.id = v.owner_user_id
     WHERE l.estado = $1 ORDER BY l.created_at ASC LIMIT 200`,
    [estado]
  );
  res.json({
    liquidaciones: rows.map((l) => ({
      id: l.id,
      vendorNombre: l.vendor_nombre,
      ownerCorreo: l.owner_correo,
      monto: l.monto_num,
      clabe: l.clabe,
      titular: l.titular,
      motivo: l.motivo,
      estado: l.estado,
      referencia: l.referencia,
      pedidos: l.pedidos,
      creadaEn: new Date(l.created_at).getTime(),
      pagadaEn: l.pagada_at ? new Date(l.pagada_at).getTime() : null,
    })),
  });
});

// Genera ahora las liquidaciones que correspondan (también corre sola cada 15 minutos).
router.post('/liquidaciones/generar', async (_req, res) => {
  const creadas = await generarLiquidaciones();
  res.json({ creadas });
});

const pagoLiquidacionSchema = z.object({
  estado: z.enum(['pagada', 'fallida']),
  referencia: z.string().trim().min(1, 'Escribe la clave de rastreo o referencia de la transferencia.').max(100).optional(),
});

router.patch('/liquidaciones/:id', async (req, res) => {
  const parsed = pagoLiquidacionSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' });
  const { estado, referencia } = parsed.data;
  if (estado === 'pagada' && !referencia) {
    return res.status(400).json({ error: 'Escribe la clave de rastreo o referencia de la transferencia.' });
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE liquidaciones SET estado = $1, referencia = $2, pagada_at = CASE WHEN $1 = 'pagada' THEN now() ELSE NULL END
       WHERE id = $3 AND estado = 'pendiente' RETURNING *`,
      [estado, referencia ?? null, req.params.id]
    );
    if (rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({ error: 'Esta liquidación ya no está pendiente.' });
    }
    // Si la transferencia falló, sus pedidos vuelven al saldo del vendedor para la siguiente liquidación.
    if (estado === 'fallida') {
      await client.query(`UPDATE orders SET liquidacion_id = NULL WHERE liquidacion_id = $1`, [req.params.id]);
    }
    await client.query('COMMIT');

    const liq = rows[0];
    if (estado === 'pagada') {
      const { rows: owner } = await pool.query(
        `SELECT u.nombre, u.correo FROM vendors v JOIN users u ON u.id = v.owner_user_id WHERE v.id = $1`,
        [liq.vendor_id]
      );
      const { rows: ownerId } = await pool.query(`SELECT owner_user_id FROM vendors WHERE id = $1`, [liq.vendor_id]);
      notificarUsuarios([ownerId[0]?.owner_user_id], {
        titulo: `Te transferimos $${Number(liq.monto).toLocaleString('es-MX', { minimumFractionDigits: 2 })}`,
        cuerpo: `A tu CLABE terminación ${liq.clabe.slice(-4)}. Referencia: ${referencia}`,
        data: { tipo: 'pagos' },
      }).catch(() => {});
      if (owner.length > 0) {
        sendLiquidacionPagadaEmail(owner[0].correo, owner[0].nombre, Number(liq.monto), liq.clabe.slice(-4), referencia!).catch((err) =>
          console.error('No se pudo enviar el aviso de liquidación:', err)
        );
      }
    }
    res.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
});

// ===== Reembolsos: pedidos pagados en línea que se cancelaron =====

router.get('/reembolsos', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT o.id, o.total::float AS total, o.mp_payment_id, o.created_at, v.nombre AS vendor_nombre, u.nombre AS buyer_nombre, u.correo AS buyer_correo
     FROM orders o JOIN vendors v ON v.id = o.vendor_id JOIN users u ON u.id = o.buyer_id
     WHERE o.pago_estado = 'reembolso_pendiente' ORDER BY o.created_at ASC`
  );
  res.json({
    reembolsos: rows.map((r) => ({
      orderId: r.id,
      total: r.total,
      mpPaymentId: r.mp_payment_id,
      vendorNombre: r.vendor_nombre,
      buyerNombre: r.buyer_nombre,
      buyerCorreo: r.buyer_correo,
      creadoEn: new Date(r.created_at).getTime(),
    })),
  });
});

router.patch('/reembolsos/:orderId', async (req, res) => {
  const { rows } = await pool.query(
    `UPDATE orders SET pago_estado = 'reembolsado' WHERE id = $1 AND pago_estado = 'reembolso_pendiente' RETURNING id`,
    [req.params.orderId]
  );
  if (rows.length === 0) return res.status(409).json({ error: 'Este pedido no tiene un reembolso pendiente.' });
  res.json({ ok: true });
});

export default router;
