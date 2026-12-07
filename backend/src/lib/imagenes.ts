// Imágenes que suben los vendedores (fotos de productos y banners). No se publican al momento:
// quedan en revisión y el equipo las aprueba o rechaza desde el panel (24 a 48 horas).
import { pool } from '../db/pool';
import { notificarUsuarios } from './push';

export const MAX_IMAGEN_BYTES = 1_500_000;
export type TipoImagen = 'producto' | 'banner';

// Revisa que el base64 sea una imagen real (por sus primeros bytes) y no pese demasiado.
export function leerImagen(base64: string): { datos: Buffer; mime: string } | { error: string; status: number } {
  const datos = Buffer.from(base64.replace(/^data:[^,]+,/, ''), 'base64');
  if (datos.length > MAX_IMAGEN_BYTES) return { error: 'La imagen es muy pesada (máximo 1.5 MB).', status: 413 };
  const esJpeg = datos[0] === 0xff && datos[1] === 0xd8;
  const esPng = datos[0] === 0x89 && datos[1] === 0x50;
  const esWebp = datos.subarray(8, 12).toString('ascii') === 'WEBP';
  if (!esJpeg && !esPng && !esWebp) return { error: 'El archivo no es una imagen.', status: 400 };
  return { datos, mime: esJpeg ? 'image/jpeg' : esPng ? 'image/png' : 'image/webp' };
}

// Deja la imagen en revisión. Si ya había otra pendiente para lo mismo, la reemplaza.
export async function mandarARevision(tipo: TipoImagen, refId: string, vendorId: string, img: { datos: Buffer; mime: string }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(`DELETE FROM imagenes_revision WHERE tipo = $1 AND ref_id = $2 AND estado = 'pendiente'`, [tipo, refId]);
    await client.query(
      `INSERT INTO imagenes_revision (tipo, ref_id, vendor_id, mime, datos) VALUES ($1,$2,$3,$4,$5)`,
      [tipo, refId, vendorId, img.mime, img.datos]
    );
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export interface EstadoRevision {
  estado: 'pendiente' | 'rechazada';
  motivo: string | null;
  enviadaEn: number;
}

// Estado de la última imagen enviada de cada cosa (solo si está pendiente o fue rechazada).
export async function revisiones(tipo: TipoImagen, refIds: string[]): Promise<Map<string, EstadoRevision>> {
  const mapa = new Map<string, EstadoRevision>();
  if (refIds.length === 0) return mapa;
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (ref_id) ref_id, estado, motivo, created_at
     FROM imagenes_revision WHERE tipo = $1 AND ref_id = ANY($2::uuid[])
     ORDER BY ref_id, created_at DESC`,
    [tipo, refIds]
  );
  for (const r of rows) {
    if (r.estado === 'aprobada') continue;
    mapa.set(r.ref_id, { estado: r.estado, motivo: r.motivo, enviadaEn: new Date(r.created_at).getTime() });
  }
  return mapa;
}

// Decisión del equipo. Al aprobar, la imagen pasa a ser la pública; en ambos casos se avisa al vendedor
// y se borran los bytes de la revisión (ya no hacen falta).
export async function decidirImagen(id: string, aprobar: boolean, motivo?: string) {
  const client = await pool.connect();
  let row: any;
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE imagenes_revision SET estado = $1, motivo = $2, revisado_at = now()
       WHERE id = $3 AND estado = 'pendiente' RETURNING *`,
      [aprobar ? 'aprobada' : 'rechazada', aprobar ? null : motivo ?? null, id]
    );
    row = rows[0];
    if (!row) {
      await client.query('ROLLBACK');
      return null;
    }
    if (aprobar && row.tipo === 'producto') {
      await client.query(
        `INSERT INTO product_fotos (product_id, mime, datos, updated_at) VALUES ($1,$2,$3,now())
         ON CONFLICT (product_id) DO UPDATE SET mime = EXCLUDED.mime, datos = EXCLUDED.datos, updated_at = now()`,
        [row.ref_id, row.mime, row.datos]
      );
      await client.query(`UPDATE products SET foto_actualizada_at = now() WHERE id = $1`, [row.ref_id]);
    } else if (aprobar && row.tipo === 'banner') {
      await client.query(
        `INSERT INTO vendor_banners (vendor_id, mime, datos, updated_at) VALUES ($1,$2,$3,now())
         ON CONFLICT (vendor_id) DO UPDATE SET mime = EXCLUDED.mime, datos = EXCLUDED.datos, updated_at = now()`,
        [row.ref_id, row.mime, row.datos]
      );
      await client.query(`UPDATE vendors SET banner_actualizado_at = now() WHERE id = $1`, [row.ref_id]);
    }
    await client.query(`UPDATE imagenes_revision SET datos = NULL WHERE id = $1`, [id]);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }

  const { rows: info } = await pool.query(
    `SELECT v.owner_user_id, p.nombre AS producto FROM vendors v LEFT JOIN products p ON p.id = $2 WHERE v.id = $1`,
    [row.vendor_id, row.tipo === 'producto' ? row.ref_id : null]
  );
  const que = row.tipo === 'banner' ? 'Tu banner' : `La foto de ${info[0]?.producto ?? 'tu producto'}`;
  notificarUsuarios([info[0]?.owner_user_id], {
    titulo: aprobar ? `${que} ya está publicada ✅` : `${que} no se aprobó`,
    cuerpo: aprobar ? 'Ya la ven los compradores.' : `Motivo: ${motivo}. Puedes subir otra.`,
    data: { tipo: 'imagen' },
  }).catch(() => {});
  return row;
}
