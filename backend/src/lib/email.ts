// Envío de correos transaccionales usando la API de Brevo (antes Sendinblue).
// Docs: https://developers.brevo.com/reference/sendtransacemail

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';

export async function sendVerificationCodeEmail(correo: string, nombre: string, code: string): Promise<void> {
  await sendEmail(
    correo,
    nombre,
    `Tu código para entrar a CG-FOOD: ${code}`,
    `
        <div style="font-family: Arial, sans-serif; max-width: 420px; margin: 0 auto; padding: 24px;">
          <h2 style="color:#FF5A36;">CG-FOOD</h2>
          <p>Hola ${escapeHtml(nombre)},</p>
          <p>Tu código de verificación es:</p>
          <p style="font-size: 32px; font-weight: bold; letter-spacing: 4px; color:#1A1B25;">${code}</p>
          <p>Este código expira en 10 minutos. Si tú no pediste este código, puedes ignorar este correo.</p>
        </div>
      `,
    `Código de verificación para ${correo}: ${code}`
  );
}

export async function sendVendorReviewEmail(correo: string, nombre: string, negocio: string, aprobado: boolean, motivo?: string | null): Promise<void> {
  const cuerpo = aprobado
    ? `<p>¡Listo! Tu negocio <b>${escapeHtml(negocio)}</b> fue aprobado y ya aparece en CG-FOOD.</p>`
    : `<p>Revisamos la solicitud de <b>${escapeHtml(negocio)}</b> y por ahora no fue aprobada.</p>` +
      (motivo ? `<p>Motivo: ${escapeHtml(motivo)}</p>` : '') +
      `<p>Puedes corregir la información y enviarla de nuevo desde la app.</p>`;
  await sendEmail(
    correo,
    nombre,
    aprobado ? 'Tu negocio fue aprobado en CG-FOOD' : 'Sobre tu solicitud de vendedor en CG-FOOD',
    `<div style="font-family: Arial, sans-serif; max-width: 420px; margin: 0 auto; padding: 24px;">
       <h2 style="color:#FF5A36;">CG-FOOD</h2><p>Hola ${escapeHtml(nombre)},</p>${cuerpo}
     </div>`,
    `Revisión de vendedor para ${correo}: ${aprobado ? 'aprobado' : 'rechazado'}`
  );
}

export async function sendLiquidacionPagadaEmail(correo: string, nombre: string, monto: number, clabeFinal: string, referencia: string): Promise<void> {
  const montoTxt = `$${monto.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  await sendEmail(
    correo,
    nombre,
    `CG-FOOD te transfirió ${montoTxt}`,
    `<div style="font-family: Arial, sans-serif; max-width: 420px; margin: 0 auto; padding: 24px;">
       <h2 style="color:#FF5A36;">CG-FOOD</h2><p>Hola ${escapeHtml(nombre)},</p>
       <p>Te transferimos <b>${montoTxt}</b> por tus ventas en línea a tu cuenta con CLABE terminación ${escapeHtml(clabeFinal)}.</p>
       <p>Referencia: ${escapeHtml(referencia)}</p>
       <p>El detalle de comisiones y retenciones está en tu panel de vendedor.</p>
     </div>`,
    `Liquidación pagada a ${correo}: ${montoTxt}`
  );
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

async function sendEmail(correo: string, nombre: string, subject: string, htmlContent: string, devLog: string): Promise<void> {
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
    console.warn(`[email] Faltan ${faltantes.join(', ')}. ${devLog}`);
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
      subject,
      htmlContent,
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Brevo respondió con error ${response.status}: ${text}`);
  }
}
