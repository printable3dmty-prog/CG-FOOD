// Aviso de privacidad integral de CG-FOOD (Ley Federal de Protección de Datos Personales
// en Posesión de los Particulares, publicada en el DOF el 20 de marzo de 2025).
// IMPORTANTE: llena los datos marcados con [ ] y pide a un abogado que lo revise antes del lanzamiento.
// Si cambias el contenido, sube PRIVACY_VERSION.

import { TermsSection } from './terms';

export const PRIVACY_VERSION = '2026-12-06';

// Datos del responsable: complétalos antes de publicar la app.
export const RESPONSABLE = {
  nombre: '[Nombre completo de la persona física o razón social responsable de CG-FOOD]',
  domicilio: '[Calle, número, colonia, código postal, municipio y estado]',
  correo: '[correo de contacto para privacidad, p. ej. privacidad@tudominio.mx]',
};

export const PRIVACY_SECTIONS: TermsSection[] = [
  {
    titulo: '1. Responsable',
    texto: `${RESPONSABLE.nombre}, con domicilio en ${RESPONSABLE.domicilio} ("CG-FOOD"), es responsable del tratamiento de tus datos personales. Para cualquier asunto relacionado con este aviso puedes escribir a ${RESPONSABLE.correo}.`,
  },
  {
    titulo: '2. Datos que recabamos',
    texto:
      'De todos los usuarios: nombre, correo institucional, pedidos realizados (productos, montos, fecha, punto de entrega dentro del campus, método de pago y notas que escribas) y datos técnicos mínimos para que la app funcione (por ejemplo, el identificador de sesión).\n\nDe los vendedores, además: nombre y ubicación del negocio, productos que publican y, si los proporcionan, RFC, CLABE interbancaria y nombre del titular de la cuenta.\n\nNo recabamos datos personales sensibles. Los datos de tarjetas y cuentas con que pagas en línea los captura y trata directamente Mercado Pago; CG-FOOD no los recibe ni los guarda.',
  },
  {
    titulo: '3. Para qué usamos tus datos',
    texto:
      'Finalidades necesarias para darte el servicio:\n• Verificar que perteneces a la comunidad universitaria y crear y operar tu cuenta.\n• Recibir, coordinar y dar seguimiento a tus pedidos, y comunicar a comprador y vendedor lo indispensable para la entrega.\n• Procesar pagos en línea, transferir a los vendedores lo que les corresponde y gestionar devoluciones.\n• Revisar y aprobar solicitudes de vendedores.\n• Calcular y enterar las retenciones de IVA e ISR y presentar la información que la ley fiscal exige a las plataformas digitales.\n• Atender aclaraciones, prevenir fraudes y abusos, y cumplir obligaciones legales o requerimientos de autoridad.\n\nFinalidades secundarias (no necesarias): mostrar a los vendedores estadísticas de sus ventas que incluyen el nombre de sus compradores frecuentes, y enviarte avisos sobre novedades de la app. Si no quieres que usemos tus datos para estas finalidades, escribe a ' +
      `${RESPONSABLE.correo}. Tu negativa no afecta el servicio.`,
  },
  {
    titulo: '4. Con quién compartimos tus datos',
    texto:
      'Transferencias que no requieren tu consentimiento conforme a la ley:\n• Al vendedor al que le compras: tu nombre, tu pedido y el punto de entrega, para que pueda entregarlo.\n• A Mercado Pago (MercadoLibre S. de R.L. de C.V. y sus afiliadas), como procesador de los pagos en línea.\n• Al Servicio de Administración Tributaria (SAT) y a otras autoridades, cuando la ley lo exija o lo ordenen.\n\nTambién usamos proveedores que tratan datos solo por cuenta nuestra y bajo nuestras instrucciones (encargados): alojamiento del servidor y la base de datos (Railway) y envío de correos de verificación y avisos (Brevo). Algunos de ellos pueden almacenar la información fuera de México.\n\nNo vendemos tus datos personales.',
  },
  {
    titulo: '5. Tus derechos ARCO',
    texto:
      `Tienes derecho a Acceder a tus datos, Rectificarlos, Cancelarlos (pedir que se eliminen) u Oponerte a su uso, así como a revocar tu consentimiento o limitar su uso. Para hacerlo, envía tu solicitud a ${RESPONSABLE.correo} desde tu correo institucional, indicando tu nombre, el derecho que quieres ejercer, los datos involucrados y, en su caso, documentos que acrediten tu identidad o representación. Te responderemos en un plazo máximo de 20 días hábiles y, si procede, lo haremos efectivo dentro de los 15 días hábiles siguientes.\n\nAlgunos datos, como los de pedidos y pagos, debemos conservarlos el tiempo que exigen las leyes fiscales aunque canceles tu cuenta; durante ese plazo quedarán bloqueados y solo se usarán para cumplir esas obligaciones.`,
  },
  {
    titulo: '6. Seguridad y conservación',
    texto:
      'Protegemos tus datos con medidas administrativas, técnicas y físicas razonables: conexiones cifradas, acceso con código de un solo uso enviado a tu correo y acceso restringido a la información. Conservamos tus datos mientras tengas tu cuenta y, después, solo durante los plazos legales aplicables.',
  },
  {
    titulo: '7. Cambios a este aviso',
    texto:
      'Si modificamos este aviso de privacidad te lo informaremos dentro de la app y, cuando el cambio lo requiera, te pediremos aceptarlo de nuevo. Si consideras que tu derecho a la protección de datos ha sido vulnerado, puedes acudir ante la autoridad competente en la materia.',
  },
];
