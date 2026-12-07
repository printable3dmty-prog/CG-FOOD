// Notificaciones push con el servicio de Expo (https://docs.expo.dev/push-notifications/sending-notifications/).
// El celular registra su token en /notificaciones/token; aquí se envían por usuario.
// Nunca truena la petición que lo llamó: si falla, solo se registra en el log.
import { pool } from '../db/pool';

const EXPO_PUSH_URL = process.env.EXPO_PUSH_URL || 'https://exp.host/--/api/v2/push/send';

export interface Aviso {
  titulo: string;
  cuerpo: string;
  data?: Record<string, string>;
}

export function esTokenExpo(token: string): boolean {
  return /^(ExponentPushToken|ExpoPushToken)\[[^\]]+\]$/.test(token);
}

export async function notificarUsuarios(userIds: (string | null | undefined)[], aviso: Aviso): Promise<void> {
  const ids = [...new Set(userIds.filter((x): x is string => !!x))];
  if (ids.length === 0) return;
  try {
    const { rows } = await pool.query(`SELECT token FROM push_tokens WHERE user_id = ANY($1::uuid[])`, [ids]);
    const tokens = rows.map((r) => r.token as string);
    if (tokens.length === 0) return;

    const mensajes = tokens.map((to) => ({
      to,
      title: aviso.titulo,
      body: aviso.cuerpo,
      data: aviso.data ?? {},
      sound: 'default',
      channelId: 'default',
      priority: 'high',
    }));

    // Expo acepta hasta 100 mensajes por petición.
    for (let i = 0; i < mensajes.length; i += 100) {
      const lote = mensajes.slice(i, i + 100);
      const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
      if (process.env.EXPO_ACCESS_TOKEN) headers.Authorization = `Bearer ${process.env.EXPO_ACCESS_TOKEN}`;
      const resp = await fetch(EXPO_PUSH_URL, { method: 'POST', headers, body: JSON.stringify(lote) });
      const json: any = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        console.error('[push] Expo respondió', resp.status, JSON.stringify(json).slice(0, 300));
        continue;
      }
      // Tokens de celulares que desinstalaron la app: se borran.
      const tickets: any[] = Array.isArray(json.data) ? json.data : [];
      const muertos = tickets
        .map((t, j) => (t?.status === 'error' && t?.details?.error === 'DeviceNotRegistered' ? lote[j].to : null))
        .filter(Boolean);
      if (muertos.length > 0) await pool.query(`DELETE FROM push_tokens WHERE token = ANY($1::text[])`, [muertos]);
    }
  } catch (err) {
    console.error('[push] No se pudo enviar la notificación:', err);
  }
}

export async function notificarDuenoDeNegocio(vendorId: string, aviso: Aviso): Promise<void> {
  const { rows } = await pool.query(`SELECT owner_user_id FROM vendors WHERE id = $1`, [vendorId]).catch(() => ({ rows: [] as any[] }));
  await notificarUsuarios([rows[0]?.owner_user_id], aviso);
}
