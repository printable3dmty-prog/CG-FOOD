// Integración con Mercado Pago (Checkout Pro).
// Variables de entorno:
//   MP_ACCESS_TOKEN    Access token de la aplicación (Tus integraciones > Credenciales).
//   MP_WEBHOOK_SECRET  Clave secreta de notificaciones (Webhooks > Configurar notificaciones).
//   PUBLIC_API_URL     URL pública de este backend, para que Mercado Pago avise de los pagos.
//   MP_API_URL         Solo para pruebas locales; por defecto https://api.mercadopago.com
import crypto from 'crypto';

const apiUrl = () => process.env.MP_API_URL || 'https://api.mercadopago.com';

export function mercadoPagoConfigurado(): boolean {
  return !!process.env.MP_ACCESS_TOKEN;
}

async function mp<T>(path: string, init: { method?: string; body?: unknown; idempotencyKey?: string } = {}): Promise<T> {
  const token = process.env.MP_ACCESS_TOKEN;
  if (!token) throw new Error('Falta la variable de entorno MP_ACCESS_TOKEN.');
  const res = await fetch(`${apiUrl()}${path}`, {
    method: init.method ?? 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.idempotencyKey ? { 'X-Idempotency-Key': init.idempotencyKey } : {}),
    },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Mercado Pago respondió ${res.status}: ${text.slice(0, 300)}`);
  return (text ? JSON.parse(text) : {}) as T;
}

export interface PreferenciaInput {
  orderId: string;
  titulo: string;
  total: number;
  correoComprador: string;
}

// Crea el cobro. Se manda un solo concepto con el total que calculó el servidor
// (nunca precios que vengan de la app).
export async function crearPreferencia(input: PreferenciaInput): Promise<{ id: string; checkoutUrl: string }> {
  const publicUrl = process.env.PUBLIC_API_URL;
  const pref = await mp<{ id: string; init_point: string }>('/checkout/preferences', {
    method: 'POST',
    idempotencyKey: `pref-${input.orderId}`,
    body: {
      items: [
        {
          id: input.orderId,
          title: input.titulo.slice(0, 250),
          quantity: 1,
          currency_id: 'MXN',
          unit_price: Math.round(input.total * 100) / 100,
        },
      ],
      payer: { email: input.correoComprador },
      external_reference: input.orderId,
      ...(publicUrl ? { notification_url: `${publicUrl.replace(/\/$/, '')}/payments/mercadopago/webhook` } : {}),
      statement_descriptor: 'CG-FOOD',
    },
  });
  return { id: pref.id, checkoutUrl: pref.init_point };
}

export interface PagoMP {
  id: number | string;
  status: string; // approved, pending, in_process, rejected, cancelled, refunded, charged_back
  external_reference: string | null;
  transaction_amount: number;
  currency_id: string;
}

export function obtenerPago(paymentId: string): Promise<PagoMP> {
  return mp<PagoMP>(`/v1/payments/${encodeURIComponent(paymentId)}`);
}

// Respaldo por si la notificación no llega: busca pagos de un pedido por su referencia.
export async function buscarPagosDePedido(orderId: string): Promise<PagoMP[]> {
  const data = await mp<{ results: PagoMP[] }>(
    `/v1/payments/search?external_reference=${encodeURIComponent(orderId)}&sort=date_created&criteria=desc`
  );
  return data.results ?? [];
}

// Valida la firma de la notificación (header x-signature: "ts=...,v1=...").
// Plantilla firmada: "id:{data.id};request-id:{x-request-id};ts:{ts};"
export function firmaValida(xSignature: string | undefined, xRequestId: string | undefined, dataId: string | undefined): boolean {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret || !xSignature) return false;
  const partes = Object.fromEntries(
    xSignature.split(',').map((p) => {
      const [k, ...v] = p.trim().split('=');
      return [k, v.join('=')];
    })
  );
  const ts = partes.ts;
  const v1 = partes.v1;
  if (!ts || !v1) return false;
  let manifest = '';
  if (dataId) manifest += `id:${dataId.toLowerCase()};`;
  if (xRequestId) manifest += `request-id:${xRequestId};`;
  manifest += `ts:${ts};`;
  const esperado = crypto.createHmac('sha256', secret).update(manifest).digest('hex');
  const a = Buffer.from(esperado);
  const b = Buffer.from(v1);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
