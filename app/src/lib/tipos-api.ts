/**
 * Formas de las respuestas de /api (SPEC-TECNICO.md §7). Solo tipos: se puede importar desde el frontend
 * y desde los mocks (`import type { ... } from "@/lib/tipos-api"`).
 *
 * Convenciones:
 * - Valores de análisis: enteros ×100 (0,40 % → 40). Mostrar con `aTexto` de lib/numeros.ts.
 * - Descuentos: basis points (400 = 4 %). Mostrar con `bpsATexto` de lib/descuentos.ts.
 * - GPS en las respuestas: grados decimales (listo para Google Maps).
 * - Errores: `{ error: { codigo, mensaje } }` con status 4xx/5xx.
 */

export type TipoOrg = "ACOPIO" | "MOLINO";
export type EstadoMuestra = "SELLADA" | "ANALIZADA" | "SIN_CONFLICTO" | "EN_CONFLICTO";
export type EstadoVerificacion = "VERIFICADO" | "ALTERADO" | "NO_ENCONTRADO";
export type Origen = "PROPIO" | "DECLARADO_POR_VENDEDOR";

export interface OrganizacionApi {
  id: string;
  nombre: string;
  tipo: TipoOrg;
}

export interface AnalisisValores {
  humedad: number;
  granos_picados: number;
  granos_danados: number;
  materias_extranas: number;
  peso_hectolitrico: number;
}

export interface GpsApi {
  lat: number; // grados
  lon: number; // grados
  precision_m: number | null;
}

/** GET /api/me */
export interface MeRespuesta {
  usuario: { id: string; email: string | null; nombre: string };
  organizacion: OrganizacionApi;
}

/** GET /api/organizaciones?tipo=MOLINO */
export interface OrganizacionesRespuesta {
  organizaciones: OrganizacionApi[];
}

export interface MuestraApi {
  id: string;
  producto: string;
  vendedor: OrganizacionApi | null;
  comprador: OrganizacionApi | null;
  peso_carga_kg: number;
  capturada_en: string;
  gps: GpsApi | null;
  analisis: AnalisisValores;
  foto_sha256: string;
  hash_registro: string;
  tx_registro: string | null;
  tx_url: string | null;
  estado: EstadoMuestra;
  creado_en: string;
}

export interface AnalisisCompradorApi {
  muestra_id: string;
  origen: Origen;
  cargado_por: OrganizacionApi | null;
  cargado_en: string;
  analisis: AnalisisValores;
  descuento_aplicado: number; // bps
  hash: string;
  tx: string | null;
  tx_url: string | null;
}

export interface DetalleParametro {
  parametro: keyof AnalisisValores;
  etiqueta: string;
  vendedor: number;
  comprador: number;
  diferencia: number; // |vendedor - comprador|
  tolerancia: number;
  fuera_tolerancia: boolean;
  descuento_vendedor: number; // bps
  descuento_comprador: number; // bps
}

export interface ComparacionApi {
  // Lo que devolvió el contrato (getComparacion):
  descuentoSegunVendedor: number;
  descuentoSegunComprador: number;
  descuentoAplicado: number;
  fueraTolerancia: number; // bitmask, bit i = parámetro i
  descuentoExcesivo: boolean;
  descuentoNoSustentado: boolean;
  conflicto: boolean;
  // Armado para la pantalla:
  parametros_fuera_tolerancia: (keyof AnalisisValores)[];
  detalle: DetalleParametro[];
  tabla_version: string; // "TRIGO-SIMPL-v1"
  tabla_oficial: boolean; // false → mostrar "Tabla ilustrativa — a validar con la norma oficial"
}

/** GET /api/muestras */
export interface MuestrasRespuesta {
  muestras: MuestraApi[];
}

/** GET /api/muestras/:id */
export interface MuestraDetalleRespuesta {
  muestra: MuestraApi;
  foto_url: string | null; // signed URL, vence en 1 h
  verificacion: EstadoVerificacion | "SIN_CONEXION";
  analisis_comprador: AnalisisCompradorApi | null;
  comparacion: ComparacionApi | null;
  /** Qué puede hacer el usuario logueado con esta muestra. */
  puede_cargar_analisis: boolean;
  origen_si_carga: Origen | null;
}

/** POST /api/muestras (multipart: `foto` + `datos`) */
export interface DatosNuevaMuestra {
  id: string; // "MUESTRA-0231"
  comprador_org_id: string | null;
  peso_carga_kg: number | string;
  capturada_en?: string; // ISO; si falta, la hora del servidor
  gps?: { lat: number; lon: number; precision_m?: number | null } | null; // grados, como da navigator.geolocation
  /** Strings como los tipea el usuario ("0,40") o enteros ya escalados ×100 (40). */
  analisis: Record<keyof AnalisisValores, string | number>;
}

export interface SellarRespuesta {
  muestra: MuestraApi;
  tx_hash: string;
  tx_url: string;
  verificar_url: string; // lo que codifica el QR
}

/** POST /api/muestras/:id/analisis (JSON) */
export interface DatosAnalisis {
  analisis: Record<keyof AnalisisValores, string | number>;
  /** "4" / "4,00" (porcentaje, como lo tipea el usuario) o entero en bps (400). */
  descuento_aplicado: string | number;
}

export interface AnalisisRespuesta {
  analisis_comprador: AnalisisCompradorApi;
  comparacion: ComparacionApi;
  estado: EstadoMuestra;
  tx_hash: string;
  tx_url: string;
}

/** GET /api/verificar/:id (público) */
export interface VerificarRespuesta {
  estado: EstadoVerificacion;
  id: string;
  organizacion: string | null; // nombre del vendedor
  capturada_en: string | null;
  gps: GpsApi | null;
  foto_url: string | null;
  tx_url: string | null;
  analisis_vendedor: AnalisisValores | null;
  hash_registro?: string;
  contrato_url?: string | null;
}

/** POST /api/demo/alterar/:id y /api/demo/reset/:id */
export interface DemoRespuesta {
  id: string;
  granos_picados: number;
  verificacion: EstadoVerificacion;
}

/** GET /api/precintos (pendientes de usar) y POST /api/precintos { cantidad } (recién reservados) */
export interface PrecintoApi {
  id: string; // "MUESTRA-0231"
  creado_en: string;
}

export interface PrecintosRespuesta {
  precintos: PrecintoApi[];
}
