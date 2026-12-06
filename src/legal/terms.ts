// Términos y condiciones de uso de CG-FOOD.
// Si cambias el contenido, sube TERMS_VERSION: el backend guarda qué versión aceptó cada usuario.
// IMPORTANTE: este texto es una base; debe revisarlo un abogado antes del lanzamiento.

export const TERMS_VERSION = '2026-12-06.2';

export interface TermsSection {
  titulo: string;
  texto: string;
}

export const TERMS_SECTIONS: TermsSection[] = [
  {
    titulo: '1. Qué es CG-FOOD',
    texto:
      'CG-FOOD es una plataforma digital de intermediación que conecta a compradores y vendedores de alimentos dentro de la comunidad universitaria. CG-FOOD no prepara, cocina, almacena, transporta, vende ni inspecciona los alimentos que se publican en la app. Cada producto es ofrecido y vendido directamente por el vendedor (estudiante, persona o establecimiento) que lo publica.',
  },
  {
    titulo: '2. Uso de la app',
    texto:
      'Para usar CG-FOOD necesitas un correo institucional válido y proporcionar datos verídicos. Eres responsable de lo que hagas con tu cuenta. Podemos suspender o cancelar cuentas que incumplan estos términos, publiquen información falsa o pongan en riesgo a otros usuarios.',
  },
  {
    titulo: '3. Higiene y salubridad de los alimentos',
    texto:
      'CG-FOOD NO verifica, inspecciona, certifica ni garantiza la higiene, salubridad, calidad, frescura, ingredientes, alérgenos, caducidad ni el cumplimiento de normas sanitarias de los alimentos publicados. Esa responsabilidad corresponde única y exclusivamente al vendedor que los ofrece.\n\nCualquier afectación a la salud o daño derivado del consumo de un alimento adquirido a través de la app (incluyendo enfermedades, intoxicaciones o reacciones alérgicas) es responsabilidad directa del establecimiento o persona que lo preparó y vendió, y cualquier reclamación deberá dirigirse a ellos. En la medida máxima permitida por la ley, CG-FOOD no será responsable de dichos daños.\n\nSi tienes alergias o restricciones alimentarias, consulta directamente al vendedor antes de comprar. Cuando una autoridad competente lo solicite conforme a la ley, CG-FOOD proporcionará la información del vendedor involucrado.',
  },
  {
    titulo: '4. Obligaciones de los vendedores',
    texto:
      'Al publicar alimentos en CG-FOOD, el vendedor declara y se obliga a:\n• Preparar, manejar y conservar los alimentos con prácticas de higiene adecuadas y cumplir la normativa sanitaria aplicable.\n• Describir con veracidad sus productos, incluyendo ingredientes relevantes y posibles alérgenos.\n• Contar con los permisos que su actividad requiera.\n• Responder frente a los compradores y frente a terceros por cualquier daño causado por sus productos, y sacar en paz y a salvo a CG-FOOD de cualquier reclamación relacionada con ellos.\n• Cumplir con sus propias obligaciones fiscales. CG-FOOD realizará únicamente las retenciones y los reportes que la legislación fiscal le exija como plataforma digital.',
  },
  {
    titulo: '5. Pagos',
    texto:
      'Los pagos en línea dentro de la app se procesan a través de Mercado Pago. CG-FOOD no almacena los datos de tus tarjetas; esa información la maneja directamente Mercado Pago, conforme a sus propios términos y aviso de privacidad. El vendedor recibe el pedido hasta que Mercado Pago confirma el pago. Cuando comprador y vendedor acuerden pagar en efectivo o por transferencia directa, el pago se realiza directamente entre ellos, fuera de la plataforma, y CG-FOOD no interviene en él.\n\nPara los vendedores: CG-FOOD cobra por cuenta del vendedor los pedidos pagados en línea. De cada pedido entregado se descuenta una comisión de CG-FOOD del 5% sobre el total, así como el IVA y el ISR que la ley obliga a retener a las plataformas digitales. El saldo restante se transfiere a la CLABE que el vendedor registre en su panel, en cuanto acumule $300 MXN o, si no los alcanza, cada lunes por lo entregado la semana anterior. Las transferencias pueden tardar hasta 2 días hábiles en reflejarse. Si la CLABE es incorrecta o la transferencia es rechazada, el saldo se conserva para la siguiente. Los pedidos en efectivo o transferencia directa no generan comisión.',
  },
  {
    titulo: '6. Cancelaciones y reembolsos',
    texto:
      'Las cancelaciones, devoluciones y reembolsos se acuerdan entre comprador y vendedor. Si un pedido pagado en línea se cancela antes de entregarse, CG-FOOD devuelve el pago al comprador a través de Mercado Pago. Para pagos hechos con Mercado Pago, también aplican sus políticas de devolución y disputas. CG-FOOD puede ayudar a comunicar a las partes, pero no está obligado a realizar reembolsos por productos de terceros.',
  },
  {
    titulo: '7. Datos personales',
    texto:
      'Usamos tu nombre y correo institucional para verificar que perteneces a la comunidad universitaria, operar tu cuenta y coordinar tus pedidos. El nombre del comprador se comparte con el vendedor para entregar el pedido. El tratamiento de tus datos se rige por el aviso de privacidad de CG-FOOD, que forma parte de estos términos y puedes consultar en la app.',
  },
  {
    titulo: '8. Limitación de responsabilidad',
    texto:
      'CG-FOOD se ofrece "tal cual". No garantizamos que la app esté siempre disponible o libre de errores. CG-FOOD no es parte de la compraventa entre usuarios y no responde por el cumplimiento, la calidad ni las consecuencias de los productos y servicios ofrecidos por los vendedores, salvo en lo que la ley disponga expresamente.',
  },
  {
    titulo: '9. Cambios a estos términos',
    texto:
      'Podemos actualizar estos términos. Si el cambio es importante, te pediremos aceptarlos de nuevo dentro de la app. Estos términos se rigen por las leyes de los Estados Unidos Mexicanos.',
  },
];
