import React, { createContext, useContext, useMemo, useState } from 'react';
import { CartItem, Product, Vendor } from '../types';

type VendorInfo = Pick<Vendor, 'id' | 'nombre' | 'emoji' | 'ubicacion'>;

interface CartContextValue {
  vendorId: string | null;
  vendorInfo: VendorInfo | null;
  items: CartItem[];
  total: number;
  addItem: (product: Product, vendor?: VendorInfo) => void;
  decreaseItem: (productId: string) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  totalUnidades: number;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [vendorId, setVendorId] = useState<string | null>(null);
  const [vendorInfo, setVendorInfo] = useState<VendorInfo | null>(null);
  const [items, setItems] = useState<CartItem[]>([]);

  const addItem = (product: Product, vendor?: VendorInfo) => {
    setItems((prev) => {
      // Si el carrito tiene productos de otro vendedor, se reinicia (un pedido = un vendedor)
      if (vendorId && vendorId !== product.vendorId) {
        setVendorId(product.vendorId);
        setVendorInfo(vendor ?? null);
        return [{ product, cantidad: 1 }];
      }
      if (!vendorId) {
        setVendorId(product.vendorId);
        setVendorInfo(vendor ?? null);
      }

      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, cantidad: i.cantidad + 1 } : i
        );
      }
      return [...prev, { product, cantidad: 1 }];
    });
  };

  const decreaseItem = (productId: string) => {
    setItems((prev) => {
      const next = prev
        .map((i) => (i.product.id === productId ? { ...i, cantidad: i.cantidad - 1 } : i))
        .filter((i) => i.cantidad > 0);
      if (next.length === 0) {
        setVendorId(null);
        setVendorInfo(null);
      }
      return next;
    });
  };

  const removeItem = (productId: string) => {
    setItems((prev) => {
      const next = prev.filter((i) => i.product.id !== productId);
      if (next.length === 0) {
        setVendorId(null);
        setVendorInfo(null);
      }
      return next;
    });
  };

  const clearCart = () => {
    setItems([]);
    setVendorId(null);
    setVendorInfo(null);
  };

  const total = items.reduce((sum, i) => sum + i.product.precio * i.cantidad, 0);
  const totalUnidades = items.reduce((sum, i) => sum + i.cantidad, 0);

  const value = useMemo(
    () => ({ vendorId, vendorInfo, items, total, addItem, decreaseItem, removeItem, clearCart, totalUnidades }),
    [vendorId, vendorInfo, items, total, totalUnidades]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart debe usarse dentro de CartProvider');
  return ctx;
}
