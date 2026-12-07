// Fotos de productos: se eligen de la galería o se toman con la cámara, se recortan en cuadro
// y se reducen a 800 px en JPEG antes de subirlas (≈ 50-150 KB), para no gastar datos.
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

async function reducir(uri: string): Promise<FotoLista> {
  const ctx = ImageManipulator.manipulate(uri).resize({ width: 800 });
  const img = await ctx.renderAsync();
  const out = await img.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
  return { uri: out.uri, base64: out.base64 ?? '' };
}

async function desde(origen: 'camara' | 'galeria'): Promise<FotoLista | null> {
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
  const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 };
  const res = origen === 'camara' ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
  if (res.canceled || !res.assets?.[0]) return null;
  return reducir(res.assets[0].uri);
}

// Pregunta si usar la cámara o la galería y devuelve la foto lista para subir (o null si cancela).
export function elegirFoto(): Promise<FotoLista | null> {
  return new Promise((resolve) => {
    Alert.alert('Foto del producto', '¿De dónde la tomamos?', [
      { text: 'Cámara', onPress: () => desde('camara').then(resolve, () => resolve(null)) },
      { text: 'Galería', onPress: () => desde('galeria').then(resolve, () => resolve(null)) },
      { text: 'Cancelar', style: 'cancel', onPress: () => resolve(null) },
    ]);
  });
}
