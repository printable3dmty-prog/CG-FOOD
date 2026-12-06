// Envío de correos transaccionales usando la API de Brevo (antes Sendinblue).
// Docs: https://developers.brevo.com/reference/sendtransacemail

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

export async function sendVerificationCodeEmail(correo: string, nombre: string, code: string): Promise<void> {
  const apiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL;
  const senderName = process.env.BREVO_SENDER_NAME || 'CG-FOOD';

  const faltantes = [!apiKey && 'BREVO_API_KEY', !senderEmail && 'BREVO_SENDER_EMAIL'].filter(Boolean);
  if (faltantes.length > 0) {
    // En producción (Railway) no se permite seguir sin correo: el código se imprimiría en los logs
    // y el usuario nunca lo recibiría. Se avisa qué variable falta (sin mostrar valores).
    const enProduccion = process.env.NODE_ENV === 'production' || !!process.env.RAILWAY_ENVIRONMENT_NAME;
    if (enProduccion) {
      throw new Error(`Faltan variables de entorno para enviar correos: ${faltantes.join(', ')}`);
    }
    // En desarrollo local: se imprime el código en la consola para poder seguir probando.
    console.warn(`[email] Faltan ${faltantes.join(', ')}. Código de verificación para ${correo}: ${code}`);
    return;
  }

  const response = await fetch(BREVO_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender: { email: senderEmail, name: senderName },
      to: [{ email: correo, name: nombre }],
      subject: `Tu código para entrar a CG-FOOD: ${code}`,
      htmlContent: `
        <div style="font-family: Arial, sans-serif; max-width: 420px; margin: 0 auto; padding: 24px;">
          <h2 style="color:#FF5A36;">CG-FOOD</h2>
          <p>Hola ${nombre},</p>
          <p>Tu código de verificación es:</p>
          <p style="font-size: 32px; font-weight: bold; letter-spacing: 4px; color:#1A1B25;">${code}</p>
          <p>Este código expira en 10 minutos. Si tú no pediste este código, puedes ignorar este correo.</p>
        </div>
      `,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Brevo respondió con error ${response.status}: ${text}`);
  }
}
