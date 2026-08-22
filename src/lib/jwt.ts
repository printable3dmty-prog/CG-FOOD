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
  return jwt.verify(token, JWT_SECRET) as TokenPayload;
}
