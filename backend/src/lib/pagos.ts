// Estado de pago de los pedidos con Mercado Pago.
import { pool } from '../db/pool';
import { buscarPagosDePedido, mercadoPagoConfigurado, PagoMP } from './mercadopago';
import { notificarDuenoDeNegocio } from './push';
import { horaLocal } from './horas';

// Aplica a un pedido la información de un pago consultada directamente a Mercado Pago.
// Solo se acepta si el pago corresponde a este pedido, es en MXN y por el total exacto.
export async function aplicarPago(pago: PagoMP): Promise<void> {
  const orderId = pago.external_reference;
  if (!orderId) return;
  const { rows } = await pool.query(`SELECT id, total, pago_estado, metodo_pago FROM orders WHERE id::text = $1`, [orderId]);
  if (rows.length === 0 || rows[0].metodo_pago !== 'mercadopago') return;
  const order = rows[0];

  if (pago.status === 'approved') {
    const montoCorrecto = pago.currency_id === 'MXN' && Math.abs(Number(pago.transaction_amount) - Number(order.total)) < 0.01;
    if (!montoCorrecto) {
      console.error(`[pagos] Pago ${pago.id} no coincide con el pedido ${orderId} (monto o moneda). Se ignora.`);
      return;
    }
    const { rows: aprobados } = await pool.query(
      `UPDATE orders SET pago_estado = 'aprobado', mp_payment_id = $1, pagado_at = COALESCE(pagado_at, now())
       WHERE id = $2 AND pago_estado IN ('pendiente', 'rechazado') RETURNING id, vendor_id, total, punto_entrega, es_preorden, llegada_at, modo_entrega`,
      [String(pago.id), orderId]
    );
    // Solo la primera vez que se aprueba: ahora el vendedor ya puede verlo.
    if (aprobados.length > 0) {
      const o = aprobados[0];
      notificarDuenoDeNegocio(o.vendor_id, {
        titulo: `Nuevo pedido pagado por $${Number(o.total).toLocaleString('es-MX', { maximumFractionDigits: 2 })}`,
        cuerpo: (() => {
          const donde = o.modo_entrega === 'domicilio' ? `llévalo a ${o.punto_entrega}` : `entrega en ${o.punto_entrega}`;
          return o.es_preorden && o.llegada_at
            ? `Pre-orden para cuando llegues (${horaLocal(o.llegada_at)}) · ${donde}`
            : `${donde[0].toUpperCase()}${donde.slice(1)}. Tócalo para verlo.`;
        })(),
        data: { tipo: 'pedido_vendedor', orderId: String(o.id) },
      }).catch(() => {});
    }
  } else if (pago.status === 'rejected' || pago.status === 'cancelled') {
    await pool.query(`UPDATE orders SET pago_estado = 'rechazado' WHERE id = $1 AND pago_estado = 'pendiente'`, [orderId]);
  } else if (pago.status === 'refunded' || pago.status === 'charged_back') {
    await pool.query(
      `UPDATE orders SET pago_estado = 'reembolsado' WHERE id = $1 AND pago_estado IN ('aprobado', 'reembolso_pendiente')`,
      [orderId]
    );
  }
}

// Respaldo por si la notificación de Mercado Pago no llegó: consulta el pago del pedido.
// Se limita a una consulta cada 10 segundos por pedido (la app pregunta cada 5).
const ultimaConsulta = new Map<string, number>();
export async function sincronizarPagoPendiente(orderId: string): Promise<void> {
  if (!mercadoPagoConfigurado()) return;
  const ahora = Date.now();
  if ((ultimaConsulta.get(orderId) ?? 0) > ahora - 10_000) return;
  ultimaConsulta.set(orderId, ahora);
  try {
    const pagos = await buscarPagosDePedido(orderId);
    const aprobado = pagos.find((p) => p.status === 'approved');
    if (aprobado) await aplicarPago(aprobado);
    else if (pagos[0]) await aplicarPago(pagos[0]);
  } catch (err) {
    console.error(`[pagos] No se pudo consultar el pago del pedido ${orderId}:`, err);
  }
}
