import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { requireAuth, requireAdmin, AuthedRequest } from '../middleware/auth';
import { sendVendorReviewEmail } from '../lib/email';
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

  res.json({ vendor: toPublicVendor(vendor, true) });
});

export default router;
