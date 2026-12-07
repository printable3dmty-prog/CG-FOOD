import { Request, Response, NextFunction } from 'express';
import { isPanelToken, verifyToken } from '../lib/jwt';

export interface AuthedRequest extends Request {
  userId?: string;
  userCorreo?: string;
}

// Correos con permiso de administrador (revisar solicitudes de vendedores), separados por coma.
export function isAdminEmail(correo?: string | null): boolean {
  if (!correo) return false;
  const admins = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((c) => c.trim().toLowerCase())
    .filter(Boolean);
  return admins.includes(correo.toLowerCase());
}

// Si viene un token válido identifica al usuario, pero no exige sesión (rutas públicas).
export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const payload = verifyToken(header.slice('Bearer '.length));
      req.userId = payload.sub;
      req.userCorreo = payload.correo;
    } catch {
      // Token inválido en ruta pública: se trata como visitante.
    }
  }
  next();
}

export function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!isAdminEmail(req.userCorreo)) {
    return res.status(403).json({ error: 'Solo administradores.' });
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Falta el token de autenticación.' });
  }

  const token = header.slice('Bearer '.length);
  try {
    const payload = verifyToken(token);
    req.userId = payload.sub;
    req.userCorreo = payload.correo;
    next();
  } catch {
    return res.status(401).json({ error: 'Token inválido o expirado. Inicia sesión de nuevo.' });
  }
}

// Rutas de administración: entra el panel web (con su contraseña) o un usuario de la app
// cuyo correo esté en ADMIN_EMAILS.
export function requireAdminOPanel(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ') && isPanelToken(header.slice('Bearer '.length))) return next();
  requireAuth(req, res, () => requireAdmin(req, res, next));
}
