import { Linking } from 'react-native';

export interface Coordenadas {
  lat: number;
  lng: number;
}

// Centro del mapa cuando el vendedor todavía no pone su pin y no se pudo leer el GPS.
// Cámbialo por el centro de tu campus.
export const CENTRO_CAMPUS: Coordenadas = { lat: 25.724979, lng: -100.313305 };

// Abre Google Maps (la app si está instalada, si no el navegador) con la ruta caminando
// desde donde está el comprador hasta el vendedor.
export function abrirComoLlegar({ lat, lng }: Coordenadas) {
  const url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;
  return Linking.openURL(url).catch(() => {});
}

export function haceCuanto(ms: number | null | undefined): string | null {
  if (!ms) return null;
  const min = Math.floor((Date.now() - ms) / 60_000);
  if (min < 1) return 'hace un momento';
  if (min < 60) return `hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.floor(h / 24);
  return `hace ${d} día${d === 1 ? '' : 's'}`;
}
