/**
 * Validación y normalización de lo que manda el frontend. Solo convierte formatos;
 * los números escalados salen SIEMPRE de lib/numeros.ts.
 */
import { ApiError } from "./errores";
import { aEntero, gpsAEntero } from "./numeros";
import { PARAMETROS, type Analisis } from "./descuentos";

export function normalizarId(crudo: unknown): string {
  const id = String(crudo ?? "").trim().toUpperCase();
  if (!/^[A-Z0-9][A-Z0-9-]{2,39}$/.test(id)) {
    throw new ApiError(400, "ID_INVALIDO", `ID de muestra inválido: "${String(crudo)}". Ejemplo: MUESTRA-0231`);
  }
  return id;
}

/** "0,40" → 40 · 40 → 40. Un número tiene que venir ya escalado ×100 (entero). */
export function valorEscalado(nombre: string, v: unknown): number {
  if (typeof v === "number") {
    if (!Number.isInteger(v) || v < 0) {
      throw new ApiError(
        400,
        "VALOR_INVALIDO",
        `"${nombre}": si mandás un número tiene que ser el entero ×100 (0,40 → 40). Si no, mandá el texto "0,40".`,
      );
    }
    return v;
  }
  if (typeof v === "string") {
    try {
      return aEntero(v);
    } catch (e) {
      throw new ApiError(400, "VALOR_INVALIDO", `"${nombre}": ${(e as Error).message}`);
    }
  }
  throw new ApiError(400, "VALOR_FALTANTE", `Falta "${nombre}"`);
}

export function parsearAnalisis(obj: unknown): Analisis {
  if (!obj || typeof obj !== "object") throw new ApiError(400, "VALOR_FALTANTE", 'Falta "analisis"');
  const o = obj as Record<string, unknown>;
  const r = {} as Analisis;
  for (const p of PARAMETROS) {
    const v = valorEscalado(p, o[p]);
    if (v > 65535) throw new ApiError(400, "VALOR_INVALIDO", `"${p}" está fuera de rango`);
    r[p] = v;
  }
  return r;
}

/** "4" / "4,00" → 400 bps · 400 → 400. */
export function parsearDescuento(v: unknown): number {
  const bps = valorEscalado("descuento_aplicado", v);
  if (bps > 10000) throw new ApiError(400, "VALOR_INVALIDO", "descuento_aplicado no puede superar el 100 %");
  return bps;
}

export function parsearPeso(v: unknown): number {
  const n = typeof v === "number" ? v : Number(String(v ?? "").replace(/[.\s]/g, ""));
  if (!Number.isSafeInteger(n) || n <= 0) {
    throw new ApiError(400, "VALOR_INVALIDO", `peso_carga_kg tiene que ser un entero positivo de kilos (ej. 30000)`);
  }
  return n;
}

export function parsearGps(v: unknown): { gps_lat: number | null; gps_lon: number | null; gps_precision_m: number | null } {
  const vacio = { gps_lat: null, gps_lon: null, gps_precision_m: null };
  if (v === null || v === undefined) return vacio;
  const o = v as Record<string, unknown>;
  const lat = Number(o.lat);
  const lon = Number(o.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new ApiError(400, "GPS_INVALIDO", "gps.lat y gps.lon tienen que ser grados decimales válidos");
  }
  const prec = o.precision_m === null || o.precision_m === undefined ? null : Math.round(Number(o.precision_m));
  return {
    gps_lat: gpsAEntero(lat),
    gps_lon: gpsAEntero(lon),
    gps_precision_m: prec !== null && Number.isFinite(prec) ? prec : null,
  };
}

/** Normaliza a ISO con milisegundos y Z. Ese string queda congelado en la base y entra al hash. */
export function parsearFecha(v: unknown): string {
  if (v === null || v === undefined || v === "") return new Date().toISOString();
  const d = new Date(String(v));
  if (Number.isNaN(d.getTime())) throw new ApiError(400, "FECHA_INVALIDA", `Fecha inválida: "${String(v)}"`);
  return d.toISOString();
}

export function esUuid(v: unknown): v is string {
  return typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}
