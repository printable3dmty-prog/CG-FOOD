import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import vendorRoutes from './routes/vendors';
import productRoutes from './routes/products';
import orderRoutes from './routes/orders';
import adminRoutes from './routes/admin';
import paymentRoutes from './routes/payments';
import notificationRoutes from './routes/notifications';
import appRoutes from './routes/appInfo';
import panelRoutes from './routes/panel';

export const app = express();
// Railway pone un proxy delante: req.ip debe ser la IP real (para el bloqueo de intentos del panel).
app.set('trust proxy', 1);

app.use(cors());
// Las fotos de productos llegan en base64: solo esa ruta acepta cuerpos grandes.
app.use('/products/:id/foto', express.json({ limit: '3mb' }));
app.use('/vendors/mine/banner', express.json({ limit: '3mb' }));
app.use(express.json());

app.get('/health', (_req, res) => res.json({ ok: true, service: 'cgfood-backend' }));

app.use('/auth', authRoutes);
app.use('/vendors', vendorRoutes);
app.use('/products', productRoutes);
app.use('/orders', orderRoutes);
app.use('/admin', adminRoutes);
app.use('/payments', paymentRoutes);
app.use('/notificaciones', notificationRoutes);
app.use('/app', appRoutes);
app.use('/panel', panelRoutes);

// Manejador de errores por si algo truena sin capturarse en una ruta.
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Error no manejado:', err);
  res.status(500).json({ error: 'Ocurrió un error inesperado en el servidor.' });
});
