// Actualizaciones de la app.
// - Updates (OTA): cambios de pantallas y lógica que llegan con `eas update`, sin APK nuevo.
// - APK nuevo: cuando un cambio trae librerías nativas, el backend indica la versión mínima
//   (APP_VERSION_MINIMA) y el enlace de descarga (APP_APK_URL).
import * as Updates from 'expo-updates';
import { api } from './api';

export type ResultadoBusqueda = 'descargada' | 'al_dia' | 'no_disponible' | 'error';

export function versionInstalada(): { apk: string; update: string } {
  const apk = Updates.runtimeVersion ?? 'desarrollo';
  const fecha = Updates.createdAt;
  const update = Updates.isEmbeddedLaunch || !fecha
    ? 'la incluida en el APK'
    : fecha.toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return { apk, update };
}

// Busca y descarga una actualización. Si hay, queda lista para aplicarse con `aplicarActualizacion`.
export async function buscarActualizacion(): Promise<ResultadoBusqueda> {
  if (__DEV__ || !Updates.isEnabled) return 'no_disponible';
  try {
    const check = await Updates.checkForUpdateAsync();
    if (!check.isAvailable) return 'al_dia';
    const res = await Updates.fetchUpdateAsync();
    return res.isNew ? 'descargada' : 'al_dia';
  } catch {
    return 'error';
  }
}

export function aplicarActualizacion(): Promise<void> {
  return Updates.reloadAsync();
}

// Compara "1.2.0" con "1.10.0" número por número.
export function esVersionMenor(a: string, b: string): boolean {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x < y;
  }
  return false;
}

// Devuelve el enlace de descarga si este APK es más viejo que la versión mínima que pide el backend.
export async function apkNuevoRequerido(): Promise<{ apkUrl: string | null; versionMinima: string } | null> {
  const actual = Updates.runtimeVersion;
  if (!actual) return null;
  try {
    const data = await api.get<{ versionMinima: string | null; apkUrl: string | null }>('/app/version', { auth: false });
    if (data.versionMinima && esVersionMenor(actual, data.versionMinima)) {
      return { apkUrl: data.apkUrl, versionMinima: data.versionMinima };
    }
  } catch {
    // sin conexión: no se molesta al usuario
  }
  return null;
}
