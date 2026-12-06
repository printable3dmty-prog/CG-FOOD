import React, { createContext, useContext, useMemo, useState } from 'react';
import { Product } from '../types';
import { PRODUCTS } from '../data/mockData';

interface ProductsContextValue {
  products: Product[];
  getProductsByVendor: (vendorId: string) => Product[];
  toggleAvailability: (productId: string) => void;
  addProduct: (p: Omit<Product, 'id'>) => void;
  removeProduct: (productId: string) => void;
}

const ProductsContext = createContext<ProductsContextValue | undefined>(undefined);

export function ProductsProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(PRODUCTS);

  const getProductsByVendor = (vendorId: string) => products.filter((p) => p.vendorId === vendorId);

  const toggleAvailability = (productId: string) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, disponible: !p.disponible } : p))
    );
  };

  const addProduct = (p: Omit<Product, 'id'>) => {
    setProducts((prev) => [{ ...p, id: 'p_' + Date.now() }, ...prev]);
  };

  const removeProduct = (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
  };

  const value = useMemo(
    () => ({ products, getProductsByVendor, toggleAvailability, addProduct, removeProduct }),
    [products]
  );

  return <ProductsContext.Provider value={value}>{children}</ProductsContext.Provider>;
}

export function useProducts() {
  const ctx = useContext(ProductsContext);
  if (!ctx) throw new Error('useProducts debe usarse dentro de ProductsProvider');
  return ctx;
}
