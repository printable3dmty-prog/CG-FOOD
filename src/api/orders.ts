import { api } from '../lib/api';
import { Calificacion, MensajeChat, MetodoPago, ModoEntrega, Order, OrderStatus, PagoEstado } from '../types';

interface OrderResponse {
  id: string;
  vendorId: string;
  vendorNombre?: string;
  buyerId: string;
  buyerNombre?: string;
  items: { productId: string; nombre: string; precio: number; cantidad: number }[];
  total: number;
  estado: OrderStatus;
  puntoEntrega: string;
  metodoPago: MetodoPago;
  pagoEstado?: PagoEstado;
  checkoutUrl?: string | null;
  notas?: string;
  creadoEn: number;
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

function toOrder(o: OrderResponse): Order {
  return {
    id: o.id,
    vendorId: o.vendorId,
    vendorNombre: o.vendorNombre ?? '',
    buyerId: o.buyerId,
    buyerNombre: o.buyerNombre ?? '',
    items: o.items,
    total: o.total,
    estado: o.estado,
    puntoEntrega: o.puntoEntrega,
    metodoPago: o.metodoPago,
    pagoEstado: o.pagoEstado ?? 'no_aplica',
    checkoutUrl: o.checkoutUrl ?? null,
    notas: o.notas,
    creadoEn: o.creadoEn,
    esPreorden: o.esPreorden ?? false,
    llegadaEn: o.llegadaEn ?? null,
    calificacion: o.calificacion ?? null,
    entregadoEn: o.entregadoEn ?? null,
    modoEntrega: o.modoEntrega ?? 'recoger',
    entregaCoordenadas: o.entregaCoordenadas ?? null,
    chatDisponible: o.chatDisponible ?? false,
    chatAbierto: o.chatAbierto ?? false,
    mensajesSinLeer: o.mensajesSinLeer ?? 0,
  };
}

export interface CreateOrderInput {
  vendorId: string;
  items: { productId: string; cantidad: number }[];
  modoEntrega: ModoEntrega;
  puntoEntrega?: string; // solo para "domicilio"
  entregaCoordenadas?: { lat: number; lng: number } | null;
  metodoPago: MetodoPago;
  notas?: string;
}

export async function createOrder(input: CreateOrderInput): Promise<Order> {
  const data = await api.post<{ order: OrderResponse }>('/orders', input);
  return toOrder(data.order);
}

export async function listMyOrders(): Promise<Order[]> {
  const data = await api.get<{ orders: OrderResponse[] }>('/orders/mine');
  return data.orders.map(toOrder);
}

export async function listVendorOrders(): Promise<Order[]> {
  const data = await api.get<{ orders: OrderResponse[] }>('/orders/vendor');
  return data.orders.map(toOrder);
}

export async function getOrder(id: string): Promise<Order> {
  const data = await api.get<{ order: OrderResponse }>(`/orders/${id}`);
  return toOrder(data.order);
}

export async function updateOrderStatus(id: string, estado: OrderStatus): Promise<Order> {
  const data = await api.patch<{ order: OrderResponse }>(`/orders/${id}/status`, { estado });
  return toOrder(data.order);
}

export async function calificarPedido(id: string, estrellas: number, comentario?: string): Promise<Calificacion> {
  const data = await api.post<{ calificacion: Calificacion }>(`/orders/${id}/calificacion`, { estrellas, comentario });
  return data.calificacion;
}

export interface ChatInfo {
  disponible: boolean;
  abierto: boolean;
  con: string; // nombre de la otra persona
}

export async function listMensajes(orderId: string, despues?: number): Promise<{ mensajes: MensajeChat[]; chat: ChatInfo }> {
  const q = despues ? `?despues=${despues}` : '';
  return api.get<{ mensajes: MensajeChat[]; chat: ChatInfo }>(`/orders/${orderId}/mensajes${q}`);
}

export async function enviarMensaje(orderId: string, texto: string): Promise<MensajeChat> {
  const data = await api.post<{ mensaje: MensajeChat }>(`/orders/${orderId}/mensajes`, { texto });
  return data.mensaje;
}
