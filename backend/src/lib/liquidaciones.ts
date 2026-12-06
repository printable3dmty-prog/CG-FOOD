// Liquidaciones a vendedores por ventas pagadas con Mercado Pago.
//
// Regla: cuando el saldo por liquidar de un vendedor llega a UMBRAL_LIQUIDACION ($300),
// o al cerrar la semana (lunes 00:00) si tiene ventas de semanas anteriores, se genera
// una liquidación con su CLABE. Hoy el envío del dinero lo confirma un administrador
// desde la app (Mercado Pago no ofrece una API pública de transferencias a CLABE);
// la liquidación ya trae monto, CLABE y titular listos.
import { PoolClient } from 'pg';
import { pool } from '../db/pool';
import { calcularImpuestos } from './taxes';

export const UMBRAL_LIQUIDACION = Number(process.env.UMBRAL_LIQUIDACION || 300);
export const COMISION = Number(process.env.COMISION_PORCENTAJE ?? 5) / 100;
const TZ = () => process.env.TZ_NEGOCIO || 'America/Mexico_City';

const r2 = (n: number) => Math.round(n * 100) / 100;

// Al entregar un pedido pagado en línea se congela lo que le corresponde al vendedor:
// total − comisión de CG-FOOD − IVA retenido − ISR retenido (según su RFC en ese momento).
export async function congelarDesglose(client: PoolClient, orderId: string): Promise<void> {
  const { rows } = await client.query(
    `SELECT o.total, v.rfc FROM orders o JOIN vendors v ON v.id = o.vendor_id
     WHERE o.id = $1 AND o.metodo_pago = 'mercadopago' AND o.pago_estado = 'aprobado' AND o.neto_vendedor IS NULL`,
    [orderId]
  );
  if (rows.length === 0) return;
  const total = Number(rows[0].total);
  const comision = r2(total * COMISION);
  const imp = calcularImpuestos(total, !!rows[0].rfc);
  const neto = r2(total - comision - imp.iva - imp.isr);
  await client.query(
    `UPDATE orders SET comision = $1, iva_retenido = $2, isr_retenido = $3, neto_vendedor = $4 WHERE id = $5`,
    [comision, imp.iva, imp.isr, neto, orderId]
  );
}

const CONDICION_POR_LIQUIDAR = `liquidacion_id IS NULL AND neto_vendedor IS NOT NULL AND pago_estado = 'aprobado'`;

export async function saldoPorLiquidar(vendorId: string): Promise<{ saldo: number; pedidos: number }> {
  const { rows } = await pool.query(
    `SELECT COALESCE(SUM(neto_vendedor), 0)::float AS saldo, COUNT(*)::int AS pedidos
     FROM orders WHERE vendor_id = $1 AND ${CONDICION_POR_LIQUIDAR}`,
    [vendorId]
  );
  return rows[0];
}

// Revisa a todos los vendedores con CLABE y genera las liquidaciones que correspondan.
// Es seguro correrla varias veces o en paralelo: cada vendedor se bloquea mientras se procesa
// y un pedido solo puede quedar en una liquidación.
export async function generarLiquidaciones(): Promise<number> {
  const { rows: candidatos } = await pool.query(
    `SELECT DISTINCT o.vendor_id FROM orders o JOIN vendors v ON v.id = o.vendor_id
     WHERE v.clabe IS NOT NULL AND o.${CONDICION_POR_LIQUIDAR.replace(/ AND /g, ' AND o.')}`
  );
  let creadas = 0;
  for (const { vendor_id } of candidatos) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: v } = await client.query(
        `SELECT id, clabe, titular_cuenta FROM vendors WHERE id = $1 AND clabe IS NOT NULL FOR UPDATE`,
        [vendor_id]
      );
      if (v.length === 0) {
        await client.query('ROLLBACK');
        continue;
      }
      const { rows: s } = await client.query(
        `SELECT COALESCE(SUM(neto_vendedor), 0)::float AS saldo,
                bool_or(entregado_at < (date_trunc('week', now() AT TIME ZONE $2) AT TIME ZONE $2)) AS de_semana_pasada
         FROM orders WHERE vendor_id = $1 AND ${CONDICION_POR_LIQUIDAR}`,
        [vendor_id, TZ()]
      );
      const saldo = r2(s[0].saldo);
      const motivo = saldo >= UMBRAL_LIQUIDACION ? 'umbral' : s[0].de_semana_pasada ? 'semanal' : null;
      if (!motivo || saldo <= 0) {
        await client.query('ROLLBACK');
        continue;
      }
      const { rows: liq } = await client.query(
        `INSERT INTO liquidaciones (vendor_id, monto, clabe, titular, motivo) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [vendor_id, saldo, v[0].clabe, v[0].titular_cuenta, motivo]
      );
      await client.query(`UPDATE orders SET liquidacion_id = $1 WHERE vendor_id = $2 AND ${CONDICION_POR_LIQUIDAR}`, [
        liq[0].id,
        vendor_id,
      ]);
      await client.query('COMMIT');
      creadas++;
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error(`[liquidaciones] Error con el vendedor ${vendor_id}:`, err);
    } finally {
      client.release();
    }
  }
  if (creadas > 0) console.log(`[liquidaciones] ${creadas} liquidación(es) nueva(s) por pagar.`);
  return creadas;
}

// Revisión automática cada 15 minutos (y al arrancar).
export function iniciarLiquidacionesAutomaticas(): void {
  if (process.env.LIQUIDACIONES_AUTOMATICAS === 'false') return;
  const correr = () => generarLiquidaciones().catch((err) => console.error('[liquidaciones]', err));
  setTimeout(correr, 10_000);
  setInterval(correr, 15 * 60_000);
}
