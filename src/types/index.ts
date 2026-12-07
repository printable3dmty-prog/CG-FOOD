export type UserRole = 'comprador' | 'vendedor';

export interface User {
  id: string;
  nombre: string;
  correo: string; // debe terminar en dominio institucional
  carrera?: string;
  rol: UserRole;
  avatarColor: string;
  esAdmin?: boolean;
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
  fotoUrl?: string | null; // ruta relativa al backend; usar urlFoto()
  fotoRevision?: RevisionImagen | null; // solo para el dueño: foto nueva esperando revisión o rechazada
}

// Las fotos y banners nuevos los revisa el equipo (24 a 48 h) antes de publicarse.
export interface RevisionImagen {
  estado: 'pendiente' | 'rechazada';
  motivo: string | null;
  enviadaEn: number;
}

export interface Vendor {
  id: string;
  nombre: string;
  tipo: 'estudiante' | 'negocio';
  categoria: string;
  calificacion: number;
  totalCalificaciones?: number; // 0 = negocio nuevo, sin calificaciones todavía
  tiempoEntregaMin: number;
  tiempoEntregaMax: number;
  ubicacion: string; // punto de encuentro dentro del campus
  emoji: string;
  colorFondo: string;
  abierto: boolean;
  estadoAprobacion: EstadoAprobacion;
  coordenadas?: { lat: number; lng: number } | null; // pin en el mapa
  ubicacionActualizadaEn?: number | null;
  preorden?: boolean; // todavía no llega al campus, pero ya recibe pedidos
  llegadaEn?: number | null; // hora a la que llega (solo con pre-orden)
  aceptaRecoger?: boolean; // el comprador recoge en el punto del vendedor
  aceptaDomicilio?: boolean; // el vendedor lo lleva (solo dentro de Ciudad Universitaria)
  bannerUrl?: string | null; // imagen de portada aprobada; usar urlFoto()
  bannerRevision?: RevisionImagen | null; // solo en el negocio propio
  // Solo vienen en el negocio propio (/vendors/mine):
  rfc?: string | null;
  motivoRechazo?: string | null;
  solicitadoEn?: number | null;
  clabe?: string | null; // enmascarada: "•••• 1234"
  titularCuenta?: string | null;
}

export type EstadoAprobacion = 'pendiente' | 'aprobado' | 'rechazado';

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
  metodoPago: MetodoPago;
  pagoEstado: PagoEstado;
  checkoutUrl?: string | null; // solo mientras el pago en línea está pendiente
  creadoEn: number;
  notas?: string;
  esPreorden?: boolean;
  llegadaEn?: number | null;
  calificacion?: Calificacion | null;
  entregadoEn?: number | null;
  modoEntrega?: ModoEntrega;
  entregaCoordenadas?: { lat: number; lng: number } | null;
  chatDisponible?: boolean;
  chatAbierto?: boolean;
  mensajesSinLeer?: number;
}

export type ModoEntrega = 'recoger' | 'domicilio';

export interface MensajeChat {
  id: string;
  texto: string;
  mio: boolean;
  creadoEn: number;
}

export interface Calificacion {
  estrellas: number;
  comentario: string | null;
}

export interface Resena {
  estrellas: number;
  comentario: string | null;
  autor: string;
  fecha: number;
}

export type MetodoPago = 'efectivo' | 'transferencia' | 'mercadopago';
export type PagoEstado = 'no_aplica' | 'pendiente' | 'aprobado' | 'rechazado' | 'reembolso_pendiente' | 'reembolsado';

export interface Liquidacion {
  id: string;
  monto: number;
  estado: 'pendiente' | 'pagada' | 'fallida';
  motivo: 'umbral' | 'semanal';
  referencia: string | null;
  creadaEn: number;
  pagadaEn: number | null;
}

export interface CalculoImpuestos {
  total: number;
  base: number;
  ivaTrasladado: number;
  iva: number;
  isr: number;
  neto: number;
  tasaIva: number;
  tasaIsr: number;
}

export interface VendorStats {
  zonaHoraria: string;
  ventasMes: { total: number; pedidos: number; ticketPromedio: number };
  porDia: { fecha: string; total: number; pedidos: number }[];
  porDiaSemana: { dia: number; total: number; pedidos: number }[];
  mejoresCompradores: { nombre: string; pedidos: number; total: number }[];
  impuestosMes: {
    conRfc: boolean;
    tasas: { iva: number; isr: number };
    retenidoPorCgfood: CalculoImpuestos;
    aCargoDelVendedor: CalculoImpuestos;
    total: CalculoImpuestos;
    porMetodo: (CalculoImpuestos & { metodoPago: string; pedidos: number; retieneCgfood: boolean })[];
  };
  pagos: {
    tieneClabe: boolean;
    saldoPorLiquidar: number;
    pedidosPorLiquidar: number;
    umbral: number;
    comisionPorcentaje: number;
    liquidaciones: Liquidacion[];
  };
}
