// Notificaciones push: pedidos nuevos (vendedor), cambios de estado (comprador),
// aprobación del negocio y transferencias. El backend envía con el servicio de Expo.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { api } from './api';

let tokenActual: string | null = null;
let ultimoAtendido = false;

// Mostrar el aviso aunque la app esté abierta.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

// Pide permiso, obtiene el token del celular y lo registra para el usuario con sesión.
// Si algo falla (emulador, sin permiso, APK sin Firebase) simplemente no hay avisos.
export async function registrarNotificaciones(): Promise<void> {
  try {
    if (Platform.OS === 'web' || !Device.isDevice) return;
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Pedidos',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF5A36',
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    if (status !== 'granted') return;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
    tokenActual = data;
    await api.post('/notificaciones/token', { token: data });
  } catch (err) {
    console.warn('[notificaciones] No se pudo registrar:', err);
  }
}

// Al cerrar sesión: este celular deja de recibir avisos de esa cuenta.
export async function quitarNotificaciones(): Promise<void> {
  if (!tokenActual) return;
  try {
    await api.delete('/notificaciones/token', { body: { token: tokenActual } });
  } catch {
    // si falla, el backend lo reasigna cuando otra cuenta inicie sesión en este celular
  }
  tokenActual = null;
}

export type DatosAviso = { tipo?: string; orderId?: string; para?: 'comprador' | 'vendedor' };

// Llama a `onAbrir` cuando el usuario toca un aviso (también si la app estaba cerrada).
export function escucharToques(onAbrir: (datos: DatosAviso) => void): () => void {
  // El aviso con el que se abrió la app (estando cerrada) se atiende una sola vez.
  if (!ultimoAtendido) {
    ultimoAtendido = true;
    const ultimo = Notifications.getLastNotificationResponse();
    if (ultimo) onAbrir((ultimo.notification.request.content.data ?? {}) as DatosAviso);
  }
  const sub = Notifications.addNotificationResponseReceivedListener((resp) =>
    onAbrir((resp.notification.request.content.data ?? {}) as DatosAviso)
  );
  return () => sub.remove();
}
