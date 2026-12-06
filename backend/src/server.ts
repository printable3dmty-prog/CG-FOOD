import 'dotenv/config';
import { app } from './app';

const PORT = process.env.PORT ? Number(process.env.PORT) : 3000;

app.listen(PORT, () => {
  console.log(`CG-FOOD backend escuchando en el puerto ${PORT}`);
  // Diagnóstico al arrancar: indica qué variables de correo ve el servidor (nunca muestra sus valores).
  const estado = (name: string) => `${name}=${process.env[name] ? 'configurada' : 'FALTA'}`;
  console.log(`[config] ${['BREVO_API_KEY', 'BREVO_SENDER_EMAIL', 'UNIVERSITY_EMAIL_DOMAIN', 'ADMIN_EMAILS'].map(estado).join(' | ')}`);
});
