/**
 * Copia en TypeScript del cálculo de TestigoRegistry (SPEC-TECNICO.md §4.3 y §4.4).
 * SOLO para la vista previa en vivo mientras el operario tipea: el número oficial es siempre el del contrato.
 * Se puede usar en el cliente (no importa nada del servidor).
 */

export const TABLA_VERSION = "TRIGO-SIMPL-v1";
export const TABLA_OFICIAL = false; // "Tabla ilustrativa — a validar con la norma oficial"

/** Orden fijo: también es el orden de bits de `fueraTolerancia`. */
export const PARAMETROS = [
  "humedad",
  "granos_picados",
  "granos_danados",
  "materias_extranas",
  "peso_hectolitrico",
] as const;

export type NombreParametro = (typeof PARAMETROS)[number];
/** Valores en enteros escalados ×100 (0,40 % → 40). */
export type Analisis = Record<NombreParametro, number>;

export interface Regla {
  base: number;
  paso: number;
  descuentoPorPaso: number; // bps
  tolerancia: number;
  menorEsPeor: boolean;
}

export const ETIQUETAS: Record<NombreParametro, string> = {
  humedad: "Humedad (%)",
  granos_picados: "Granos picados (%)",
  granos_danados: "Granos dañados (%)",
  materias_extranas: "Materias extrañas (%)",
  peso_hectolitrico: "Peso hectolítrico (kg/hl)",
};

export const TABLA: Record<NombreParametro, Regla> = {
  humedad: { base: 1400, paso: 10, descuentoPorPaso: 15, tolerancia: 20, menorEsPeor: false },
  granos_picados: { base: 50, paso: 10, descuentoPorPaso: 50, tolerancia: 10, menorEsPeor: false },
  granos_danados: { base: 100, paso: 10, descuentoPorPaso: 10, tolerancia: 20, menorEsPeor: false },
  materias_extranas: { base: 75, paso: 10, descuentoPorPaso: 10, tolerancia: 10, menorEsPeor: false },
  peso_hectolitrico: { base: 7800, paso: 50, descuentoPorPaso: 25, tolerancia: 50, menorEsPeor: true },
};

export function descuentoParametro(nombre: NombreParametro, valor: number): number {
  const r = TABLA[nombre];
  const exceso = r.menorEsPeor ? Math.max(0, r.base - valor) : Math.max(0, valor - r.base);
  const pasos = Math.ceil(exceso / r.paso);
  return pasos * r.descuentoPorPaso;
}

/** Descuento total en bps (400 = 4 %) y el desglose por parámetro. */
export function calcularDescuento(a: Analisis): { total: number; porParametro: Record<NombreParametro, number> } {
  const porParametro = {} as Record<NombreParametro, number>;
  let total = 0;
  for (const p of PARAMETROS) {
    porParametro[p] = descuentoParametro(p, a[p]);
    total += porParametro[p];
  }
  return { total, porParametro };
}

/** Misma forma que `getComparacion` del contrato. */
export interface Comparacion {
  descuentoSegunVendedor: number;
  descuentoSegunComprador: number;
  descuentoAplicado: number;
  fueraTolerancia: number; // bitmask, bit i = PARAMETROS[i]
  descuentoExcesivo: boolean;
  descuentoNoSustentado: boolean;
  conflicto: boolean;
}

export function comparar(vendedor: Analisis, comprador: Analisis, descuentoAplicado: number): Comparacion {
  const segunVendedor = calcularDescuento(vendedor).total;
  const segunComprador = calcularDescuento(comprador).total;
  let fuera = 0;
  PARAMETROS.forEach((p, i) => {
    if (Math.abs(vendedor[p] - comprador[p]) > TABLA[p].tolerancia) fuera |= 1 << i;
  });
  const excesivo = descuentoAplicado > segunComprador;
  const noSustentado = descuentoAplicado > segunVendedor;
  return {
    descuentoSegunVendedor: segunVendedor,
    descuentoSegunComprador: segunComprador,
    descuentoAplicado,
    fueraTolerancia: fuera,
    descuentoExcesivo: excesivo,
    descuentoNoSustentado: noSustentado,
    conflicto: excesivo || noSustentado || fuera !== 0,
  };
}

/** Bitmask → nombres de parámetros (0b00010 → ["granos_picados"]). */
export function parametrosFueraTolerancia(bitmask: number): NombreParametro[] {
  return PARAMETROS.filter((_, i) => (bitmask & (1 << i)) !== 0);
}

/** 400 → "4,00 %" */
export function bpsATexto(bps: number): string {
  return `${Math.floor(bps / 100)},${String(bps % 100).padStart(2, "0")} %`;
}
