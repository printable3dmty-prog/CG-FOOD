import { Router } from 'express';
import { firmaValida, obtenerPago } from '../lib/mercadopago';
import { aplicarPago } from '../lib/pagos';

const router = Router();

// Notificaciones de Mercado Pago (configurar esta URL en Webhooks, evento "Pagos").
// La notificación solo dice "cambió el pago X": el estado real siempre se consulta
// a Mercado Pago con nuestro token, así que una notificación falsa no puede marcar
// un pedido como pagado. Si hay MP_WEBHOOK_SECRET, además se valida la firma.
router.post('/mercadopago/webhook', async (req, res) => {
  const tipo = (req.query.type as string) || req.body?.type || req.body?.topic;
  const dataId = (req.query['data.id'] as string) || req.body?.data?.id?.toString();

  if (process.env.MP_WEBHOOK_SECRET) {
    const ok = firmaValida(req.header('x-signature'), req.header('x-request-id'), dataId);
    if (!ok) return res.status(401).json({ error: 'Firma inválida.' });
  }

  if (tipo !== 'payment' || !dataId) return res.status(200).json({ ok: true, ignorado: true });

  try {
    const pago = await obtenerPago(dataId);
    await aplicarPago(pago);
    res.status(200).json({ ok: true });
  } catch (err) {
    // 500 para que Mercado Pago reintente más tarde.
    console.error('[webhook mercadopago] Error procesando el pago', dataId, err);
    res.status(500).json({ error: 'No se pudo procesar.' });
  }
});

export default router;
