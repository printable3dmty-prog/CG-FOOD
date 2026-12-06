// "1:30 p.m."
export function formatoHora(ms: number) {
  return new Date(ms).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit' });
}

// "hoy a la 1:30 p.m." / "mañana a las 8:00 a.m."
export function cuandoLlega(ms: number) {
  const fecha = new Date(ms);
  const hoy = new Date();
  const manana = new Date();
  manana.setDate(hoy.getDate() + 1);
  const dia = fecha.toDateString() === hoy.toDateString() ? 'hoy' : fecha.toDateString() === manana.toDateString() ? 'mañana' : fecha.toLocaleDateString('es-MX', { weekday: 'long' });
  const articulo = fecha.getHours() % 12 === 1 ? 'a la' : 'a las';
  return `${dia} ${articulo} ${formatoHora(ms)}`;
}

// Opciones de hora de llegada para la pre-orden: cada 15 minutos, de 30 min a 18 h desde ahora.
export function opcionesDeLlegada(desde = Date.now()): number[] {
  const paso = 15 * 60_000;
  const primera = Math.ceil((desde + 30 * 60_000) / paso) * paso;
  const ultima = desde + 18 * 3600_000;
  const lista: number[] = [];
  for (let t = primera; t <= ultima; t += paso) lista.push(t);
  return lista;
}
