import { pool } from '../db/pool';

// Días que tiene el comprador para calificar (o cambiar su calificación) después de la entrega.
export const DIAS_PARA_CALIFICAR = 14;

// Recalcula el promedio y el total de calificaciones del negocio.
export async function recalcularCalificacion(vendorId: string) {
  await pool.query(
    `UPDATE vendors v SET
       calificacion = COALESCE((SELECT ROUND(AVG(estrellas)::numeric, 1) FROM calificaciones WHERE vendor_id = v.id), v.calificacion),
       calificaciones_total = (SELECT COUNT(*) FROM calificaciones WHERE vendor_id = v.id)
     WHERE v.id = $1`,
    [vendorId]
  );
}

// Solo el nombre de pila y la inicial del apellido ("Ana G.") para no exponer el nombre completo.
export function nombreCorto(nombre: string | null | undefined) {
  const partes = String(nombre ?? '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return 'Estudiante';
  return partes.length > 1 ? `${partes[0]} ${partes[1][0].toUpperCase()}.` : partes[0];
}
