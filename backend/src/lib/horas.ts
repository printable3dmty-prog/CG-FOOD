// Hora en formato local del campus ("1:30 p.m.").
const TZ = process.env.TZ_NEGOCIO || 'America/Mexico_City';

export function horaLocal(fecha: Date | string | number) {
  return new Date(fecha).toLocaleTimeString('es-MX', { hour: 'numeric', minute: '2-digit', timeZone: TZ });
}
