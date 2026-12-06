import { api } from '../lib/api';
import { Vendor } from '../types';

interface VendorResponse {
  id: string;
  ownerUserId: string | null;
  nombre: string;
  tipo: 'estudiante' | 'negocio';
  categoria: string;
  calificacion: number;
  tiempoEntregaMin: number;
  tiempoEntregaMax: number;
  ubicacion: string;
  emoji: string;
  colorFondo: string;
  abierto: boolean;
}

function toVendor(v: VendorResponse): Vendor {
  return {
    id: v.id,
    nombre: v.nombre,
    tipo: v.tipo,
    categoria: v.categoria,
    calificacion: v.calificacion,
    tiempoEntregaMin: v.tiempoEntregaMin,
    tiempoEntregaMax: v.tiempoEntregaMax,
    ubicacion: v.ubicacion,
    emoji: v.emoji,
    colorFondo: v.colorFondo,
    abierto: v.abierto,
  };
}

export async function listVendors(): Promise<Vendor[]> {
  const data = await api.get<{ vendors: VendorResponse[] }>('/vendors', { auth: false });
  return data.vendors.map(toVendor);
}

export async function getVendor(id: string): Promise<Vendor> {
  const data = await api.get<{ vendor: VendorResponse }>(`/vendors/${id}`, { auth: false });
  return toVendor(data.vendor);
}

export async function getMyVendor(): Promise<Vendor | null> {
  try {
    const data = await api.get<{ vendor: VendorResponse }>('/vendors/mine');
    return toVendor(data.vendor);
  } catch (err: any) {
    if (err?.status === 404) return null;
    throw err;
  }
}

export interface CreateVendorInput {
  nombre: string;
  categoria: string;
  ubicacion: string;
  emoji?: string;
  colorFondo?: string;
  aceptaResponsabilidad: boolean;
}

export async function createVendor(input: CreateVendorInput): Promise<Vendor> {
  const data = await api.post<{ vendor: VendorResponse }>('/vendors', input);
  return toVendor(data.vendor);
}

export async function updateVendor(id: string, patch: Partial<{ nombre: string; categoria: string; ubicacion: string; abierto: boolean }>): Promise<Vendor> {
  const data = await api.patch<{ vendor: VendorResponse }>(`/vendors/${id}`, patch);
  return toVendor(data.vendor);
}
