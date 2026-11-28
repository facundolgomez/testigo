/**
 * Hash canónico de Testigo. FORMATO CONGELADO — ver SPEC-TECNICO.md §5.
 *
 * hash = "0x" + sha256( JCS(payload) )   (JCS = RFC 8785, librería `canonicalize`)
 *
 * La misma función arma el payload al SELLAR y al VERIFICAR, siempre a partir de la
 * fila de la base. Si cambiás algo acá, todas las muestras ya selladas pasan a "Alterado".
 * Solo para uso en el servidor (usa node:crypto).
 */
import { createHash } from "node:crypto";
import canonicalize from "canonicalize";

export const VERSION_PAYLOAD = 1;

/** Columnas de `muestras` que entran al hash. La fila puede traer más columnas: se ignoran. */
export interface FilaMuestra {
  id: string;
  producto: string;
  vendedor_org_id: string;
  comprador_org_id: string | null;
  foto_sha256: string;
  capturada_en: string; // ISO string, tal cual está guardado
  gps_lat: number | null;
  gps_lon: number | null;
  gps_precision_m: number | null;
  peso_carga_kg: number;
  humedad: number;
  granos_picados: number;
  granos_danados: number;
  materias_extranas: number;
  peso_hectolitrico: number;
}

/** Columnas de `analisis_comprador` que entran al hash. */
export interface FilaAnalisisComprador {
  muestra_id: string;
  origen: "PROPIO" | "DECLARADO_POR_VENDEDOR";
  cargado_por_org: string;
  cargado_en: string; // ISO string, tal cual está guardado
  humedad: number;
  granos_picados: number;
  granos_danados: number;
  materias_extranas: number;
  peso_hectolitrico: number;
  descuento_aplicado: number; // basis points
}

function entero(nombre: string, valor: unknown): number {
  if (typeof valor !== "number" || !Number.isSafeInteger(valor)) {
    throw new Error(`"${nombre}" tiene que ser un entero (escalado ×100) y llegó ${JSON.stringify(valor)}`);
  }
  return valor;
}

function texto(nombre: string, valor: unknown): string {
  if (typeof valor !== "string" || valor.length === 0) {
    throw new Error(`"${nombre}" tiene que ser un texto no vacío y llegó ${JSON.stringify(valor)}`);
  }
  return valor;
}

function analisis(fila: {
  humedad: number;
  granos_picados: number;
  granos_danados: number;
  materias_extranas: number;
  peso_hectolitrico: number;
}) {
  return {
    humedad: entero("humedad", fila.humedad),
    granos_picados: entero("granos_picados", fila.granos_picados),
    granos_danados: entero("granos_danados", fila.granos_danados),
    materias_extranas: entero("materias_extranas", fila.materias_extranas),
    peso_hectolitrico: entero("peso_hectolitrico", fila.peso_hectolitrico),
  };
}

export function armarPayloadMuestra(fila: FilaMuestra) {
  const hayGps = fila.gps_lat !== null && fila.gps_lon !== null;
  return {
    v: VERSION_PAYLOAD,
    tipo: "MUESTRA",
    id: texto("id", fila.id),
    producto: texto("producto", fila.producto),
    vendedor_org: texto("vendedor_org_id", fila.vendedor_org_id),
    comprador_org: fila.comprador_org_id ?? null,
    foto_sha256: texto("foto_sha256", fila.foto_sha256),
    capturada_en: texto("capturada_en", fila.capturada_en),
    gps: hayGps
      ? {
          lat: entero("gps_lat", fila.gps_lat),
          lon: entero("gps_lon", fila.gps_lon),
          precision_m: fila.gps_precision_m === null ? null : entero("gps_precision_m", fila.gps_precision_m),
        }
      : null,
    peso_carga_kg: entero("peso_carga_kg", fila.peso_carga_kg),
    analisis: analisis(fila),
  };
}

export function armarPayloadAnalisis(fila: FilaAnalisisComprador) {
  if (fila.origen !== "PROPIO" && fila.origen !== "DECLARADO_POR_VENDEDOR") {
    throw new Error(`Origen inválido: ${JSON.stringify(fila.origen)}`);
  }
  return {
    v: VERSION_PAYLOAD,
    tipo: "ANALISIS_COMPRADOR",
    muestra_id: texto("muestra_id", fila.muestra_id),
    origen: fila.origen,
    cargado_por_org: texto("cargado_por_org", fila.cargado_por_org),
    cargado_en: texto("cargado_en", fila.cargado_en),
    analisis: analisis(fila),
    descuento_aplicado: entero("descuento_aplicado", fila.descuento_aplicado),
  };
}

/** JSON canónico (RFC 8785) del payload. */
export function canonico(payload: unknown): string {
  const s = canonicalize(payload);
  if (s === undefined) throw new Error("No se pudo canonicalizar el payload");
  return s;
}

/** SHA-256 en hex (sin 0x). Sirve también para el hash de la foto (pasarle los bytes). */
export function sha256Hex(datos: string | Uint8Array): string {
  return createHash("sha256").update(datos).digest("hex");
}

/** Formato bytes32 para el contrato. */
export function aBytes32(hex: string): `0x${string}` {
  if (!/^[0-9a-f]{64}$/.test(hex)) throw new Error(`Hash inválido: ${hex}`);
  return `0x${hex}`;
}

/** hashRegistro que va a registrarMuestra / verificarHash. */
export function hashMuestra(fila: FilaMuestra): `0x${string}` {
  return aBytes32(sha256Hex(canonico(armarPayloadMuestra(fila))));
}

/** hashAnalisis que va a registrarAnalisisComprador. */
export function hashAnalisisComprador(fila: FilaAnalisisComprador): `0x${string}` {
  return aBytes32(sha256Hex(canonico(armarPayloadAnalisis(fila))));
}
