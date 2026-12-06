export type UserRole = 'comprador' | 'vendedor';

export interface User {
  id: string;
  nombre: string;
  correo: string; // debe terminar en dominio institucional
  carrera?: string;
  rol: UserRole;
  avatarColor: string;
}

export type OrderStatus =
  | 'pendiente'
  | 'confirmado'
  | 'preparando'
  | 'listo'
  | 'en_camino'
  | 'entregado'
  | 'cancelado';

export interface Product {
  id: string;
  vendorId: string;
  nombre: string;
  descripcion: string;
  precio: number;
  categoria: string;
  disponible: boolean;
  emoji: string;
}

export interface Vendor {
  id: string;
  nombre: string;
  tipo: 'estudiante' | 'negocio';
  categoria: string;
  calificacion: number;
  tiempoEntregaMin: number;
  tiempoEntregaMax: number;
  ubicacion: string; // punto de encuentro dentro del campus
  emoji: string;
  colorFondo: string;
  abierto: boolean;
}

export interface CartItem {
  product: Product;
  cantidad: number;
  notas?: string;
}

export interface OrderItem {
  productId: string;
  nombre: string;
  precio: number;
  cantidad: number;
}

export interface Order {
  id: string;
  vendorId: string;
  vendorNombre: string;
  buyerId: string;
  buyerNombre: string;
  items: OrderItem[];
  total: number;
  estado: OrderStatus;
  puntoEntrega: string;
  metodoPago: 'efectivo' | 'transferencia';
  creadoEn: number;
  notas?: string;
}
