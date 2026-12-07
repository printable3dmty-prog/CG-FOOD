// Reglas del chat de un pedido.

// Horas que sigue abierto el chat después de entregar o cancelar el pedido (por si hay dudas).
export const HORAS_CHAT_DESPUES = 24;
export const MAX_TEXTO_CHAT = 500;

// El chat existe cuando el vendedor ya puede ver el pedido (en línea: ya pagado).
export function chatDisponible(o: { pago_estado: string }) {
  return o.pago_estado !== 'pendiente' && o.pago_estado !== 'rechazado';
}

// Se puede escribir mientras el pedido está activo y hasta 24 h después de cerrarse.
export function chatAbierto(o: {
  pago_estado: string;
  estado: string;
  entregado_at?: Date | string | null;
  cancelado_at?: Date | string | null;
  created_at: Date | string;
}) {
  if (!chatDisponible(o)) return false;
  if (o.estado !== 'entregado' && o.estado !== 'cancelado') return true;
  const cierre = o.estado === 'entregado' ? o.entregado_at : o.cancelado_at;
  const desde = new Date(cierre ?? o.created_at).getTime();
  return Date.now() - desde < HORAS_CHAT_DESPUES * 3600_000;
}
