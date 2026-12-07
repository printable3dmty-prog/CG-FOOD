import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { generateSixDigitCode, hashCode } from '../lib/codes';
import { sendVerificationCodeEmail } from '../lib/email';
import { signToken } from '../lib/jwt';
import { requireAuth, AuthedRequest, isAdminEmail } from '../middleware/auth';

const router = Router();

const UNIVERSITY_EMAIL_DOMAIN = (process.env.UNIVERSITY_EMAIL_DOMAIN || '@estudiantes.uni.edu.mx').toLowerCase();

// Máximo de códigos SIN USAR que se pueden pedir por correo en 24 horas. Los que sí se usaron
// para entrar no cuentan, así que cerrar sesión y volver a entrar nunca bloquea a nadie;
// solo frena a quien pide códigos una y otra vez sin usarlos.
const MAX_CODES_PER_DAY = 5;

// Intentos fallidos permitidos por código antes de bloquearlo (evita adivinar el código de 6 dígitos).
const MAX_VERIFY_ATTEMPTS = 5;

const requestCodeSchema = z.object({
  nombre: z.string().trim().min(1, 'Escribe tu nombre completo.'),
  correo: z.string().trim().toLowerCase().email('Correo inválido.'),
});

router.post('/request-code', async (req, res) => {
  const parsed = requestCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' });
  }
  const { nombre, correo } = parsed.data;

  if (!correo.endsWith(UNIVERSITY_EMAIL_DOMAIN)) {
    return res.status(400).json({ error: `Usa tu correo institucional (termina en ${UNIVERSITY_EMAIL_DOMAIN}).` });
  }

  const { rows: recent } = await pool.query(
    `SELECT COUNT(*)::int AS total FROM email_codes
     WHERE correo = $1 AND consumed = false AND created_at > now() - interval '24 hours'`,
    [correo]
  );
  if (recent[0].total >= MAX_CODES_PER_DAY) {
    return res.status(429).json({
      error: `Pediste ${MAX_CODES_PER_DAY} códigos sin usarlos. Usa el último que te llegó (vale 10 minutos) o intenta de nuevo más tarde.`,
    });
  }

  const code = generateSixDigitCode();
  const codeHash = hashCode(code);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  const { rows: inserted } = await pool.query(
    `INSERT INTO email_codes (correo, nombre, code_hash, expires_at) VALUES ($1, $2, $3, $4) RETURNING id`,
    [correo, nombre, codeHash, expiresAt]
  );

  try {
    await sendVerificationCodeEmail(correo, nombre, code);
  } catch (err) {
    console.error('Error enviando correo de verificación:', err);
    // El correo no salió: se borra el código para que no cuente en el límite diario del usuario.
    await pool.query(`DELETE FROM email_codes WHERE id = $1`, [inserted[0].id]);
    return res.status(502).json({ error: 'No se pudo enviar el correo de verificación. Intenta de nuevo en unos minutos.' });
  }

  res.json({ ok: true, mensaje: 'Te enviamos un código de verificación a tu correo institucional.' });
});

const verifyCodeSchema = z.object({
  correo: z.string().trim().toLowerCase().email(),
  code: z.string().trim().length(6),
  // Versión de los términos y condiciones que el usuario aceptó en la app (opcional para
  // no romper versiones anteriores de la app; las nuevas siempre la mandan).
  terminosVersion: z.string().trim().min(1).max(40).optional(),
});

router.post('/verify-code', async (req, res) => {
  const parsed = verifyCodeSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Código inválido.' });
  }
  const { correo, code, terminosVersion } = parsed.data;
  const codeHash = hashCode(code);

  // Solo vale el último código pedido que siga vigente.
  const { rows } = await pool.query(
    `SELECT id, nombre, code_hash FROM email_codes
     WHERE correo = $1 AND consumed = false AND expires_at > now()
     ORDER BY created_at DESC LIMIT 1`,
    [correo]
  );

  if (rows.length === 0) {
    return res.status(400).json({ error: 'El código es incorrecto o ya expiró. Pide uno nuevo.' });
  }

  // Se cuenta el intento ANTES de comparar y de forma atómica, así varias peticiones
  // en paralelo no pueden saltarse el límite.
  const attempt = await pool.query(
    `UPDATE email_codes SET attempts = attempts + 1 WHERE id = $1 AND attempts < $2 RETURNING attempts`,
    [rows[0].id, MAX_VERIFY_ATTEMPTS]
  );
  if (attempt.rows.length === 0) {
    return res.status(429).json({ error: 'Demasiados intentos fallidos. Pide un código nuevo.' });
  }

  if (rows[0].code_hash !== codeHash) {
    const restantes = MAX_VERIFY_ATTEMPTS - attempt.rows[0].attempts;
    return res.status(400).json({
      error: restantes > 0
        ? `Código incorrecto. Te quedan ${restantes} intento${restantes === 1 ? '' : 's'}.`
        : 'Código incorrecto. Pide un código nuevo.',
    });
  }

  await pool.query(`UPDATE email_codes SET consumed = true WHERE id = $1`, [rows[0].id]);

  const nombre = rows[0].nombre;

  const existing = await pool.query(`SELECT * FROM users WHERE correo = $1`, [correo]);
  let user;
  if (existing.rows.length > 0) {
    user = existing.rows[0];
  } else {
    const avatarColors = ['#FF5A36', '#2EC4B6', '#457B9D', '#E63946', '#8E7DBE'];
    const avatarColor = avatarColors[Math.floor(Math.random() * avatarColors.length)];
    const inserted = await pool.query(
      `INSERT INTO users (nombre, correo, avatar_color) VALUES ($1, $2, $3) RETURNING *`,
      [nombre, correo, avatarColor]
    );
    user = inserted.rows[0];
  }

  if (terminosVersion && user.terms_version !== terminosVersion) {
    const updated = await pool.query(
      `UPDATE users SET terms_version = $1, terms_accepted_at = now() WHERE id = $2 RETURNING *`,
      [terminosVersion, user.id]
    );
    user = updated.rows[0];
  }

  const token = signToken({ sub: user.id, correo: user.correo });
  res.json({ token, user: toPublicUser(user) });
});

router.get('/me', requireAuth, async (req: AuthedRequest, res) => {
  const { rows } = await pool.query(`SELECT * FROM users WHERE id = $1`, [req.userId]);
  if (rows.length === 0) return res.status(404).json({ error: 'Usuario no encontrado.' });
  res.json({ user: toPublicUser(rows[0]) });
});

const switchRoleSchema = z.object({
  rol: z.enum(['comprador', 'vendedor']),
});

router.patch('/me/role', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = switchRoleSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Rol inválido.' });

  const { rows } = await pool.query(
    `UPDATE users SET rol = $1 WHERE id = $2 RETURNING *`,
    [parsed.data.rol, req.userId]
  );
  res.json({ user: toPublicUser(rows[0]) });
});

function toPublicUser(row: any) {
  return {
    id: row.id,
    nombre: row.nombre,
    correo: row.correo,
    rol: row.rol,
    avatarColor: row.avatar_color,
    esAdmin: isAdminEmail(row.correo),
  };
}

export default router;
