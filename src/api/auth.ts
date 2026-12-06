import { api } from '../lib/api';
import { User } from '../types';
import { TERMS_VERSION } from '../legal/terms';

interface UserResponse {
  id: string;
  nombre: string;
  correo: string;
  rol: 'comprador' | 'vendedor';
  avatarColor: string;
  esAdmin?: boolean;
}

function toUser(u: UserResponse): User {
  return { id: u.id, nombre: u.nombre, correo: u.correo, rol: u.rol, avatarColor: u.avatarColor, esAdmin: !!u.esAdmin };
}

export async function requestCode(nombre: string, correo: string): Promise<void> {
  await api.post<{ ok: true }>('/auth/request-code', { nombre, correo }, { auth: false });
}

export async function verifyCode(correo: string, code: string): Promise<{ token: string; user: User }> {
  const data = await api.post<{ token: string; user: UserResponse }>('/auth/verify-code', { correo, code, terminosVersion: TERMS_VERSION }, { auth: false });
  return { token: data.token, user: toUser(data.user) };
}

export async function fetchMe(): Promise<User> {
  const data = await api.get<{ user: UserResponse }>('/auth/me');
  return toUser(data.user);
}

export async function updateRole(rol: 'comprador' | 'vendedor'): Promise<User> {
  const data = await api.patch<{ user: UserResponse }>('/auth/me/role', { rol });
  return toUser(data.user);
}
