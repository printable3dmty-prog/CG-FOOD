import { api } from '../lib/api';
import { MetodoPago, Order, OrderStatus, PagoEstado } from '../types';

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
  };
}

export interface CreateOrderInput {
  vendorId: string;
  items: { productId: string; cantidad: number }[];
  puntoEntrega: string;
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
