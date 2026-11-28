/**
 * Arma las respuestas de la API a partir de las filas de la base. Solo servidor.
 */
import * as chain from "./chain";
import { hashMuestra } from "./hash";
import { gpsAGrados } from "./numeros";
import {
  ETIQUETAS,
  PARAMETROS,
  TABLA,
  TABLA_OFICIAL,
  TABLA_VERSION,
  descuentoParametro,
  parametrosFueraTolerancia,
  type Comparacion,
} from "./descuentos";
import type { AnalisisRow, MuestraRow, Organizacion } from "./supabase";
import type {
  AnalisisCompradorApi,
  AnalisisValores,
  ComparacionApi,
  EstadoVerificacion,
  GpsApi,
  MuestraApi,
  OrganizacionApi,
} from "./tipos-api";

export function valores(f: AnalisisValores): AnalisisValores {
  return {
    humedad: f.humedad,
    granos_picados: f.granos_picados,
    granos_danados: f.granos_danados,
    materias_extranas: f.materias_extranas,
    peso_hectolitrico: f.peso_hectolitrico,
  };
}

function org(o: Organizacion | undefined): OrganizacionApi | null {
  return o ? { id: o.id, nombre: o.nombre, tipo: o.tipo } : null;
}

export function gps(m: MuestraRow): GpsApi | null {
  if (m.gps_lat === null || m.gps_lon === null) return null;
  return { lat: gpsAGrados(m.gps_lat), lon: gpsAGrados(m.gps_lon), precision_m: m.gps_precision_m };
}

/**
 * `compradorPorAnalisis`: si la muestra se selló sin comprador, el molino que la escaneó y cargó
 * su análisis (PROPIO) pasa a ser el comprador. No se guarda en `muestras` porque cambiaría el hash.
 */
export function muestraApi(m: MuestraRow, orgs: Map<string, Organizacion>, compradorPorAnalisis?: string | null): MuestraApi {
  const compradorId = m.comprador_org_id ?? compradorPorAnalisis ?? null;
  return {
    id: m.id,
    producto: m.producto,
    vendedor: org(orgs.get(m.vendedor_org_id)),
    comprador: compradorId ? org(orgs.get(compradorId)) : null,
    peso_carga_kg: m.peso_carga_kg,
    capturada_en: m.capturada_en,
    gps: gps(m),
    analisis: valores(m),
    foto_sha256: m.foto_sha256,
    hash_registro: m.hash_registro,
    tx_registro: m.tx_registro,
    tx_url: m.tx_registro ? chain.txUrl(m.tx_registro) : null,
    estado: m.estado,
    creado_en: m.creado_en,
  };
}

export function analisisApi(a: AnalisisRow, orgs: Map<string, Organizacion>): AnalisisCompradorApi {
  return {
    muestra_id: a.muestra_id,
    origen: a.origen,
    cargado_por: org(orgs.get(a.cargado_por_org)),
    cargado_en: a.cargado_en,
    analisis: valores(a),
    descuento_aplicado: a.descuento_aplicado,
    hash: a.hash,
    tx: a.tx,
    tx_url: a.tx ? chain.txUrl(a.tx) : null,
  };
}

/** Comparación del contrato + el detalle por parámetro para la tabla de la pantalla. */
export function comparacionApi(c: Comparacion, vendedor: AnalisisValores, comprador: AnalisisValores): ComparacionApi {
  const fuera = parametrosFueraTolerancia(c.fueraTolerancia);
  return {
    ...c,
    parametros_fuera_tolerancia: fuera,
    detalle: PARAMETROS.map((p) => ({
      parametro: p,
      etiqueta: ETIQUETAS[p],
      vendedor: vendedor[p],
      comprador: comprador[p],
      diferencia: Math.abs(vendedor[p] - comprador[p]),
      tolerancia: TABLA[p].tolerancia,
      fuera_tolerancia: fuera.includes(p),
      descuento_vendedor: descuentoParametro(p, vendedor[p]),
      descuento_comprador: descuentoParametro(p, comprador[p]),
    })),
    tabla_version: TABLA_VERSION,
    tabla_oficial: TABLA_OFICIAL,
  };
}

/** Recalcula el hash desde la fila de la base y lo compara con el que está en la cadena (§5.3). */
export async function verificarFila(m: MuestraRow): Promise<Exclude<EstadoVerificacion, "NO_ENCONTRADO">> {
  let hash: `0x${string}`;
  try {
    hash = hashMuestra(m);
  } catch {
    return "ALTERADO"; // la fila ni siquiera tiene un formato válido
  }
  return (await chain.verificarHash(m.id, hash)) ? "VERIFICADO" : "ALTERADO";
}

export function urlVerificar(id: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "");
  return `${base}/verificar/${encodeURIComponent(id)}`;
}
