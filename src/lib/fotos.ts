// Fotos de productos y banners: se eligen de la galería o se toman con la cámara, se recortan
// (cuadro para productos, 16:9 para el banner) y se reducen en JPEG antes de subirlas, para no gastar datos.
import { Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { API_BASE_URL } from '../config';

export interface FotoLista {
  uri: string; // para mostrarla antes de subirla
  base64: string;
}

export function urlFoto(fotoUrl: string | null | undefined): string | null {
  if (!fotoUrl) return null;
  return fotoUrl.startsWith('http') ? fotoUrl : `${API_BASE_URL}${fotoUrl}`;
}

export type TipoFoto = 'producto' | 'banner';
const FORMATO: Record<TipoFoto, { aspect: [number, number]; ancho: number; titulo: string }> = {
  producto: { aspect: [1, 1], ancho: 800, titulo: 'Foto del producto' },
  banner: { aspect: [16, 9], ancho: 1200, titulo: 'Banner de tu negocio' },
};

async function reducir(uri: string, ancho: number): Promise<FotoLista> {
  const ctx = ImageManipulator.manipulate(uri).resize({ width: ancho });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
  return { uri: out.uri, base64: out.base64 ?? '' };
}

async function desde(origen: 'camara' | 'galeria', tipo: TipoFoto): Promise<FotoLista | null> {
  const permiso =
    origen === 'camara'
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permiso.granted) {
    Alert.alert(
      'Permiso necesario',
      origen === 'camara' ? 'Activa el permiso de cámara para tomar la foto.' : 'Activa el permiso de fotos para elegir una imagen.'
    );
    return null;
  }
  const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: FORMATO[tipo].aspect, quality: 1 };
  const res = origen === 'camara' ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
  if (res.canceled || !res.assets?.[0]) return null;
  return reducir(res.assets[0].uri, FORMATO[tipo].ancho);
}

// Pregunta si usar la cámara o la galería y devuelve la foto lista para subir (o null si cancela).
export function elegirFoto(tipo: TipoFoto = 'producto'): Promise<FotoLista | null> {
  return new Promise((resolve) => {
    Alert.alert(FORMATO[tipo].titulo, '¿De dónde la tomamos?', [
      { text: 'Cámara', onPress: () => desde('camara', tipo).then(resolve, () => resolve(null)) },
      { text: 'Galería', onPress: () => desde('galeria', tipo).then(resolve, () => resolve(null)) },
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(null) },
    ]);
  });
}

// Texto corto para el dueño sobre una imagen que el equipo está revisando o rechazó.
export function textoRevision(rev: { estado: 'pendiente' | 'rechazada'; motivo: string | null } | null | undefined): string | null {
  if (!rev) return null;
  return rev.estado === 'pendiente' ? 'En revisión (24 a 48 h)' : `No aprobada: ${rev.motivo ?? 'sin motivo'}`;
}
