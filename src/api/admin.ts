import { api } from '../lib/api';
import { EstadoAprobacion, Vendor } from '../types';

export type SolicitudVendedor = Vendor & {
  ownerNombre: string | null;
  ownerCorreo: string | null;
  responsabilidadAceptada: boolean;
};

export async function listSolicitudes(estado: EstadoAprobacion = 'pendiente'): Promise<SolicitudVendedor[]> {
  const data = await api.get<{ vendors: SolicitudVendedor[] }>(`/admin/vendors?estado=${estado}`);
  return data.vendors;
}

export async function revisarSolicitud(id: string, estado: 'aprobado' | 'rechazado', motivo?: string): Promise<void> {
  await api.patch(`/admin/vendors/${id}/revision`, { estado, motivo });
}

export interface LiquidacionAdmin {
  id: string;
  vendorNombre: string;
  ownerCorreo: string | null;
  monto: number;
  clabe: string;
  titular: string | null;
  motivo: 'umbral' | 'semanal';
  estado: 'pendiente' | 'pagada' | 'fallida';
  referencia: string | null;
  pedidos: number;
  creadaEn: number;
  pagadaEn: number | null;
}

export async function listLiquidaciones(estado: 'pendiente' | 'pagada' | 'fallida' = 'pendiente'): Promise<LiquidacionAdmin[]> {
  const data = await api.get<{ liquidaciones: LiquidacionAdmin[] }>(`/admin/liquidaciones?estado=${estado}`);
  return data.liquidaciones;
}

export async function generarLiquidaciones(): Promise<number> {
  const data = await api.post<{ creadas: number }>('/admin/liquidaciones/generar');
  return data.creadas;
}

export async function marcarLiquidacion(id: string, estado: 'pagada' | 'fallida', referencia?: string): Promise<void> {
  await api.patch(`/admin/liquidaciones/${id}`, { estado, referencia });
}

export interface ReembolsoPendiente {
  orderId: string;
  total: number;
  mpPaymentId: string | null;
  vendorNombre: string;
  buyerNombre: string;
  buyerCorreo: string;
  creadoEn: number;
}

export async function listReembolsos(): Promise<ReembolsoPendiente[]> {
  const data = await api.get<{ reembolsos: ReembolsoPendiente[] }>('/admin/reembolsos');
  return data.reembolsos;
}

export async function marcarReembolsado(orderId: string): Promise<void> {
  await api.patch(`/admin/reembolsos/${orderId}`);
}
