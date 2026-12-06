// Cálculo de retenciones de IVA e ISR del régimen de plataformas digitales (México).
// IMPORTANTE: tasas a confirmar con un contador. Si cambian, solo se editan aquí.
//   - IVA: art. 18-J LIVA. Se retiene 50% del IVA (8%) con RFC, 100% (16%) sin RFC.
//   - ISR: 2.5% con RFC sobre enajenación de bienes/servicios (2026), 20% sin RFC.
// Se asume que el precio que ve el comprador YA incluye IVA (alimentos preparados: 16%).

export const TASAS = {
  iva: 0.16,
  retencionIva: { conRfc: 0.08, sinRfc: 0.16 },
  retencionIsr: { conRfc: 0.025, sinRfc: 0.2 },
};

// Métodos de pago en los que el dinero pasa por la plataforma y por lo tanto CG-FOOD retiene.
// Efectivo y transferencia directa van del comprador al vendedor: CG-FOOD no puede retener,
// así que esos impuestos se muestran como "a cargo del vendedor".
export const METODOS_CON_RETENCION: string[] = ['mercadopago'];

export const RFC_REGEX = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;

const r2 = (n: number) => Math.round(n * 100) / 100;

// Ventas cobradas directamente por el vendedor (efectivo/transferencia): nadie le retiene,
// así que debe el IVA completo que cobró (16%) y su ISR. El ISR se estima con la tasa del
// régimen de plataformas con RFC (2.5%); el monto real depende del régimen del vendedor.
export function calcularImpuestosDirectos(total: number) {
  const base = total / (1 + TASAS.iva);
  const iva = total - base;
  const isr = base * TASAS.retencionIsr.conRfc;
  return {
    total: r2(total),
    base: r2(base),
    ivaTrasladado: r2(iva),
    iva: r2(iva),
    isr: r2(isr),
    neto: r2(total - iva - isr),
    tasaIva: TASAS.iva,
    tasaIsr: TASAS.retencionIsr.conRfc,
  };
}

export function calcularImpuestos(total: number, conRfc: boolean) {
  const base = total / (1 + TASAS.iva);
  const tasaIva = conRfc ? TASAS.retencionIva.conRfc : TASAS.retencionIva.sinRfc;
  const tasaIsr = conRfc ? TASAS.retencionIsr.conRfc : TASAS.retencionIsr.sinRfc;
  const iva = base * tasaIva;
  const isr = base * tasaIsr;
  return {
    total: r2(total),
    base: r2(base),
    ivaTrasladado: r2(total - base),
    iva: r2(iva),
    isr: r2(isr),
    neto: r2(total - iva - isr),
    tasaIva,
    tasaIsr,
  };
}
