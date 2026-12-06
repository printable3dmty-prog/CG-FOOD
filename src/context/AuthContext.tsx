import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { User, UserRole } from '../types';
import { setAuthToken } from '../lib/api';
import { loadToken, saveToken, clearToken } from '../lib/storage';
import * as authApi from '../api/auth';
import { quitarNotificaciones } from '../lib/notificaciones';

// Debe coincidir con UNIVERSITY_EMAIL_DOMAIN configurado en el backend (Railway).
// Es solo para mostrar la pista en el login — la validación real siempre la hace el servidor.
export const UNIVERSITY_EMAIL_DOMAIN = '@estudiantes.uni.edu.mx';

interface AuthContextValue {
  user: User | null;
  bootstrapping: boolean;
  isLoading: boolean;
  error: string | null;
  requestCode: (nombre: string, correo: string) => Promise<boolean>;
  verifyCode: (correo: string, code: string) => Promise<boolean>;
  logout: () => Promise<void>;
  switchRole: (rol: UserRole) => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [bootstrapping, setBootstrapping] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Al abrir la app, si ya había una sesión guardada, entra directo sin pedir el código de nuevo.
  useEffect(() => {
    (async () => {
      try {
        const token = await loadToken();
        if (token) {
          setAuthToken(token);
          const me = await authApi.fetchMe();
          setUser(me);
        }
      } catch {
        // El token ya no sirve (expiró o el usuario fue borrado); que vuelva a iniciar sesión.
        await clearToken();
        setAuthToken(null);
      } finally {
        setBootstrapping(false);
      }
    })();
  }, []);

  const requestCode = async (nombre: string, correo: string) => {
    setError(null);
    if (!nombre.trim()) {
      setError('Escribe tu nombre completo.');
      return false;
    }
    setIsLoading(true);
    try {
      await authApi.requestCode(nombre.trim(), correo.trim().toLowerCase());
      return true;
    } catch (err: any) {
      setError(err?.message ?? 'No se pudo enviar el código. Intenta de nuevo.');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const verifyCode = async (correo: string, code: string) => {
    setError(null);
    setIsLoading(true);
    try {
      const { token, user: loggedUser } = await authApi.verifyCode(correo.trim().toLowerCase(), code.trim());
      await saveToken(token);
      setAuthToken(token);
      setUser(loggedUser);
      return true;
    } catch (err: any) {
      setError(err?.message ?? 'Código inválido.');
      return false;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    await quitarNotificaciones(); // antes de borrar el token de sesión
    await clearToken();
    setAuthToken(null);
    setUser(null);
  };

  const switchRole = async (rol: UserRole) => {
    const updated = await authApi.updateRole(rol);
    setUser(updated);
  };

  const refreshUser = async () => {
    const me = await authApi.fetchMe();
    setUser(me);
  };

  const value = useMemo(
    () => ({ user, bootstrapping, isLoading, error, requestCode, verifyCode, logout, switchRole, refreshUser }),
    [user, bootstrapping, isLoading, error]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider');
  return ctx;
}
