import jwt from 'jsonwebtoken';

const JWT_SECRET_VALUE = process.env.JWT_SECRET;

if (!JWT_SECRET_VALUE) {
  throw new Error('Falta la variable de entorno JWT_SECRET.');
}

// A partir de aquí ya sabemos que está definida; esta constante evita repetir el chequeo.
const JWT_SECRET: string = JWT_SECRET_VALUE;

export interface TokenPayload {
  sub: string; // id del usuario
  correo: string;
}

export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: '30d' });
}

export function verifyToken(token: string): TokenPayload {
  const payload = jwt.verify(token, JWT_SECRET) as TokenPayload & { aud?: string };
  // Un token del panel de administración no sirve como sesión de usuario de la app.
  if (payload.aud === PANEL_AUD) throw new Error('Token de panel');
  return payload;
}

// ===== Sesión del panel web de administración (entra con ADMIN_PANEL_PASSWORD) =====
const PANEL_AUD = 'cgfood-panel';

export function signPanelToken(): string {
  return jwt.sign({ panel: true }, JWT_SECRET, { expiresIn: '12h', audience: PANEL_AUD, subject: 'panel' });
}

export function isPanelToken(token: string): boolean {
  try {
    jwt.verify(token, JWT_SECRET, { audience: PANEL_AUD });
    return true;
  } catch {
    return false;
  }
}
