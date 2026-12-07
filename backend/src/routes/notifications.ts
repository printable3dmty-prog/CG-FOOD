import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { requireAuth, AuthedRequest } from '../middleware/auth';
import { esTokenExpo } from '../lib/push';

const router = Router();

const tokenSchema = z.object({ token: z.string().trim().refine(esTokenExpo, 'Token de notificaciones inválido.') });

// El celular registra su token al iniciar sesión. Un token pertenece a un solo usuario:
// si otra persona inicia sesión en ese celular, el token pasa a ella.
router.post('/token', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = tokenSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' });
  await pool.query(
    `INSERT INTO push_tokens (token, user_id, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (token) DO UPDATE SET user_id = EXCLUDED.user_id, updated_at = now()`,
    [parsed.data.token, req.userId]
  );
  res.json({ ok: true });
});

// Al cerrar sesión se quita para que ese celular deje de recibir avisos de la cuenta.
router.delete('/token', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = tokenSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos.' });
  await pool.query(`DELETE FROM push_tokens WHERE token = $1 AND user_id = $2`, [parsed.data.token, req.userId]);
  res.json({ ok: true });
});

export default router;
