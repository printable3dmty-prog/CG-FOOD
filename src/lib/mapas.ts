import { Linking } from 'react-native';

export interface Coordenadas {
  lat: number;
  lng: number;
}

// Centro del mapa cuando el vendedor todavía no pone su pin y no se pudo leer el GPS.
// Cámbialo por el centro de tu campus.
export const CENTRO_CAMPUS: Coordenadas = { lat: 25.724979, lng: -100.313305 };
// Las entregas a domicilio solo son dentro de este radio (el servidor también lo revisa: CAMPUS_RADIO_KM).
export const RADIO_CAMPUS_KM = 1.5;

export function distanciaKm(a: Coordenadas, b: Coordenadas) {
  const rad = (x: number) => (x * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function dentroDelCampus(c: Coordenadas) {
  return distanciaKm(CENTRO_CAMPUS, c) <= RADIO_CAMPUS_KM;
}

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
