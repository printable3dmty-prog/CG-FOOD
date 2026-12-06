import React, { createContext, useContext, useMemo, useState } from 'react';
import { Order, OrderStatus } from '../types';

interface CreateOrderInput {
  vendorId: string;
  vendorNombre: string;
  buyerId: string;
  buyerNombre: string;
  items: { productId: string; nombre: string; precio: number; cantidad: number }[];
  total: number;
  puntoEntrega: string;
  metodoPago: 'efectivo' | 'transferencia';
  notas?: string;
}

interface OrdersContextValue {
  orders: Order[];
  createOrder: (input: CreateOrderInput) => Order;
  updateOrderStatus: (orderId: string, estado: OrderStatus) => void;
  ordersForBuyer: (buyerId: string) => Order[];
  ordersForVendor: (vendorId: string) => Order[];
}

const OrdersContext = createContext<OrdersContextValue | undefined>(undefined);

// Pedidos de ejemplo para que el panel de vendedor no se vea vacío en la demo.
const SEED_ORDERS: Order[] = [
  {
    id: 'o_seed_1',
    vendorId: 'v1',
    vendorNombre: 'Cocina de Vale',
    buyerId: 'u_demo_1',
    buyerNombre: 'Renata Solís',
    items: [{ productId: 'p1', nombre: 'Plato del día: Milanesa', precio: 65, cantidad: 1 }],
    total: 65,
    estado: 'pendiente',
    puntoEntrega: 'Explanada Central',
    metodoPago: 'efectivo',
    creadoEn: Date.now() - 1000 * 60 * 3,
  },
  {
    id: 'o_seed_2',
    vendorId: 'v1',
    vendorNombre: 'Cocina de Vale',
    buyerId: 'u_demo_2',
    buyerNombre: 'Carlos Ibarra',
    items: [
      { productId: 'p2', nombre: 'Guisado de pollo', precio: 55, cantidad: 2 },
      { productId: 'p3', nombre: 'Agua fresca', precio: 15, cantidad: 2 },
    ],
    total: 140,
    estado: 'preparando',
    puntoEntrega: 'Facultad de Ingeniería',
    metodoPago: 'transferencia',
    creadoEn: Date.now() - 1000 * 60 * 12,
  },
];

export function OrdersProvider({ children }: { children: React.ReactNode }) {
  const [orders, setOrders] = useState<Order[]>(SEED_ORDERS);

  const createOrder = (input: CreateOrderInput): Order => {
    const newOrder: Order = {
      id: 'o_' + Date.now(),
      estado: 'pendiente',
      creadoEn: Date.now(),
      ...input,
    };
    setOrders((prev) => [newOrder, ...prev]);
    return newOrder;
  };

  const updateOrderStatus = (orderId: string, estado: OrderStatus) => {
    setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, estado } : o)));
  };

  const ordersForBuyer = (buyerId: string) => orders.filter((o) => o.buyerId === buyerId);
  const ordersForVendor = (vendorId: string) => orders.filter((o) => o.vendorId === vendorId);

  const value = useMemo(
    () => ({ orders, createOrder, updateOrderStatus, ordersForBuyer, ordersForVendor }),
    [orders]
  );

  return <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>;
}

export function useOrders() {
  const ctx = useContext(OrdersContext);
  if (!ctx) throw new Error('useOrders debe usarse dentro de OrdersProvider');
  return ctx;
}
