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
