import { Router } from 'express';

const router = Router();

// La app consulta esto al abrir. Si su versión nativa (APK) es menor que APP_VERSION_MINIMA,
// muestra un aviso para descargar el APK nuevo desde APP_APK_URL.
// Se usa cuando un cambio necesita APK nuevo (librerías nativas) y por lo tanto no llega por update.
router.get('/version', (_req, res) => {
  res.json({
    versionMinima: process.env.APP_VERSION_MINIMA || null,
    apkUrl: process.env.APP_APK_URL || null,
  });
});

export default router;
