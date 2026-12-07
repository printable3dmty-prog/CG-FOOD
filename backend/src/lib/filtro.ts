// Filtro de palabras no permitidas para lo que se publica en la app (productos y negocios).
// Normaliza el texto (minúsculas, sin acentos, números/símbolos que imitan letras, letras repetidas)
// para atrapar variantes como "P3ndej0" o "putaaa", y compara palabra por palabra para no
// bloquear comida legítima ("chile", "leche", "huevos", "pan", "perrito", "mamón", "panocha").

// Palabras completas (ya normalizadas).
const PALABRAS = [
  // groserías e insultos
  'puto', 'puta', 'putos', 'putas', 'putito', 'putita', 'pinche', 'pinches', 'culo', 'culos', 'ojete', 'ojetes',
  'mamada', 'mamadas', 'joto', 'jotos', 'marica', 'zorra', 'zorras', 'idiota', 'idiotas', 'estupido', 'estupida',
  'imbecil', 'imbeciles', 'verga', 'vergas', 'vergudo', 'pito', 'pitos', 'pene', 'penes', 'vagina', 'sexo', 'sexual', 'xxx', 'nopor', 'pucha',
  // drogas y armas
  'mota', 'weed', 'thc', 'cbd', 'lsd', 'droga', 'drogas', 'porro', 'porros', 'pistola', 'pistolas',
];

// Raíces inconfundibles: se buscan dentro de las palabras ("pendejada") y letra por letra ("p e n d e j o").
const RAICES = [
  'pendej', 'chinga', 'chingo', 'chingue', 'mierd', 'culer', 'cabron', 'maricon',
  'marihuan', 'mariguan', 'cocaina', 'porno', 'metanfetamina', 'fentanil',
];

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', '$': 's', '!': 'i' };

function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '') // acentos
    .replace(/[0134578@$!]/g, (c) => LEET[c] ?? c)
    .replace(/(.)\1+/g, '$1'); // "putaaa" → "puta"
}

const colapsar = (p: string) => p.replace(/(.)\1+/g, '$1');
const SET_PALABRAS = new Set(PALABRAS.map(colapsar));
const RAICES_N = RAICES.map(colapsar);

// Devuelve la palabra encontrada, o null si el texto está bien.
export function palabraProhibida(texto: string | null | undefined): string | null {
  if (!texto) return null;
  const n = normalizar(texto);
  for (const palabra of n.split(/[^a-zñ]+/)) {
    if (SET_PALABRAS.has(palabra)) return palabra;
    const raiz = RAICES_N.find((r) => palabra.includes(r));
    if (raiz) return raiz;
  }
  // Letras sueltas seguidas ("p.u.t.o", "v e r g a") se juntan y se revisan como una palabra.
  for (const grupo of n.match(/(?:^|[^a-zñ])((?:[a-zñ][^a-zñ]+){2,}[a-zñ])(?=$|[^a-zñ])/g) ?? []) {
    const junto = grupo.replace(/[^a-zñ]/g, '');
    if (SET_PALABRAS.has(junto)) return junto;
    const raiz = RAICES_N.find((r) => junto.includes(r));
    if (raiz) return raiz;
  }
  return null;
}

export const MENSAJE_FILTRO = 'Tiene palabras que no se permiten en CG Food. Cámbialo por favor.';

// Para los esquemas de zod: rechaza el texto si trae una palabra no permitida.
export const sinPalabrasProhibidas = (v: string) => !palabraProhibida(v);
