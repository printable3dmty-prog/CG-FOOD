// Validación de CLABE interbancaria (18 dígitos con dígito verificador).
// Algoritmo de Banxico: pesos 3,7,1 sobre los primeros 17 dígitos.
export function esClabeValida(clabe: string): boolean {
  if (!/^\d{18}$/.test(clabe)) return false;
  const pesos = [3, 7, 1];
  let suma = 0;
  for (let i = 0; i < 17; i++) {
    suma += (Number(clabe[i]) * pesos[i % 3]) % 10;
  }
  const verificador = (10 - (suma % 10)) % 10;
  return verificador === Number(clabe[17]);
}

// Para mostrarla sin exponerla completa: "•••• 1234".
export function enmascararClabe(clabe: string | null | undefined): string | null {
  return clabe ? `•••• ${clabe.slice(-4)}` : null;
}
