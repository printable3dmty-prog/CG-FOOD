// Zona de Ciudad Universitaria: las entregas a domicilio solo se aceptan dentro de este círculo.
// Se puede ajustar con variables de entorno sin cambiar código.
export const CAMPUS = {
  lat: Number(process.env.CAMPUS_LAT ?? 25.724979),
  lng: Number(process.env.CAMPUS_LNG ?? -100.313305),
  radioKm: Number(process.env.CAMPUS_RADIO_KM ?? 1.5),
};

// Distancia en km entre dos puntos (fórmula de haversine).
export function distanciaKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export function dentroDelCampus(c: { lat: number; lng: number }) {
  return distanciaKm(CAMPUS, c) <= CAMPUS.radioKm;
}
