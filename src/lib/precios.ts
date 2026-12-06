// Calculadora de precios para vendedores: "pones lo que quieres ganar y se suma".
// Las tasas vienen del backend (GET /vendors/tarifas) para que coincidan con lo que se descuenta
// en cada liquidación; si no hay conexión se usan estos valores por defecto.
// Se asume, igual que en el backend, que el precio al público ya incluye IVA (16%).

import { api } from './api';

export interface Tarifas {
  comision: number;
  iva: number;
  retencionIva: { conRfc: number; sinRfc: number };
  retencionIsr: { conRfc: number; sinRfc: number };
  isrDirecto: number;
}

export const TARIFAS_DEFAULT: Tarifas = {
  comision: 0.05,
  iva: 0.16,
  retencionIva: { conRfc: 0.08, sinRfc: 0.16 },
  retencionIsr: { conRfc: 0.025, sinRfc: 0.2 },
  isrDirecto: 0.025,
};

export async function getTarifas(): Promise<Tarifas> {
  try {
    const data = await api.get<{ tarifas: Tarifas }>('/vendors/tarifas', { auth: false });
    return data.tarifas;
  } catch {
    return TARIFAS_DEFAULT;
  }
}

const r2 = (n: number) => Math.round(n * 100) / 100;

export interface DesglosePrecio {
  precio: number;
  // Pago en línea (Mercado Pago): CG-FOOD cobra, descuenta y te deposita.
  enLinea: {
    comision: number;
    ivaRetenido: number;
    isrRetenido: number;
    deposito: number; // lo que llega a tu CLABE
    ivaPorDeclarar: number; // IVA que aún declaras tú (con RFC solo se retiene la mitad)
    ganancia: number; // lo que te queda ya sin impuestos
  };
  // Efectivo o transferencia directa: cobras tú el total y declaras tus impuestos.
  directo: {
    iva: number;
    isrEstimado: number;
    ganancia: number;
  };
  tasaRetIva: number;
  tasaRetIsr: number;
}

export function desglosar(precio: number, t: Tarifas, conRfc: boolean): DesglosePrecio {
  const retIva = conRfc ? t.retencionIva.conRfc : t.retencionIva.sinRfc;
  const retIsr = conRfc ? t.retencionIsr.conRfc : t.retencionIsr.sinRfc;
  const base = precio / (1 + t.iva);
  const ivaTotal = precio - base;

  const comision = precio * t.comision;
  const ivaRetenido = base * retIva;
  const isrRetenido = base * retIsr;
  const deposito = precio - comision - ivaRetenido - isrRetenido;
  const ivaPorDeclarar = Math.max(0, ivaTotal - ivaRetenido);

  const isrDirecto = base * t.isrDirecto;

  return {
    precio: r2(precio),
    enLinea: {
      comision: r2(comision),
      ivaRetenido: r2(ivaRetenido),
      isrRetenido: r2(isrRetenido),
      deposito: r2(deposito),
      ivaPorDeclarar: r2(ivaPorDeclarar),
      ganancia: r2(deposito - ivaPorDeclarar),
    },
    directo: {
      iva: r2(ivaTotal),
      isrEstimado: r2(isrDirecto),
      ganancia: r2(precio - ivaTotal - isrDirecto),
    },
    tasaRetIva: retIva,
    tasaRetIsr: retIsr,
  };
}

// Precio al público (redondeado hacia arriba al peso) para que, pagado en línea,
// al vendedor le quede al menos `ganancia` ya descontados comisión e impuestos.
//   ganancia = P − comisión·P − (IVA + ISR retenido)·P/(1+IVA)
export function precioParaGanar(ganancia: number, t: Tarifas, conRfc: boolean): number {
  const retIsr = conRfc ? t.retencionIsr.conRfc : t.retencionIsr.sinRfc;
  const factor = 1 - t.comision - (t.iva + retIsr) / (1 + t.iva);
  return Math.ceil(ganancia / factor - 1e-9);
}
