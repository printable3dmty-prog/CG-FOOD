import { Router } from 'express';
import { MENSAJE_FILTRO, sinPalabrasProhibidas } from '../lib/filtro';
import { z } from 'zod';
import { pool } from '../db/pool';
import { requireAuth, AuthedRequest } from '../middleware/auth';
import { calcularImpuestos, calcularImpuestosDirectos, METODOS_CON_RETENCION, RFC_REGEX, TASAS } from '../lib/taxes';
import { esClabeValida, enmascararClabe } from '../lib/clabe';
import { COMISION, UMBRAL_LIQUIDACION, saldoPorLiquidar } from '../lib/liquidaciones';
import { nombreCorto } from '../lib/calificaciones';
import { EstadoRevision, leerImagen, mandarARevision, revisiones } from '../lib/imagenes';

const router = Router();

// Zona horaria para agrupar ventas por día (Monterrey/CDMX comparten horario).
const TZ = process.env.TZ_NEGOCIO || 'America/Mexico_City';

// Solo los negocios aprobados aparecen para los compradores.
router.get('/', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT * FROM vendors WHERE estado_aprobacion = 'aprobado' ORDER BY created_at DESC`
  );
  res.json({ vendors: rows.map((r) => toPublicVendor(r)) });
});

// Tasas que usa la app para calcular el precio al público a partir de lo que el vendedor
// quiere recibir. Son las mismas con las que se calcula cada liquidación.
router.get('/tarifas', (_req, res) => {
  res.json({
    tarifas: {
      comision: COMISION,
      iva: TASAS.iva,
      retencionIva: TASAS.retencionIva,
      retencionIsr: TASAS.retencionIsr,
      isrDirecto: TASAS.retencionIsr.conRfc,
    },
  });
});

router.get('/mine', requireAuth, async (req: AuthedRequest, res) => {
  const { rows } = await pool.query(`SELECT * FROM vendors WHERE owner_user_id = $1 LIMIT 1`, [req.userId]);
  if (rows.length === 0) return res.status(404).json({ error: 'Aún no tienes un negocio registrado.' });
  res.json({ vendor: await vendorDelDueno(rows[0]) });
});

// ===== Banner del negocio =====

const bannerSchema = z.object({ base64: z.string().min(100) });

// El dueño sube un banner nuevo: queda en revisión del equipo (24 a 48 h).
router.put('/mine/banner', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = bannerSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Imagen inválida.' });
  const { rows } = await pool.query(`SELECT * FROM vendors WHERE owner_user_id = $1 LIMIT 1`, [req.userId]);
  if (rows.length === 0) return res.status(404).json({ error: 'Aún no tienes un negocio registrado.' });
  const img = leerImagen(parsed.data.base64);
  if ('error' in img) return res.status(img.status).json({ error: img.error });
  await mandarARevision('banner', rows[0].id, rows[0].id, img);
  res.json({ vendor: await vendorDelDueno(rows[0]) });
});

// Quitar el banner es inmediato (no necesita revisión).
router.delete('/mine/banner', requireAuth, async (req: AuthedRequest, res) => {
  const { rows } = await pool.query(
    `UPDATE vendors SET banner_actualizado_at = NULL WHERE owner_user_id = $1 RETURNING *`,
    [req.userId]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'Aún no tienes un negocio registrado.' });
  await pool.query(`DELETE FROM vendor_banners WHERE vendor_id = $1`, [rows[0].id]);
  await pool.query(`DELETE FROM imagenes_revision WHERE tipo = 'banner' AND ref_id = $1 AND estado = 'pendiente'`, [rows[0].id]);
  res.json({ vendor: { ...toPublicVendor(rows[0], true), bannerRevision: null } });
});

// Pública y cacheable para siempre: la URL cambia (?v=) cada vez que se aprueba uno nuevo.
router.get('/:id/banner', async (req, res) => {
  const { rows } = await pool.query(`SELECT mime, datos FROM vendor_banners WHERE vendor_id = $1`, [req.params.id]);
  if (rows.length === 0) return res.status(404).json({ error: 'Sin banner.' });
  res.setHeader('Content-Type', rows[0].mime);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.send(rows[0].datos);
});

// Estadísticas del negocio del usuario: ventas por día, por día de la semana,
// mejores compradores e impuestos del mes. Solo cuentan pedidos entregados.
router.get('/mine/stats', requireAuth, async (req: AuthedRequest, res) => {
  const { rows: vRows } = await pool.query(`SELECT id, rfc, clabe FROM vendors WHERE owner_user_id = $1 LIMIT 1`, [req.userId]);
  if (vRows.length === 0) return res.status(404).json({ error: 'Aún no tienes un negocio registrado.' });
  const vendorId = vRows[0].id;
  const conRfc = !!vRows[0].rfc;

  const [porDia, porDiaSemana, compradores, mes, saldo, liquidaciones] = await Promise.all([
    // Últimos 30 días, incluyendo los días sin ventas.
    pool.query(
      `WITH dias AS (
         SELECT generate_series((now() AT TIME ZONE $2)::date - 29, (now() AT TIME ZONE $2)::date, '1 day')::date AS dia
       )
       SELECT to_char(d.dia, 'YYYY-MM-DD') AS fecha,
              COALESCE(SUM(o.total), 0)::float AS total,
              COUNT(o.id)::int AS pedidos
       FROM dias d
       LEFT JOIN orders o
         ON o.vendor_id = $1 AND o.estado = 'entregado'
        AND (o.created_at AT TIME ZONE $2)::date = d.dia
       GROUP BY d.dia ORDER BY d.dia`,
      [vendorId, TZ]
    ),
    // Últimos 90 días, agrupado por día de la semana (0 = domingo).
    pool.query(
      `SELECT EXTRACT(DOW FROM o.created_at AT TIME ZONE $2)::int AS dia,
              SUM(o.total)::float AS total, COUNT(*)::int AS pedidos
       FROM orders o
       WHERE o.vendor_id = $1 AND o.estado = 'entregado' AND o.created_at > now() - interval '90 days'
       GROUP BY 1`,
      [vendorId, TZ]
    ),
    pool.query(
      `SELECT u.nombre, COUNT(*)::int AS pedidos, SUM(o.total)::float AS total
       FROM orders o JOIN users u ON u.id = o.buyer_id
       WHERE o.vendor_id = $1 AND o.estado = 'entregado' AND o.created_at > now() - interval '90 days'
       GROUP BY u.id, u.nombre
       ORDER BY total DESC, pedidos DESC
       LIMIT 5`,
      [vendorId]
    ),
    // Mes en curso (las retenciones se declaran mensualmente), separado por método de pago.
    pool.query(
      `SELECT o.metodo_pago, SUM(o.total)::float AS total, COUNT(*)::int AS pedidos
       FROM orders o
       WHERE o.vendor_id = $1 AND o.estado = 'entregado'
         AND date_trunc('month', o.created_at AT TIME ZONE $2) = date_trunc('month', now() AT TIME ZONE $2)
       GROUP BY o.metodo_pago`,
      [vendorId, TZ]
    ),
    saldoPorLiquidar(vendorId),
    pool.query(
      `SELECT id, monto::float AS monto, estado, motivo, referencia, created_at, pagada_at
       FROM liquidaciones WHERE vendor_id = $1 ORDER BY created_at DESC LIMIT 5`,
      [vendorId]
    ),
  ]);

  const semana = Array.from({ length: 7 }, (_, dia) => {
    const r = porDiaSemana.rows.find((x) => x.dia === dia);
    return { dia, total: r?.total ?? 0, pedidos: r?.pedidos ?? 0 };
  });

  let totalRetenido = 0;
  let totalACargo = 0;
  const metodos = mes.rows.map((r) => {
    const retiene = METODOS_CON_RETENCION.includes(r.metodo_pago);
    const calc = retiene ? calcularImpuestos(r.total, conRfc) : calcularImpuestosDirectos(r.total);
    if (retiene) totalRetenido += r.total;
    else totalACargo += r.total;
    return { metodoPago: r.metodo_pago, pedidos: r.pedidos, retieneCgfood: retiene, ...calc };
  });
  const ventasMes = mes.rows.reduce((s, r) => s + r.total, 0);
  const pedidosMes = mes.rows.reduce((s, r) => s + r.pedidos, 0);

  res.json({
    stats: {
      zonaHoraria: TZ,
      pagos: {
        tieneClabe: !!vRows[0].clabe,
        saldoPorLiquidar: saldo.saldo,
        pedidosPorLiquidar: saldo.pedidos,
        umbral: UMBRAL_LIQUIDACION,
        comisionPorcentaje: COMISION * 100,
        liquidaciones: liquidaciones.rows.map((l) => ({
          id: l.id,
          monto: l.monto,
          estado: l.estado,
          motivo: l.motivo,
          referencia: l.referencia,
          creadaEn: new Date(l.created_at).getTime(),
          pagadaEn: l.pagada_at ? new Date(l.pagada_at).getTime() : null,
        })),
      },
      ventasMes: { total: ventasMes, pedidos: pedidosMes, ticketPromedio: pedidosMes ? ventasMes / pedidosMes : 0 },
      porDia: porDia.rows,
      porDiaSemana: semana,
      mejoresCompradores: compradores.rows,
      impuestosMes: {
        conRfc,
        tasas: {
          iva: conRfc ? TASAS.retencionIva.conRfc : TASAS.retencionIva.sinRfc,
          isr: conRfc ? TASAS.retencionIsr.conRfc : TASAS.retencionIsr.sinRfc,
        },
        retenidoPorCgfood: calcularImpuestos(totalRetenido, conRfc),
        aCargoDelVendedor: calcularImpuestosDirectos(totalACargo),
        total: { ...calcularImpuestos(ventasMes, conRfc), total: ventasMes },
        porMetodo: metodos,
      },
    },
  });
});

// Reenviar la solicitud después de un rechazo.
router.post('/mine/reenviar', requireAuth, async (req: AuthedRequest, res) => {
  const { rows } = await pool.query(
    `UPDATE vendors SET estado_aprobacion = 'pendiente', motivo_rechazo = NULL, solicitado_at = now(), revisado_at = NULL
     WHERE owner_user_id = $1 AND estado_aprobacion = 'rechazado' RETURNING *`,
    [req.userId]
  );
  if (rows.length === 0) return res.status(409).json({ error: 'Tu solicitud no está rechazada.' });
  res.json({ vendor: await vendorDelDueno(rows[0]) });
});

// Últimas reseñas del negocio (las que traen comentario primero).
router.get('/:id/resenas', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT c.estrellas, c.comentario, c.updated_at, u.nombre
     FROM calificaciones c
     JOIN users u ON u.id = c.buyer_id
     JOIN vendors v ON v.id = c.vendor_id AND v.estado_aprobacion = 'aprobado'
     WHERE c.vendor_id = $1
     ORDER BY (c.comentario IS NOT NULL) DESC, c.updated_at DESC
     LIMIT 20`,
    [req.params.id]
  );
  res.json({
    resenas: rows.map((r) => ({
      estrellas: r.estrellas,
      comentario: r.comentario,
      autor: nombreCorto(r.nombre),
      fecha: new Date(r.updated_at).getTime(),
    })),
  });
});

