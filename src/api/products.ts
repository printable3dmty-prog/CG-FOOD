import { api } from '../lib/api';
import { Product } from '../types';

interface ProductResponse {
  id: string;
  vendorId: string;
  nombre: string;
  descripcion: string;
  precio: number;
  categoria: string;
  disponible: boolean;
  emoji: string;
}

function toProduct(p: ProductResponse): Product {
  return {
    id: p.id,
    vendorId: p.vendorId,
    nombre: p.nombre,
    descripcion: p.descripcion,
    precio: p.precio,
    categoria: p.categoria,
    disponible: p.disponible,
    emoji: p.emoji,
  };
}

export async function listProductsForVendor(vendorId: string): Promise<Product[]> {
  const data = await api.get<{ products: ProductResponse[] }>(`/products/vendor/${vendorId}`, { auth: false });
  return data.products.map(toProduct);
}

export interface CreateProductInput {
  vendorId: string;
  nombre: string;
  descripcion?: string;
  precio: number;
  categoria: string;
  emoji?: string;
}

export async function createProduct(input: CreateProductInput): Promise<Product> {
  const data = await api.post<{ product: ProductResponse }>('/products', input);
  return toProduct(data.product);
}

export async function updateProduct(id: string, patch: Partial<{ nombre: string; descripcion: string; precio: number; categoria: string; disponible: boolean }>): Promise<Product> {
  const data = await api.patch<{ product: ProductResponse }>(`/products/${id}`, patch);
  return toProduct(data.product);
}

export async function deleteProduct(id: string): Promise<void> {
  await api.delete(`/products/${id}`);
}
