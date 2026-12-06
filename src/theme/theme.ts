// Tema visual de CG-FOOD
// Estilo moderno tipo delivery: colores vivos, tarjetas redondeadas, sombras suaves.

export const colors = {
  primary: '#FF5A36', // naranja vibrante (acción principal, CTA)
  primaryDark: '#E1441F',
  secondary: '#1F2A44', // azul marino (texto fuerte / header)
  accent: '#2EC4B6', // turquesa (estados positivos, disponible)
  warning: '#FFB703',
  danger: '#E63946',
  background: '#F7F7FA',
  surface: '#FFFFFF',
  border: '#ECECF1',
  textPrimary: '#1A1B25',
  textSecondary: '#6B6E82',
  textMuted: '#9B9DB0',
  white: '#FFFFFF',
  overlay: 'rgba(26,27,37,0.55)',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
};

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  xl: 28,
  pill: 999,
};

export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 20,
  xl: 24,
  xxl: 30,
};

export const shadow = {
  card: {
    shadowColor: '#1A1B25',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
  },
  floating: {
    shadowColor: '#1A1B25',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 20,
    elevation: 8,
  },
};

export const statusColors: Record<string, string> = {
  pendiente: '#FFB703',
  confirmado: '#2EC4B6',
  preparando: '#FF5A36',
  listo: '#2EC4B6',
  en_camino: '#457B9D',
  entregado: '#2A9D8F',
  cancelado: '#E63946',
};

export const statusLabels: Record<string, string> = {
  pendiente: 'Pendiente',
  confirmado: 'Confirmado',
  preparando: 'Preparando',
  listo: 'Listo para recoger',
  en_camino: 'En camino',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};