router.get('/:id', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT * FROM vendors WHERE id = $1 AND estado_aprobacion = 'aprobado'`,
    [req.params.id]
  );
  if (rows.length === 0) return res.status(404).json({ error: 'Vendedor no encontrado.' });
  res.json({ vendor: toPublicVendor(rows[0]) });
});

const rfcSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine((v) => v === '' || RFC_REGEX.test(v), 'RFC inválido. Revisa que tenga 12 o 13 caracteres.');

const createVendorSchema = z.object({
  nombre: z.string().trim().min(1).max(60).refine(sinPalabrasProhibidas, MENSAJE_FILTRO),
  tipo: z.enum(['estudiante', 'negocio']).default('estudiante'),
  categoria: z.string().trim().min(1),
  ubicacion: z.string().trim().min(1).max(120).refine(sinPalabrasProhibidas, MENSAJE_FILTRO),
  emoji: z.string().trim().min(1).default('🍽️'),
  colorFondo: z.string().trim().min(1).default('#FFE8DE'),
  // Declaración del vendedor de que es responsable de la higiene y salubridad de sus alimentos.
  // Opcional para no romper versiones anteriores de la app; las nuevas siempre la mandan en true.
  aceptaResponsabilidad: z.boolean().optional(),
  rfc: rfcSchema.optional(),
});

// Crea la solicitud de negocio del usuario (un usuario = un negocio). Queda en revisión
// hasta que un administrador la apruebe; mientras tanto no aparece para los compradores.
router.post('/', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = createVendorSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' });
  }

  const existing = await pool.query(`SELECT id FROM vendors WHERE owner_user_id = $1`, [req.userId]);
  if (existing.rows.length > 0) {
    return res.status(409).json({ error: 'Ya tienes un negocio registrado.' });
  }

  const v = parsed.data;
  const { rows } = await pool.query(
    `INSERT INTO vendors (owner_user_id, nombre, tipo, categoria, ubicacion, emoji, color_fondo,
                          responsabilidad_aceptada_at, rfc, estado_aprobacion, solicitado_at)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'pendiente',now()) RETURNING *`,
    [req.userId, v.nombre, v.tipo, v.categoria, v.ubicacion, v.emoji, v.colorFondo,
     v.aceptaResponsabilidad ? new Date() : null, v.rfc || null]
  );

  await pool.query(`UPDATE users SET rol = 'vendedor' WHERE id = $1`, [req.userId]);

  res.status(201).json({ vendor: toPublicVendor(rows[0], true) });
});

const updateVendorSchema = z.object({
  nombre: z.string().trim().min(1).max(60).refine(sinPalabrasProhibidas, MENSAJE_FILTRO).optional(),
  categoria: z.string().trim().min(1).optional(),
  ubicacion: z.string().trim().min(1).max(120).refine(sinPalabrasProhibidas, MENSAJE_FILTRO).optional(),
  abierto: z.boolean().optional(),
  rfc: rfcSchema.optional(),
  clabe: z
    .string()
    .trim()
    .refine((v) => esClabeValida(v), 'CLABE inválida: deben ser 18 dígitos y el último es de verificación.')
    .optional(),
  titularCuenta: z.string().trim().min(3, 'Escribe el nombre del titular de la cuenta.').max(120).optional(),
  // Pin en el mapa; null lo quita.
  coordenadas: z
    .object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) })
    .nullable()
    .optional(),
  // Pre-orden: hora (ms) a la que el negocio llega al campus; null la quita.
  llegadaEn: z.number().int().nullable().optional(),
  // Cómo entrega: en su punto, llevándolo (solo dentro de CU) o ambas.
  aceptaRecoger: z.boolean().optional(),
  aceptaDomicilio: z.boolean().optional(),
});

// Máximo de anticipación para una pre-orden.
const HORAS_MAX_PREORDEN = 18;

// Columnas que se pueden editar (lista fija: nunca se arma SQL con claves del usuario).
const COLUMNAS_EDITABLES: Record<string, string> = {
  nombre: 'nombre',
  categoria: 'categoria',
  ubicacion: 'ubicacion',
  abierto: 'abierto',
  rfc: 'rfc',
  clabe: 'clabe',
  titularCuenta: 'titular_cuenta',
  aceptaRecoger: 'acepta_recoger',
  aceptaDomicilio: 'acepta_domicilio',
};

router.patch('/:id', requireAuth, async (req: AuthedRequest, res) => {
  const parsed = updateVendorSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos.' });

  const owned = await pool.query(
    `SELECT id, acepta_recoger, acepta_domicilio FROM vendors WHERE id = $1 AND owner_user_id = $2`,
    [req.params.id, req.userId]
  );
  if (owned.rows.length === 0) return res.status(403).json({ error: 'No puedes editar este negocio.' });
  const recoger = parsed.data.aceptaRecoger ?? owned.rows[0].acepta_recoger;
  const domicilio = parsed.data.aceptaDomicilio ?? owned.rows[0].acepta_domicilio;
  if (!recoger && !domicilio) {
    return res.status(400).json({ error: 'Elige al menos una forma de entregar: en tu punto o llevándolo.' });
  }

  const sets: string[] = [];
  const values: any[] = [];
  let i = 1;
  for (const [key, value] of Object.entries(parsed.data)) {
    if (value === undefined) continue;
    if (key === 'coordenadas') {
      const c = value as { lat: number; lng: number } | null;
      sets.push(`lat = $${i++}`, `lng = $${i++}`, `ubicacion_actualizada_at = now()`);
      values.push(c?.lat ?? null, c?.lng ?? null);
      continue;
    }
    if (key === 'llegadaEn') {
      if (value === null) {
        sets.push(`llegada_at = NULL`);
        continue;
      }
      const ms = value as number;
      if (ms < Date.now() + 60_000) return res.status(400).json({ error: 'La hora de llegada debe ser más tarde que ahora.' });
      if (ms > Date.now() + HORAS_MAX_PREORDEN * 3600_000) {
        return res.status(400).json({ error: `Solo puedes abrir pre-órdenes con hasta ${HORAS_MAX_PREORDEN} horas de anticipación.` });
      }
      // Con pre-orden el negocio queda abierto: al llegar la hora sigue recibiendo pedidos normales.
      sets.push(`llegada_at = $${i++}`);
      values.push(new Date(ms));
      if (parsed.data.abierto === undefined) sets.push(`abierto = true`);
      continue;
    }
    if (key === 'abierto' && value === false && parsed.data.llegadaEn === undefined) sets.push(`llegada_at = NULL`);
    sets.push(`${COLUMNAS_EDITABLES[key]} = $${i++}`);
    values.push(key === 'rfc' ? value || null : value);
  }
  if (sets.length === 0) return res.status(400).json({ error: 'Nada que actualizar.' });

  values.push(req.params.id);
  const { rows } = await pool.query(`UPDATE vendors SET ${sets.join(', ')} WHERE id = $${i} RETURNING *`, values);
  res.json({ vendor: await vendorDelDueno(rows[0]) });
});

// Lo que ve el dueño de su negocio, incluido si su banner está en revisión.
async function vendorDelDueno(row: any) {
  const rev = await revisiones('banner', [row.id]);
  return { ...toPublicVendor(row, true), bannerRevision: (rev.get(row.id) ?? null) as EstadoRevision | null };
}

// La pre-orden está activa mientras no llegue la hora de llegada.
export function estadoPreorden(row: { llegada_at?: Date | string | null }) {
  const llegada = row.llegada_at ? new Date(row.llegada_at).getTime() : null;
  const activa = llegada !== null && llegada > Date.now();
  return { preorden: activa, llegadaEn: activa ? llegada : null };
}

// privado = true solo para el dueño (incluye RFC y datos de la revisión).
export function toPublicVendor(row: any, privado = false) {
  const base = {
    id: row.id,
    ownerUserId: row.owner_user_id,
    nombre: row.nombre,
    tipo: row.tipo,
    categoria: row.categoria,
    calificacion: Number(row.calificacion),
    totalCalificaciones: Number(row.calificaciones_total ?? 0),
    tiempoEntregaMin: row.tiempo_entrega_min,
    tiempoEntregaMax: row.tiempo_entrega_max,
    ubicacion: row.ubicacion,
    emoji: row.emoji,
    colorFondo: row.color_fondo,
    abierto: row.abierto,
    estadoAprobacion: row.estado_aprobacion,
    coordenadas: row.lat != null && row.lng != null ? { lat: Number(row.lat), lng: Number(row.lng) } : null,
    ubicacionActualizadaEn: row.ubicacion_actualizada_at ? new Date(row.ubicacion_actualizada_at).getTime() : null,
    ...estadoPreorden(row),
    bannerUrl: row.banner_actualizado_at ? `/vendors/${row.id}/banner?v=${new Date(row.banner_actualizado_at).getTime()}` : null,
    aceptaRecoger: row.acepta_recoger ?? true,
    aceptaDomicilio: row.acepta_domicilio ?? false,
  };
  if (!privado) return base;
  return {
    ...base,
    rfc: row.rfc ?? null,
    motivoRechazo: row.motivo_rechazo ?? null,
    clabe: enmascararClabe(row.clabe),
    titularCuenta: row.titular_cuenta ?? null,
    solicitadoEn: row.solicitado_at ? new Date(row.solicitado_at).getTime() : null,
  };
}

export default router;
