import { api } from '../lib/api';
import { Product, RevisionImagen } from '../types';

interface ProductResponse {
  id: string;
  vendorId: string;
  nombre: string;
  descripcion: string;
  precio: number;
  categoria: string;
  disponible: boolean;
  emoji: string;
  fotoUrl?: string | null;
  fotoRevision?: RevisionImagen | null;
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
    fotoUrl: p.fotoUrl ?? null,
    fotoRevision: p.fotoRevision ?? null,
  };
}

export async function subirFoto(id: string, base64: string): Promise<Product> {
  const data = await api.put<{ product: ProductResponse }>(`/products/${id}/foto`, { base64, mime: 'image/jpeg' });
  return toProduct(data.product);
}

export async function quitarFoto(id: string): Promise<Product> {
  const data = await api.delete<{ product: ProductResponse }>(`/products/${id}/foto`);
  return toProduct(data.product);
}

export async function listProductsForVendor(vendorId: string): Promise<Product[]> {
  const data = await api.get<{ products: ProductResponse[] }>(`/products/vendor/${vendorId}`);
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

export async function updateProduct(id: string, patch: Partial<{ nombre: string; descripcion: string; precio: number; categoria: string; disponible: boolean; emoji: string }>): Promise<Product> {
  const data = await api.patch<{ product: ProductResponse }>(`/products/${id}`, patch);
  return toProduct(data.product);
}

export async function deleteProduct(id: string): Promise<void> {
  await api.delete(`/products/${id}`);
}
