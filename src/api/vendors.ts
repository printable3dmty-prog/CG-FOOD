import { api } from '../lib/api';
import { Resena, Vendor, VendorStats } from '../types';

type VendorResponse = Vendor & { ownerUserId: string | null };

function toVendor(v: VendorResponse): Vendor {
  const { ownerUserId, ...vendor } = v;
  return vendor;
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
  rfc?: string;
}

export async function createVendor(input: CreateVendorInput): Promise<Vendor> {
  const data = await api.post<{ vendor: VendorResponse }>('/vendors', input);
  return toVendor(data.vendor);
}

export type VendorPatch = Partial<{ nombre: string; categoria: string; ubicacion: string; abierto: boolean; rfc: string; clabe: string; titularCuenta: string; coordenadas: { lat: number; lng: number } | null; llegadaEn: number | null; aceptaRecoger: boolean; aceptaDomicilio: boolean }>;

export async function updateVendor(id: string, patch: VendorPatch): Promise<Vendor> {
  const data = await api.patch<{ vendor: VendorResponse }>(`/vendors/${id}`, patch);
  return toVendor(data.vendor);
}

export async function getMyStats(): Promise<VendorStats> {
  const data = await api.get<{ stats: VendorStats }>('/vendors/mine/stats');
  return data.stats;
}

export async function reenviarSolicitud(): Promise<Vendor> {
  const data = await api.post<{ vendor: VendorResponse }>('/vendors/mine/reenviar');
  return toVendor(data.vendor);
}

export async function listResenas(vendorId: string): Promise<Resena[]> {
  const data = await api.get<{ resenas: Resena[] }>(`/vendors/${vendorId}/resenas`, { auth: false });
  return data.resenas;
}

// El banner nuevo queda en revisión del equipo (24 a 48 h) antes de publicarse.
export async function subirBanner(base64: string): Promise<Vendor> {
  const data = await api.put<{ vendor: VendorResponse }>('/vendors/mine/banner', { base64 });
  return toVendor(data.vendor);
}

export async function quitarBanner(): Promise<Vendor> {
  const data = await api.delete<{ vendor: VendorResponse }>('/vendors/mine/banner');
  return toVendor(data.vendor);
}
