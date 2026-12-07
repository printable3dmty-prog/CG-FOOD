import { Router, Request, Response, NextFunction } from 'express';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { signPanelToken } from '../lib/jwt';

// Panel web de administración: https://<backend>/panel
// Se entra con la contraseña guardada en la variable ADMIN_PANEL_PASSWORD (nunca en el repositorio).
const router = Router();

const DIR = path.join(__dirname, '..', 'panel');

// Encabezados de seguridad para las páginas del panel.
function seguridad(_req: Request, res: Response, next: NextFunction) {
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
  );
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  next();
}

function archivo(nombre: string, tipo: string) {
  return (_req: Request, res: Response) => {
    const ruta = path.join(DIR, nombre);
    if (!fs.existsSync(ruta)) return res.status(404).send('No encontrado');
    res.type(tipo).send(fs.readFileSync(ruta));
  };
}

router.get('/', seguridad, archivo('index.html', 'html'));
router.get('/panel.js', seguridad, archivo('panel.js', 'application/javascript'));
router.get('/panel.css', seguridad, archivo('panel.css', 'text/css'));

// ===== Inicio de sesión con bloqueo por intentos fallidos =====
const MAX_FALLOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;
const fallos = new Map<string, { n: number; hasta: number }>();

function igualSeguro(a: string, b: string): boolean {
  const ha = crypto.createHash('sha256').update(a).digest();
  const hb = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(ha, hb);
}

router.post('/login', express.json({ limit: '2kb' }), (req, res) => {
  const esperada = process.env.ADMIN_PANEL_PASSWORD;
  if (!esperada || esperada.length < 12) {
    return res.status(503).json({ error: 'El panel no está configurado. Agrega ADMIN_PANEL_PASSWORD (12+ caracteres) en Railway.' });
  }

  const ip = req.ip || 'desconocida';
  const ahora = Date.now();
  const registro = fallos.get(ip);
  if (registro && registro.hasta > ahora) {
    const min = Math.ceil((registro.hasta - ahora) / 60000);
    return res.status(429).json({ error: `Demasiados intentos. Espera ${min} min.` });
  }

  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  if (!password || !igualSeguro(password, esperada)) {
    const n = (registro && registro.hasta > 0 && registro.hasta <= ahora ? 0 : registro?.n ?? 0) + 1;
    fallos.set(ip, { n: n >= MAX_FALLOS ? 0 : n, hasta: n >= MAX_FALLOS ? ahora + BLOQUEO_MS : 0 });
    return res.status(401).json({ error: 'Contraseña incorrecta.' });
  }

  fallos.delete(ip);
  res.json({ token: signPanelToken() });
});

export default router;
